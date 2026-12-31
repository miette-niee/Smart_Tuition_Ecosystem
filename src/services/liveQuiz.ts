export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export interface LiveQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  multiSelect?: boolean;
  correctIndexes?: number[];
  timeLimitSeconds?: number;
  points?: number;
  speedTiers?: SpeedTier[];
  challenging?: boolean;
  deductPoints?: number;
  explanation?: string;
}

export interface SpeedTier {
  seconds: number;
  points: number;
}

export function parseSpeedTiers(text: string): SpeedTier[] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const entries = trimmed.split(",").map((entry) => entry.trim()).filter(Boolean);
  if (entries.length === 0) return null;
  const tiers: SpeedTier[] = [];
  for (const entry of entries) {
    const match = entry.match(/^(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)$/);
    if (!match) return null;
    const seconds = Number(match[1]);
    const points = Number(match[2]);
    if (!(seconds > 0) || !(points >= 0)) return null;
    tiers.push({ seconds, points });
  }
  return tiers.sort((a, b) => a.seconds - b.seconds);
}

export function formatSpeedTiers(tiers: SpeedTier[]): string {
  return tiers.map((tier) => `${tier.seconds}=${tier.points}`).join(", ");
}

export function computeSpeedTierPoints(tiers: SpeedTier[], secondsTaken: number): number {
  const tier = tiers.find((candidate) => secondsTaken <= candidate.seconds);
  return tier ? tier.points : 0;
}

export function resolveTimeLimit(
  question: Pick<LiveQuizQuestion, "timeLimitSeconds">,
  defaultTimeLimitSeconds: number,
): number {
  return question.timeLimitSeconds && question.timeLimitSeconds > 0
    ? question.timeLimitSeconds
    : defaultTimeLimitSeconds;
}

export function computeEffectiveTimeLimitSeconds(
  participants: { joinedAt: Date }[],
  questionStartedAt: Date,
  baseTimeLimitSeconds: number,
): number {
  let effective = baseTimeLimitSeconds;
  for (const participant of participants) {
    if (participant.joinedAt > questionStartedAt) {
      const lateBySeconds = (participant.joinedAt.getTime() - questionStartedAt.getTime()) / 1000;
      effective = Math.max(effective, lateBySeconds + baseTimeLimitSeconds);
    }
  }
  return effective;
}

export function isExactMultiSelectMatch(picked: number[], correct: number[]): boolean {
  const pickedSet = new Set(picked);
  const correctSet = new Set(correct);
  if (pickedSet.size !== correctSet.size) return false;
  for (const index of pickedSet) {
    if (!correctSet.has(index)) return false;
  }
  return true;
}

function seededShuffle<T>(items: T[], seed: string): T[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (Math.imul(hash, 31) + seed.charCodeAt(i)) | 0;
  }
  let state = hash || 1;
  function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function getParticipantQuestionOrder(
  participantId: string,
  questionCount: number,
  randomize: boolean,
): number[] {
  const identity = Array.from({ length: questionCount }, (_, i) => i);
  return randomize ? seededShuffle(identity, `q:${participantId}`) : identity;
}

export function getParticipantOptionOrder(
  participantId: string,
  questionIndex: number,
  optionCount: number,
  randomize: boolean,
): number[] {
  const identity = Array.from({ length: optionCount }, (_, i) => i);
  return randomize ? seededShuffle(identity, `o:${participantId}:${questionIndex}`) : identity;
}

export function resolvePoints(
  question: Pick<LiveQuizQuestion, "points">,
  defaultPoints: number,
): number {
  return question.points && question.points > 0 ? question.points : defaultPoints;
}

export function distributeTotalMarks(totalMarks: number, questionCount: number): number[] {
  if (questionCount <= 0) return [];
  const base = Math.floor(totalMarks / questionCount);
  const remainder = totalMarks - base * questionCount;
  return Array.from({ length: questionCount }, (_, index) => base + (index < remainder ? 1 : 0));
}

export function resolveQuestionPoints(
  questions: Pick<LiveQuizQuestion, "points">[],
  defaultPoints: number,
  totalMarks?: number | null,
): number[] {
  const shares = totalMarks
    ? distributeTotalMarks(totalMarks, questions.length)
    : questions.map(() => defaultPoints);
  return questions.map((question, index) => resolvePoints(question, shares[index]));
}

export function sumResolvedPoints(
  questions: Pick<LiveQuizQuestion, "points">[],
  defaultPoints: number,
  totalMarks?: number | null,
): number {
  return resolveQuestionPoints(questions, defaultPoints, totalMarks).reduce((sum, points) => sum + points, 0);
}

export function computeAnswerPoints({
  correct,
  basePoints,
  timeLimitSeconds,
  secondsTaken,
}: {
  correct: boolean;
  basePoints: number;
  timeLimitSeconds: number;
  secondsTaken: number;
}): number {
  if (!correct) return 0;
  const clamped = Math.max(0, Math.min(secondsTaken, timeLimitSeconds));
  const fractionOfLimit = timeLimitSeconds > 0 ? clamped / timeLimitSeconds : 0;
  const multiplier = 1 - fractionOfLimit / 2;
  return Math.round(basePoints * multiplier);
}
