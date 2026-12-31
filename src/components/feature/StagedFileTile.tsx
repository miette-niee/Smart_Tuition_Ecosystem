"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { extensionOf, iconForExtension } from "@/components/feature/MaterialGrid";
import { cn } from "@/lib/cn";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export function StagedFileTile({
  file,
  onRemove,
  size = "md",
}: {
  file: File;
  onRemove: () => void;
  size?: "sm" | "md";
}) {
  const isImage = IMAGE_EXTENSIONS.has(extensionOf(file.name));

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!isImage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, isImage]);

  const Icon = iconForExtension(extensionOf(file.name));
  const sm = size === "sm";

  return (
    <div className={cn("relative", sm ? "h-16 w-16" : "w-28")} title={file.name}>
      {previewUrl ? (
         
        <img
          src={previewUrl}
          alt={file.name}
          className={cn(
            "rounded-lg border border-border object-cover",
            sm ? "h-16 w-16" : "aspect-square w-28",
          )}
        />
      ) : (
        <div
          className={cn(
            "flex flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface p-1.5 text-center text-primary",
            sm ? "h-16 w-16" : "aspect-square w-28 gap-2 p-2",
          )}
        >
          {/* eslint-disable-next-line react-hooks/static-components -- dynamic icon-by-extension, same pattern as AttachmentTiles */}
          <Icon className={cn("shrink-0", sm ? "h-4 w-4" : "h-6 w-6")} aria-hidden />
          <span className={cn("w-full truncate font-medium leading-tight", sm ? "text-[10px]" : "text-xs")}>
            {file.name}
          </span>
        </div>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        className={cn(
          "absolute -top-1.5 -right-1.5 flex items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error",
          sm ? "h-5 w-5" : "h-6 w-6",
        )}
      >
        <X className={cn(sm ? "h-3 w-3" : "h-3.5 w-3.5")} aria-hidden />
      </button>
    </div>
  );
}
