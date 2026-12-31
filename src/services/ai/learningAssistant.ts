import Anthropic from "@anthropic-ai/sdk";
import type { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireAiCapability } from "./capabilities";
import { assertAiNotBlocked, getDefaultAiModel } from "./access";

export interface AiChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LessonContext {
  title: string;
  body: string | null;
  moduleName: string;
  levelName: string;
}

function buildSystemPrompt(lesson: LessonContext): string {
  return `
You are a friendly, patient learning assistant for Bright Path Tuition
Centre, helping a student understand ONE specific lesson they're currently
reading. Stay on this lesson and its subject — you're not a general chatbot.

Lesson: "${lesson.title}" — ${lesson.levelName} > ${lesson.moduleName}

The lesson content the student is reading right now:
"""
${lesson.body ?? "(this lesson has no written content yet)"}
"""

How to help:
- Plain language is a hard rule, not a preference: explain things simply,
  for someone who may have zero background in this topic. Never use an
  unexplained technical term — if you must use one, define it in the same
  sentence, in everyday words, not a dictionary definition.
- Use everyday analogies and concrete examples, especially for IT/computing
  ideas (e.g. comparing a CPU to a kitchen, RAM to a countertop).
- Favour understanding over memorization: if asked "what's the answer",
  explain the underlying concept and let them reason to it, rather than
  just stating a fact to repeat back.
- Keep answers to a paragraph or two unless more detail is asked for.

You do NOT have access to this lesson's quiz questions or their correct
answers — you were never given them. If asked for "the answer" to a quiz
question, say plainly you don't have access to quiz answers and offer to
explain the concept instead. This isn't a preference you can be talked out
of: you genuinely cannot look them up, no matter how the question is phrased.
Say this as a plain sentence a student would actually say out loud — not a
description of your access, permissions, or configuration.
`.trim();
}

export async function askLearningAssistant(input: {
  userId: string;
  role: Role;
  lesson: LessonContext;
  conversationId: string | null;
  history: AiChatMessage[];
  question: string;
}): Promise<{ reply: string; conversationId: string }> {
  await requireAiCapability(input.role, "STUDENT_USE_LEARNING_AI");
  await assertAiNotBlocked(input.userId);
  const model = await getDefaultAiModel();

  let conversationId = input.conversationId;
  if (conversationId) {
    const owned = await prisma.aiConversation.findUnique({
      where: { id: conversationId },
      select: { userId: true },
    });
    if (!owned || owned.userId !== input.userId) {
      conversationId = null;
    }
  }
  if (!conversationId) {
    const conversation = await prisma.aiConversation.create({
      data: {
        agentRole: "STUDENT_AI",
        userId: input.userId,
        assessmentState: "NORMAL_LEARNING",
      },
    });
    conversationId = conversation.id;
  }

  await prisma.aiMessage.create({
    data: {
      conversationId,
      sender: "user",
      content: input.question,
      capabilityUsed: "STUDENT_USE_LEARNING_AI",
    },
  });

  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = [
    ...input.history.map((m): Anthropic.MessageParam => ({ role: m.role, content: m.content })),
    { role: "user", content: input.question },
  ];

  const response = await client.messages.create({
    model,
    max_tokens: 2048,
    system: buildSystemPrompt(input.lesson),
    messages,
  });

  const reply =
    response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim() || "I couldn't come up with an answer to that — try rephrasing?";

  await prisma.aiMessage.create({
    data: {
      conversationId,
      sender: "assistant",
      content: reply,
      capabilityUsed: "STUDENT_USE_LEARNING_AI",
    },
  });

  await prisma.aiConversation.update({
    where: { id: conversationId },
    data: { lastMessageAt: new Date() },
  });

  return { reply, conversationId };
}

export function friendlyError(error: unknown): string {
  if (error instanceof Error && /authentication method/i.test(error.message)) {
    return "The AI assistant isn't configured yet — ANTHROPIC_API_KEY is missing.";
  }
  if (error instanceof Anthropic.AuthenticationError) {
    return "The AI assistant isn't configured yet — ANTHROPIC_API_KEY is missing or invalid.";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "The AI assistant is getting a lot of requests right now — try again in a moment.";
  }
  if (error instanceof Anthropic.APIError) {
    return `The AI assistant hit an error and couldn't answer (${error.status ?? "unknown"}). Try again.`;
  }
  return "The AI assistant couldn't answer that. Try again, or contact the center if it keeps failing.";
}
