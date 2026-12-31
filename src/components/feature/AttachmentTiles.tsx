"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { DocxPreview } from "@/components/feature/DocxPreview";
import { CsvPreview } from "@/components/feature/CsvPreview";
import { XlsxPreview } from "@/components/feature/XlsxPreview";
import { extensionOf, iconForExtension } from "@/components/feature/MaterialGrid";
import { cn } from "@/lib/cn";

type Attachment = { id: string; url: string; fileName: string };

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const PLAYABLE_AUDIO_EXTENSIONS = new Set(["webm", "m4a", "mp3", "ogg", "opus", "wav"]);

export function AttachmentTiles({
  attachments,
  renderRemove,
  tileClassName,
}: {
  attachments: Attachment[];
  renderRemove?: (attachment: Attachment) => React.ReactNode;
  tileClassName?: string;
}) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const preview = previewIndex === null ? null : (attachments[previewIndex] ?? null);
  const ext = preview ? extensionOf(preview.url) : "";
  const isImage = IMAGE_EXTENSIONS.has(ext);
  const isPdf = ext === "pdf";
  const isDocx = ext === "docx";
  const isCsv = ext === "csv";
  const isXlsx = ext === "xlsx";

  const imageIndexes = attachments
    .map((attachment, index) => ({ index, isImage: IMAGE_EXTENSIONS.has(extensionOf(attachment.url)) }))
    .filter((entry) => entry.isImage)
    .map((entry) => entry.index);
  const positionInImages = previewIndex === null ? -1 : imageIndexes.indexOf(previewIndex);
  const hasGallery = isImage && imageIndexes.length > 1 && positionInImages !== -1;

  function step(delta: number) {
    if (!hasGallery) return;
    const next = (positionInImages + delta + imageIndexes.length) % imageIndexes.length;
    setPreviewIndex(imageIndexes[next]);
  }

  if (attachments.length === 0) return null;

  return (
    <>
      <div className={cn("flex flex-wrap gap-2", tileClassName && "min-w-0")}>
        {attachments.map((attachment, tileIndex) => {
          const tileExt = extensionOf(attachment.url);
          const Icon = iconForExtension(tileExt);
          const isTileImage = IMAGE_EXTENSIONS.has(tileExt);
          if (PLAYABLE_AUDIO_EXTENSIONS.has(tileExt)) {
            return (
              <div key={attachment.id} className="relative w-full min-w-0">
                <audio
                  controls
                  preload="metadata"
                  src={attachment.url}
                  className="h-10 w-full min-w-56"
                >
                  <a href={attachment.url}>{attachment.fileName}</a>
                </audio>
                {renderRemove && (
                  <div className="absolute -top-1.5 -right-1.5">{renderRemove(attachment)}</div>
                )}
              </div>
            );
          }
          return (
            <div key={attachment.id} className={cn("relative w-fit", tileClassName && "w-full min-w-0")}>
              <button
                type="button"
                onClick={() => setPreviewIndex(tileIndex)}
                title={attachment.fileName}
                className={cn(
                  "aspect-square w-28 max-w-full min-w-0 overflow-hidden rounded-lg border border-border bg-surface text-secondary hover:border-secondary hover:text-primary",
                  !isTileImage && "flex flex-col items-center justify-center gap-2 p-2 text-center",
                  tileClassName,
                )}
              >
                {isTileImage ? (
                   
                  <img
                    src={attachment.url}
                    alt={attachment.fileName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <>
                    <Icon className="h-6 w-6 shrink-0" aria-hidden />
                    <span className="w-full min-w-0 truncate px-0.5 text-xs font-medium leading-tight">
                      {attachment.fileName}
                    </span>
                  </>
                )}
              </button>
              {renderRemove && (
                <div className="absolute -top-1.5 -right-1.5">
                  {renderRemove(attachment)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        open={preview !== null}
        onClose={() => setPreviewIndex(null)}
        title={preview?.fileName ?? ""}
        className="sm:max-w-3xl"
      >
        {preview &&
          (isImage ? (
            <div
              className="relative h-[70vh]"
              tabIndex={-1}
              ref={(node) => node?.focus()}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") step(1);
                if (event.key === "ArrowLeft") step(-1);
              }}
            >
              { }
              <img
                src={preview.url}
                alt={preview.fileName}
                className="h-full w-full rounded-lg object-contain"
              />
              {hasGallery && (
                <>
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous image"
                    className="absolute top-1/2 left-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-bg/85 text-primary shadow-sm hover:bg-bg"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next image"
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-bg/85 text-primary shadow-sm hover:bg-bg"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden />
                  </button>
                </>
              )}
            </div>
          ) : isPdf ? (
            <iframe
              src={`${preview.url}#toolbar=0&navpanes=0&scrollbar=0`}
              title={preview.fileName}
              className="h-[70vh] w-full rounded-lg border border-border"
            />
          ) : isDocx ? (
            <DocxPreview url={preview.url} fileName={preview.fileName} />
          ) : isCsv ? (
            <CsvPreview url={preview.url} fileName={preview.fileName} />
          ) : isXlsx ? (
            <XlsxPreview url={preview.url} fileName={preview.fileName} />
          ) : (
            <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-secondary">
              <p>Your browser can&rsquo;t display this file type.</p>
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline"
              >
                Download {preview.fileName}
              </a>
            </div>
          ))}
      </Modal>
    </>
  );
}
