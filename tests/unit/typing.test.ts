import { describe, expect, it } from "vitest";
import { typingLabel } from "@/lib/useTypingChannel";
import { isPersistedConversationId } from "@/lib/conversationId";

describe("typingLabel", () => {
  it("says nothing when nobody is typing", () => {
    expect(typingLabel([])).toBe("");
  });

  it("names a single typist", () => {
    expect(typingLabel(["Ali"])).toBe("Ali is typing");
  });

  it("names both when two are typing", () => {
    expect(typingLabel(["Ali", "Mei"])).toBe("Ali and Mei are typing");
  });

  it("collapses a crowd rather than listing everyone", () => {
    expect(typingLabel(["Ali", "Mei", "Danial", "Aiman"])).toBe("Ali and 3 others are typing");
  });
});

describe("isPersistedConversationId", () => {
  it("accepts a stored conversation id", () => {
    expect(isPersistedConversationId("01a04ca9-256e-7791-993f-7db4ed03a1a7")).toBe(true);
  });

  it("rejects the placeholder id of a thread that does not exist yet", () => {
    expect(isPersistedConversationId("pending:01a04ca9-256e-7791-993f-7db4ed03a1a7")).toBe(false);
  });

  it("rejects anything else that would reach a uuid column", () => {
    for (const value of ["", "admin", "01a04ca9", "not-a-uuid-at-all-000000000000000000"]) {
      expect(isPersistedConversationId(value)).toBe(false);
    }
  });
});
