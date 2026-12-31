import { describe, expect, it } from "vitest";
import {
  computeAnswerPoints,
  computeEffectiveTimeLimitSeconds,
  distributeTotalMarks,
  getParticipantOptionOrder,
  getParticipantQuestionOrder,
  isExactMultiSelectMatch,
  resolvePoints,
  resolveQuestionPoints,
  resolveTimeLimit,
  sumResolvedPoints,
} from "@/services/liveQuiz";

function isPermutation(order: number[], length: number): boolean {
  return order.length === length && new Set(order).size === length && order.every((n) => n >= 0 && n < length);
}

describe("computeAnswerPoints", () => {
  it("awards zero for a wrong answer regardless of speed", () => {
    expect(
      computeAnswerPoints({ correct: false, basePoints: 1000, timeLimitSeconds: 20, secondsTaken: 0 }),
    ).toBe(0);
  });

  it("awards full points for an instant correct answer", () => {
    expect(
      computeAnswerPoints({ correct: true, basePoints: 1000, timeLimitSeconds: 20, secondsTaken: 0 }),
    ).toBe(1000);
  });

  it("never drops a correct answer below half points, even right at the deadline", () => {
    expect(
      computeAnswerPoints({ correct: true, basePoints: 1000, timeLimitSeconds: 20, secondsTaken: 20 }),
    ).toBe(500);
  });

  it("scores linearly between full and half points", () => {
    expect(
      computeAnswerPoints({ correct: true, basePoints: 1000, timeLimitSeconds: 20, secondsTaken: 10 }),
    ).toBe(750);
  });

  it("clamps an over-the-limit duration to the floor rather than going negative", () => {
    expect(
      computeAnswerPoints({ correct: true, basePoints: 1000, timeLimitSeconds: 20, secondsTaken: 45 }),
    ).toBe(500);
  });

  it("scales with a non-default base points value", () => {
    expect(
      computeAnswerPoints({ correct: true, basePoints: 500, timeLimitSeconds: 10, secondsTaken: 5 }),
    ).toBe(375);
  });
});

describe("resolveTimeLimit / resolvePoints", () => {
  it("falls back to the deck default when a question has no override", () => {
    expect(resolveTimeLimit({ timeLimitSeconds: undefined }, 20)).toBe(20);
    expect(resolvePoints({ points: undefined }, 1000)).toBe(1000);
  });

  it("uses the question's own override when set", () => {
    expect(resolveTimeLimit({ timeLimitSeconds: 45 }, 20)).toBe(45);
    expect(resolvePoints({ points: 2000 }, 1000)).toBe(2000);
  });

  it("ignores a zero or negative override and falls back to the default", () => {
    expect(resolveTimeLimit({ timeLimitSeconds: 0 }, 20)).toBe(20);
    expect(resolvePoints({ points: -5 }, 1000)).toBe(1000);
  });
});

describe("distributeTotalMarks", () => {
  it("splits evenly when it divides cleanly", () => {
    expect(distributeTotalMarks(100, 5)).toEqual([20, 20, 20, 20, 20]);
  });

  it("gives the remainder to the first questions so the shares sum to the total", () => {
    const shares = distributeTotalMarks(100, 3);
    expect(shares).toEqual([34, 33, 33]);
    expect(shares.reduce((sum, n) => sum + n, 0)).toBe(100);
  });

  it("returns an empty array for zero questions", () => {
    expect(distributeTotalMarks(100, 0)).toEqual([]);
  });
});

describe("computeEffectiveTimeLimitSeconds", () => {
  const questionStartedAt = new Date("2026-08-19T10:00:00.000Z");

  it("returns the base limit when nobody joined late", () => {
    const participants = [
      { joinedAt: new Date("2026-08-19T09:59:00.000Z") },
      { joinedAt: questionStartedAt },
    ];
    expect(computeEffectiveTimeLimitSeconds(participants, questionStartedAt, 20)).toBe(20);
  });

  it("extends to cover a late joiner's own full window from their join", () => {
    const lateJoin = new Date(questionStartedAt.getTime() + 5000);
    expect(computeEffectiveTimeLimitSeconds([{ joinedAt: lateJoin }], questionStartedAt, 20)).toBe(25);
  });

  it("extends to cover whichever late joiner needs the most time", () => {
    const joinedAt5s = new Date(questionStartedAt.getTime() + 5000);
    const joinedAt12s = new Date(questionStartedAt.getTime() + 12000);
    const participants = [{ joinedAt: joinedAt5s }, { joinedAt: joinedAt12s }];
    expect(computeEffectiveTimeLimitSeconds(participants, questionStartedAt, 20)).toBe(32);
  });

  it("never shrinks below the base limit even with no participants", () => {
    expect(computeEffectiveTimeLimitSeconds([], questionStartedAt, 20)).toBe(20);
  });
});

describe("resolveQuestionPoints / sumResolvedPoints", () => {
  it("falls back to an even split of totalMarks when no question overrides", () => {
    const questions = [{ points: undefined }, { points: undefined }, { points: undefined }];
    expect(resolveQuestionPoints(questions, 1000, 90)).toEqual([30, 30, 30]);
    expect(sumResolvedPoints(questions, 1000, 90)).toBe(90);
  });

  it("a per-question override still wins over the auto-split share", () => {
    const questions = [{ points: undefined }, { points: 60 }];
    expect(resolveQuestionPoints(questions, 1000, 100)).toEqual([50, 60]);
    expect(sumResolvedPoints(questions, 1000, 100)).toBe(110);
  });

  it("uses the flat defaultPoints when totalMarks is not set", () => {
    const questions = [{ points: undefined }, { points: 250 }];
    expect(resolveQuestionPoints(questions, 1000, undefined)).toEqual([1000, 250]);
    expect(sumResolvedPoints(questions, 1000, undefined)).toBe(1250);
  });
});

describe("getParticipantQuestionOrder", () => {
  it("is the identity order (round N is question N) when randomize is off", () => {
    expect(getParticipantQuestionOrder("p1", 5, false)).toEqual([0, 1, 2, 3, 4]);
    expect(getParticipantQuestionOrder("p2", 5, false)).toEqual([0, 1, 2, 3, 4]);
  });

  it("shuffles into a full permutation of the question indexes when on", () => {
    const order = getParticipantQuestionOrder("p1", 5, true);
    expect(isPermutation(order, 5)).toBe(true);
    expect(order).not.toEqual([0, 1, 2, 3, 4]);
  });

  it("is deterministic — the same participant always reshuffles into the same order", () => {
    expect(getParticipantQuestionOrder("p1", 5, true)).toEqual(getParticipantQuestionOrder("p1", 5, true));
  });

  it("gives different participants different orders", () => {
    expect(getParticipantQuestionOrder("p1", 5, true)).not.toEqual(getParticipantQuestionOrder("p2", 5, true));
  });
});

describe("getParticipantOptionOrder", () => {
  it("is the identity order when randomize is off", () => {
    expect(getParticipantOptionOrder("p1", 0, 4, false)).toEqual([0, 1, 2, 3]);
  });

  it("shuffles into a full permutation of the option indexes when on", () => {
    const order = getParticipantOptionOrder("p1", 0, 4, true);
    expect(isPermutation(order, 4)).toBe(true);
    expect(order).not.toEqual([0, 1, 2, 3]);
  });

  it("is deterministic — the same participant and question always reshuffle into the same order", () => {
    expect(getParticipantOptionOrder("p1", 0, 4, true)).toEqual(getParticipantOptionOrder("p1", 0, 4, true));
  });

  it("gives the same participant an independent shuffle per question", () => {
    expect(getParticipantOptionOrder("p1", 0, 4, true)).not.toEqual(getParticipantOptionOrder("p1", 1, 4, true));
  });
});

describe("isExactMultiSelectMatch", () => {
  it("is correct when the picked set exactly equals the correct set", () => {
    expect(isExactMultiSelectMatch([0, 2], [0, 2])).toBe(true);
    expect(isExactMultiSelectMatch([2, 0], [0, 2])).toBe(true);
  });

  it("is wrong when missing a correct option", () => {
    expect(isExactMultiSelectMatch([0], [0, 2])).toBe(false);
  });

  it("is wrong when it includes an extra, incorrect option", () => {
    expect(isExactMultiSelectMatch([0, 1, 2], [0, 2])).toBe(false);
  });

  it("is wrong when nothing was picked but something was correct", () => {
    expect(isExactMultiSelectMatch([], [0])).toBe(false);
  });

  it("is correct when both sets are empty", () => {
    expect(isExactMultiSelectMatch([], [])).toBe(true);
  });

  it("duplicate picks collapse to a set rather than counting separately", () => {
    expect(isExactMultiSelectMatch([0, 0, 2], [0, 2])).toBe(true);
  });
});
