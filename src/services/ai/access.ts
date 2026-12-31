import { prisma } from "@/models/db/prisma";
import { AuthorizationError } from "@/middleware/auth/guards";
import { DEFAULT_AI_MODEL, isAiModelId, type AiModelId } from "@/lib/ai-models";
import { writeSetting } from "@/services/settings-write";

const DEFAULT_MODEL_SETTING_KEY = "ai_default_model";

export async function getDefaultAiModel(): Promise<AiModelId> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: DEFAULT_MODEL_SETTING_KEY },
    select: { value: true },
  });
  return isAiModelId(row?.value) ? row.value : DEFAULT_AI_MODEL;
}

export async function setDefaultAiModel(model: AiModelId, updatedById: string): Promise<void> {
  await writeSetting(DEFAULT_MODEL_SETTING_KEY, model, updatedById);
}

export async function isAiBlocked(userId: string): Promise<boolean> {
  const block = await prisma.aiAccessBlock.findUnique({
    where: { userId },
    select: { userId: true },
  });
  return block != null;
}

export async function assertAiNotBlocked(userId: string): Promise<void> {
  if (await isAiBlocked(userId)) {
    throw new AuthorizationError("A System Admin has turned off AI access for this account.");
  }
}
