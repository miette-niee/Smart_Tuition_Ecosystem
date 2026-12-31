import { MuteScope } from "@prisma/client";
import { prisma } from "@/models/db/prisma";

const BANNED_WORDS_KEY = "banned_words";
const SYMBOL_POOL = "!@#$%&*?";

export async function getBannedWords(): Promise<string[]> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: BANNED_WORDS_KEY },
    select: { value: true },
  });
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed.filter((word): word is string => typeof word === "string") : [];
  } catch {
    return [];
  }
}

export async function setBannedWords(words: string[], updatedById: string): Promise<void> {
  const cleaned = [...new Set(words.map((word) => word.trim().toLowerCase()).filter(Boolean))];
  await prisma.systemSetting.upsert({
    where: { key: BANNED_WORDS_KEY },
    create: {
      key: BANNED_WORDS_KEY,
      value: JSON.stringify(cleaned),
      valueType: "JSON",
      label: "Banned words for auto-moderation",
      updatedById,
    },
    update: { value: JSON.stringify(cleaned), updatedById },
  });
}

function randomSymbols(length: number): string {
  let out = "";
  for (let i = 0; i < Math.max(length, 3); i++) {
    out += SYMBOL_POOL[Math.floor(Math.random() * SYMBOL_POOL.length)];
  }
  return out;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function censorText(text: string, bannedWords: string[]): { censored: string; matchCount: number } {
  if (bannedWords.length === 0 || !text) return { censored: text, matchCount: 0 };

  const pattern = new RegExp(`\\b(${bannedWords.map(escapeRegExp).join("|")})\\b`, "gi");
  let matchCount = 0;
  const censored = text.replace(pattern, (match) => {
    matchCount += 1;
    return randomSymbols(match.length);
  });
  return { censored, matchCount };
}

export interface ModerationOutcome {
  body: string;
  violated: boolean;
  warning: string | null;
}

export async function moderateStudentText(studentUserId: string, text: string): Promise<ModerationOutcome> {
  const bannedWords = await getBannedWords();
  const { censored, matchCount } = censorText(text, bannedWords);
  if (matchCount === 0) return { body: text, violated: false, warning: null };

  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: studentUserId },
    select: { id: true, profanityViolationCount: true },
  });
  if (!studentProfile) return { body: censored, violated: true, warning: null };

  const count = studentProfile.profanityViolationCount + 1;
  await prisma.studentProfile.update({
    where: { id: studentProfile.id },
    data: { profanityViolationCount: count },
  });

  let warning: string | null = null;

  if (count === 2) {
    warning = "Please mind your language. Repeated use of banned words will get you muted.";
  } else if (count === 3) {
    await prisma.studentMute.create({
      data: {
        studentId: studentUserId,
        scope: MuteScope.GLOBAL,
        systemReason: "Repeated use of banned language (auto-moderation)",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    warning = "You have been muted for 1 day for repeated use of banned language.";
  } else if (count >= 4) {
    await prisma.studentMute.create({
      data: {
        studentId: studentUserId,
        scope: MuteScope.GLOBAL,
        systemReason: "Repeated use of banned language (auto-moderation)",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    warning = "You have been muted for 1 week for repeated use of banned language.";
  }

  return { body: censored, violated: true, warning };
}
