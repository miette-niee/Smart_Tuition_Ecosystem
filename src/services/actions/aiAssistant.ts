"use server";

import { Role } from "@prisma/client";
import { AuthorizationError, requireRoleForAction } from "@/middleware/auth/guards";
import { getLessonDetail, getStudentEnrolment } from "@/services/queries/programmes";
import { getStudentId } from "@/services/queries/student";
import { logError } from "@/services/errorLog";
import { askLearningAssistant, friendlyError, type AiChatMessage } from "@/services/ai/learningAssistant";

export type AiAskResult =
  | { ok: true; reply: string; conversationId: string }
  | { ok: false; error: string };

const MAX_HISTORY_TURNS = 20;
const MAX_MESSAGE_LENGTH = 2000;

function sanitizeHistory(input: unknown): AiChatMessage[] {
  if (!Array.isArray(input)) return [];
  const clean: AiChatMessage[] = [];
  for (const entry of input) {
    if (
      entry &&
      typeof entry === "object" &&
      ((entry as { role?: unknown }).role === "user" || (entry as { role?: unknown }).role === "assistant") &&
      typeof (entry as { content?: unknown }).content === "string"
    ) {
      const { role, content } = entry as { role: "user" | "assistant"; content: string };
      clean.push({ role, content: content.slice(0, MAX_MESSAGE_LENGTH) });
    }
  }
  return clean.slice(-MAX_HISTORY_TURNS);
}

export async function askLessonAssistantAction(
  programmeId: string,
  lessonId: string,
  conversationId: string | null,
  history: AiChatMessage[],
  question: string,
): Promise<AiAskResult> {
  try {
    const user = await requireRoleForAction(Role.STUDENT);

    const trimmed = String(question ?? "").trim();
    if (!trimmed) return { ok: false, error: "Ask something first." };
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return { ok: false, error: `Keep it under ${MAX_MESSAGE_LENGTH} characters.` };
    }

    const studentId = await getStudentId(user.id);
    const lesson = await getLessonDetail(lessonId);
    if (!lesson || lesson.status !== "PUBLISHED" || lesson.module.level.programmeId !== programmeId) {
      return { ok: false, error: "This lesson isn't available." };
    }
    const enrolment = await getStudentEnrolment(studentId, programmeId);
    if (!enrolment || enrolment.status !== "ACTIVE") {
      return { ok: false, error: "You need to be enrolled in this programme to ask about its lessons." };
    }

    const { reply, conversationId: newConversationId } = await askLearningAssistant({
      userId: user.id,
      role: user.role,
      lesson: {
        title: lesson.title,
        body: lesson.body,
        moduleName: lesson.module.name,
        levelName: lesson.module.level.name,
      },
      conversationId,
      history: sanitizeHistory(history),
      question: trimmed,
    });
    return { ok: true, reply, conversationId: newConversationId };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    console.error(error);
    await logError(error, { source: "action" });
    return { ok: false, error: friendlyError(error) };
  }
}
