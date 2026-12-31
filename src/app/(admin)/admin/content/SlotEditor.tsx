import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ActionButton } from "@/components/feature/ActionForm";
import {
  deleteContentBlock,
  moveContentBlock,
  toggleContentBlock,
} from "@/services/actions/content";
import type { EditableSlot } from "@/services/queries/content";

export function SlotEditor({ slot }: { slot: EditableSlot }) {
  const override = slot.override;
  const liveTitle = override?.title?.trim() || slot.title;
  const liveSubtitle = override?.subtitle?.trim() || slot.subtitle;
  const edited = Boolean(override?.title?.trim() || override?.subtitle?.trim());
  const href = `/admin/content/${encodeURIComponent(slot.key)}`;

  return (
    <Card>
      <CardHeader
        title={slot.where}
        description={`Key: ${slot.key}`}
        action={
          <Link href={href}>
            <Button variant="secondary" size="sm" icon={Pencil}>
              Edit Wording
            </Button>
          </Link>
        }
      />
      <CardBody className="flex flex-col gap-4">
        <div className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-primary">{liveTitle}</p>
            {edited ? (
              <Badge tone="success">Edited</Badge>
            ) : (
              <Badge>Built-in wording</Badge>
            )}
          </div>
          {liveSubtitle && (
            <p className="mt-1 text-sm text-secondary">{liveSubtitle}</p>
          )}
        </div>

        {slot.acceptsBlocks && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-primary">
                Extra boxes on this page
              </p>
              <Link href={`${href}?block=new`}>
                <Button variant="secondary" size="sm" icon={Plus}>
                  Add Box
                </Button>
              </Link>
            </div>

            {slot.blocks.length === 0 ? (
              <p className="text-sm text-secondary">
                None yet. An added box appears on the page directly under this
                heading.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {slot.blocks.map((block, index) => (
                  <li
                    key={block.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-primary">
                          {block.heading || "(no heading)"}
                        </p>
                        {!block.isPublished && <Badge>Hidden</Badge>}
                        {block.tone !== "INFO" && (
                          <Badge
                            tone={
                              block.tone === "WARNING" ? "warning" : "success"
                            }
                          >
                            {block.tone === "WARNING" ? "Attention" : "Positive"}
                          </Badge>
                        )}
                      </div>
                      {block.body && (
                        <p className="mt-1 line-clamp-2 text-sm text-secondary">
                          {block.body}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      {index > 0 && (
                        <ActionButton
                          action={moveContentBlock}
                          fields={{ id: block.id, direction: "up" }}
                          label="Up"
                          icon="up"
                          variant="secondary"
                        />
                      )}
                      {index < slot.blocks.length - 1 && (
                        <ActionButton
                          action={moveContentBlock}
                          fields={{ id: block.id, direction: "down" }}
                          label="Down"
                          icon="down"
                          variant="secondary"
                        />
                      )}
                      <Link href={`${href}?block=${block.id}`}>
                        <Button variant="secondary" size="sm" icon={Pencil}>
                          Edit
                        </Button>
                      </Link>
                      <ActionButton
                        action={toggleContentBlock}
                        fields={{ id: block.id }}
                        label={block.isPublished ? "Hide" : "Show"}
                        icon={block.isPublished ? "hide" : "show"}
                        variant="secondary"
                      />
                      <ActionButton
                        action={deleteContentBlock}
                        fields={{ id: block.id }}
                        label="Delete"
                        icon="delete"
                        variant="danger"
                        confirm={`Delete "${block.heading || "this box"}"? The text is not recoverable.`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
