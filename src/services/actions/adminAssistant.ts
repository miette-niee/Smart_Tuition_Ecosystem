"use server";

import { Role } from "@prisma/client";
import { AuthorizationError, requireRoleForAction } from "@/middleware/auth/guards";
import { logError } from "@/services/errorLog";
import {
  askAdminAssistant,
  friendlyError,
  type AiAttachment,
  type AiChatMessage,
} from "@/services/ai/adminAssistant";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import type { AiModelId } from "@/lib/ai-models";

export type AiAskResult =
  | { ok: true; reply: string; conversationId: string; model: AiModelId; costUsd: number }
  | { ok: false; error: string };

const MAX_HISTORY_TURNS = 20;
const MAX_QUESTION_LENGTH = 2000;

const ALLOWED_ATTACHMENT_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

function sanitizeAttachments(input: unknown): { ok: true; files: AiAttachment[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: true, files: [] };
  if (input.length > MAX_ATTACHMENTS) {
    return { ok: false, error: `Attach at most ${MAX_ATTACHMENTS} files.` };
  }
  const files: AiAttachment[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== "object") return { ok: false, error: "That file could not be read." };
    const { fileName, mediaType, data } = entry as Record<string, unknown>;
    if (typeof fileName !== "string" || typeof mediaType !== "string" || typeof data !== "string") {
      return { ok: false, error: "That file could not be read." };
    }
    if (!ALLOWED_ATTACHMENT_TYPES.has(mediaType)) {
      return { ok: false, error: `${fileName}: only PDFs and images can be read.` };
    }
    if ((data.length * 3) / 4 > MAX_ATTACHMENT_BYTES) {
      return { ok: false, error: `${fileName} is too large — 4MB max per file.` };
    }
    files.push({ fileName: fileName.slice(0, 200), mediaType, data });
  }
  return { ok: true, files };
}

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
      clean.push({ role, content: content.slice(0, MAX_QUESTION_LENGTH) });
    }
  }
  return clean.slice(-MAX_HISTORY_TURNS);
}

export async function askAdminAssistantAction(
  conversationId: string | null,
  history: AiChatMessage[],
  question: string,
  attachments?: unknown,
): Promise<AiAskResult> {
  try {
    const admin = await requireRoleForAction(Role.ADMIN, Role.SYSTEM_ADMIN);

    const files = sanitizeAttachments(attachments);
    if (!files.ok) return { ok: false, error: files.error };

    const trimmed = String(question ?? "").trim();
    if (!trimmed && files.files.length === 0) return { ok: false, error: "Ask something first." };
    const prompt = trimmed || "Read the attached file(s) and summarise what's in them.";
    if (prompt.length > MAX_QUESTION_LENGTH) {
      return { ok: false, error: `Keep it under ${MAX_QUESTION_LENGTH} characters.` };
    }

    const {
      reply,
      conversationId: newConversationId,
      model: modelUsed,
      costUsd,
    } = await askAdminAssistant(admin, conversationId, sanitizeHistory(history), prompt, files.files);
    return { ok: true, reply, conversationId: newConversationId, model: modelUsed, costUsd };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    console.error(error);
    await logError(error, { source: "action" });
    return { ok: false, error: friendlyError(error) };
  }
}
