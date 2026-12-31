import { getContentBlocks } from "@/services/queries/content";
import { cn } from "@/lib/cn";

const TONES = {
  INFO: "border-border bg-surface",
  WARNING: "border-warning/30 bg-warning-surface",
  SUCCESS: "border-success/30 bg-success-surface",
} as const;

const HEADINGS = {
  INFO: "text-primary",
  WARNING: "text-warning",
  SUCCESS: "text-success",
} as const;

export async function ContentBlocks({
  pageKey,
  tokens = {},
  className,
}: {
  pageKey: string;
  tokens?: Record<string, string | number>;
  className?: string;
}) {
  const blocks = await getContentBlocks(pageKey, tokens);
  if (blocks.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {blocks.map((block) => (
        <section
          key={block.id}
          className={cn("rounded-lg border p-4", TONES[block.tone])}
        >
          {block.heading && (
            <h2 className={cn("text-sm font-medium", HEADINGS[block.tone])}>
              {block.heading}
            </h2>
          )}
          {block.body && (
            <p
              className={cn(
                "text-sm whitespace-pre-line text-secondary",
                block.heading && "mt-1",
              )}
            >
              {block.body}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
