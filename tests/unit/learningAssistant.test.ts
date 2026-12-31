import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const createMock = vi.fn();

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status?: number;
    constructor(message = "API error", status?: number) {
      super(message);
      this.status = status;
    }
  }
  class AuthenticationError extends APIError {}
  class RateLimitError extends APIError {}

  class Anthropic {
    messages = { create: createMock };
    static APIError = APIError;
    static AuthenticationError = AuthenticationError;
    static RateLimitError = RateLimitError;
  }

  return { default: Anthropic };
});

const { prisma } = await import("@/models/db/prisma");
const Anthropic = (await import("@anthropic-ai/sdk")).default;
const { askLearningAssistant, friendlyError } = await import("@/services/ai/learningAssistant");

const db = asMock(prisma);

const LESSON = {
  title: "What Is a Peripheral?",
  body: "A peripheral is any hardware you connect to a computer...",
  moduleName: "Computer Basics",
  levelName: "Level 1",
};

const STUDENT_USER_ID = "00000000-0000-7000-8000-000000000001";

beforeEach(() => {
  vi.clearAllMocks();
  db.aiRoleGrant.findFirst.mockResolvedValue({ id: "grant-1" });
  db.aiConversation.create.mockResolvedValue({ id: "conv-1" });
  db.aiConversation.findUnique.mockResolvedValue({ userId: STUDENT_USER_ID });
  db.aiConversation.update.mockResolvedValue({});
  db.aiMessage.create.mockResolvedValue({});
  db.aiAccessBlock.findUnique.mockResolvedValue(null);
  db.systemSetting.findUnique.mockResolvedValue(null);
});

describe("askLearningAssistant", () => {
  it("checks the STUDENT_USE_LEARNING_AI capability before doing anything else", async () => {
    db.aiRoleGrant.findFirst.mockResolvedValue(null);

    await expect(
      askLearningAssistant({
        userId: STUDENT_USER_ID,
        role: "STUDENT",
        lesson: LESSON,
        conversationId: null,
        history: [],
        question: "What is a router?",
      }),
    ).rejects.toThrow(/STUDENT_USE_LEARNING_AI/);

    expect(createMock).not.toHaveBeenCalled();
    expect(db.aiConversation.create).not.toHaveBeenCalled();
  });

  it("refuses when a System Admin has blocked this account's AI access", async () => {
    db.aiAccessBlock.findUnique.mockResolvedValue({ userId: STUDENT_USER_ID });

    await expect(
      askLearningAssistant({
        userId: STUDENT_USER_ID,
        role: "STUDENT",
        lesson: LESSON,
        conversationId: null,
        history: [],
        question: "What is a router?",
      }),
    ).rejects.toThrow(/AI access/i);

    expect(createMock).not.toHaveBeenCalled();
    expect(db.aiConversation.create).not.toHaveBeenCalled();
  });

  it("uses the System Admin's configured default model, not a hardcoded one", async () => {
    db.systemSetting.findUnique.mockResolvedValue({ value: "claude-sonnet-5" });
    createMock.mockResolvedValue({ content: [{ type: "text", text: "A router connects your network." }] });

    await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: null,
      history: [],
      question: "What is a router?",
    });

    expect(createMock.mock.calls[0][0].model).toBe("claude-sonnet-5");
  });

  it("falls back to the built-in default model when nothing is configured", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "..." }] });

    await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: null,
      history: [],
      question: "What is a router?",
    });

    expect(createMock.mock.calls[0][0].model).toBe("claude-opus-5");
  });

  it("creates a conversation on the first turn and reuses the given id on later turns", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "A router connects your network to the internet." }] });

    const first = await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: null,
      history: [],
      question: "What is a router?",
    });
    expect(first.conversationId).toBe("conv-1");
    expect(db.aiConversation.create).toHaveBeenCalledOnce();
    const createArgs = db.aiConversation.create.mock.calls[0][0].data;
    expect(createArgs.agentRole).toBe("STUDENT_AI");
    expect(createArgs.assessmentState).toBe("NORMAL_LEARNING");

    const second = await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: "conv-1",
      history: [{ role: "user", content: "What is a router?" }, { role: "assistant", content: "..." }],
      question: "And a modem?",
    });
    expect(second.conversationId).toBe("conv-1");
    expect(db.aiConversation.create).toHaveBeenCalledOnce();
  });

  it("starts a fresh conversation instead of writing into another student's when the id doesn't belong to the caller", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "Sure, here's an answer." }] });
    db.aiConversation.findUnique.mockResolvedValue({ userId: "00000000-0000-7000-8000-000000000099" });
    db.aiConversation.create.mockResolvedValue({ id: "fresh-conv" });

    const result = await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: "someone-elses-conv",
      history: [],
      question: "What is a router?",
    });

    expect(result.conversationId).toBe("fresh-conv");
    expect(db.aiConversation.create).toHaveBeenCalledOnce();
    const messageArgs = db.aiMessage.create.mock.calls[0][0].data;
    expect(messageArgs.conversationId).toBe("fresh-conv");
  });

  it("persists both the question and the answer as AiMessage rows", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "Here's the answer." }] });

    await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: null,
      history: [],
      question: "What is a router?",
    });

    expect(db.aiMessage.create).toHaveBeenCalledTimes(2);
    const [userCall, assistantCall] = db.aiMessage.create.mock.calls.map((c) => c[0].data);
    expect(userCall).toMatchObject({ conversationId: "conv-1", sender: "user", content: "What is a router?" });
    expect(assistantCall).toMatchObject({ conversationId: "conv-1", sender: "assistant", content: "Here's the answer." });
  });

  it("never includes quiz content in the request sent to the model", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "..." }] });

    await askLearningAssistant({
      userId: STUDENT_USER_ID,
      role: "STUDENT",
      lesson: LESSON,
      conversationId: null,
      history: [],
      question: "What's the answer to question 3?",
    });

    const requestArgs = createMock.mock.calls[0][0];
    expect(requestArgs.system).not.toMatch(/correctIndex|correctAnswer|correctValue/i);
    expect(JSON.stringify(requestArgs.messages)).not.toMatch(/correctIndex|correctAnswer|correctValue/i);
    expect(requestArgs.system).toMatch(/do not have access to this lesson's quiz/i);
  });
});

function mockErrorInstance(ctor: abstract new (...args: never[]) => Error): Error {
  return Object.create(ctor.prototype) as Error;
}

describe("friendlyError", () => {
  it("gives a specific message for a missing/invalid API key", () => {
    expect(friendlyError(mockErrorInstance(Anthropic.AuthenticationError))).toMatch(/isn't configured/i);
  });

  it("gives a specific message for rate limiting", () => {
    expect(friendlyError(mockErrorInstance(Anthropic.RateLimitError))).toMatch(/a lot of requests/i);
  });

  it("falls back to a generic message for anything else", () => {
    expect(friendlyError(new Error("boom"))).toMatch(/couldn't answer/i);
  });
});
