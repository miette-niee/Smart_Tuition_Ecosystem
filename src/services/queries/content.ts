import { prisma } from "@/models/db/prisma";
import {
  CONTENT_SLOTS,
  SLOT_BY_KEY,
  fillTokens,
  type ContentSlot,
} from "@/services/content/registry";
import { asToneCode, type ToneCode } from "@/services/content/resolve";

export interface ResolvedContent {
  key: string;
  title: string;
  subtitle?: string;
  edited: boolean;
}

export interface ResolvedBlock {
  id: string;
  heading: string | null;
  body: string | null;
  tone: ToneCode;
}

export async function getPageContent(
  keys: string[],
  tokens: Record<string, string | number> = {},
): Promise<Map<string, ResolvedContent>> {
  const rows = await prisma.page.findMany({
    where: { key: { in: keys } },
    select: { key: true, title: true, subtitle: true },
  });
  const overrides = new Map(rows.map((row) => [row.key, row]));

  const resolved = new Map<string, ResolvedContent>();
  for (const key of keys) {
    const slot: ContentSlot | undefined = SLOT_BY_KEY.get(key);
    if (!slot) continue;
    const override = overrides.get(key);

    const title = override?.title?.trim() || slot.title;
    const subtitle = override?.subtitle?.trim() || slot.subtitle;

    resolved.set(key, {
      key,
      title: fillTokens(title, tokens),
      subtitle: subtitle ? fillTokens(subtitle, tokens) : undefined,
      edited: Boolean(override?.title?.trim() || override?.subtitle?.trim()),
    });
  }
  return resolved;
}

export async function getContentBlocks(
  pageKey: string,
  tokens: Record<string, string | number> = {},
): Promise<ResolvedBlock[]> {
  const blocks = await prisma.pageBlock.findMany({
    where: { page: { key: pageKey }, isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      heading: true,
      body: true,
      tone: { select: { code: true } },
    },
  });

  return blocks.map((block) => ({
    id: block.id,
    heading: block.heading ? fillTokens(block.heading, tokens) : null,
    body: block.body ? fillTokens(block.body, tokens) : null,
    tone: asToneCode(block.tone?.code ?? "INFO"),
  }));
}

export async function listEditableContent() {
  const [overrides, blocks] = await Promise.all([
    prisma.page.findMany({
      select: { key: true, title: true, subtitle: true, updatedAt: true },
    }),
    prisma.pageBlock.findMany({
      orderBy: [{ page: { key: "asc" } }, { sortOrder: "asc" }],
      select: {
        id: true,
        page: { select: { key: true } },
        heading: true,
        body: true,
        tone: { select: { code: true } },
        sortOrder: true,
        isPublished: true,
      },
    }),
  ]);

  const overrideBy = new Map(overrides.map((row) => [row.key, row]));

  const flattened = blocks.map((block) => ({
    id: block.id,
    pageKey: block.page.key,
    heading: block.heading,
    body: block.body,
    tone: asToneCode(block.tone?.code ?? "INFO"),
    sortOrder: block.sortOrder,
    isPublished: block.isPublished,
  }));

  return CONTENT_SLOTS.map((slot) => ({
    ...slot,
    override: overrideBy.get(slot.key) ?? null,
    blocks: slot.acceptsBlocks
      ? flattened.filter((block) => block.pageKey === slot.key)
      : [],
  }));
}

export type EditableSlot = Awaited<
  ReturnType<typeof listEditableContent>
>[number];
