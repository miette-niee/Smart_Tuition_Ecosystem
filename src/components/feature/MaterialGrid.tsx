"use client";

import { useState } from "react";
import {
  Calendar,
  File,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatDate } from "@/lib/format";

export interface MaterialGridItem {
  id: string;
  title: string;
  fileUrl: string;
  uploadedAt: Date;
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export function extensionOf(url: string): string {
  return url.split(".").pop()?.toLowerCase().split("?")[0] ?? "";
}

export function iconForExtension(ext: string) {
  if (IMAGE_EXTENSIONS.has(ext)) return ImageIcon;
  if (ext === "pdf") return FileText;
  if (ext === "xlsx" || ext === "csv") return FileSpreadsheet;
  return File;
}

export function MaterialGrid({
  materials,
  renderActions,
}: {
  materials: MaterialGridItem[];
  renderActions?: (material: MaterialGridItem) => React.ReactNode;
}) {
  const [preview, setPreview] = useState<MaterialGridItem | null>(null);
  const ext = preview ? extensionOf(preview.fileUrl) : "";
  const isImage = IMAGE_EXTENSIONS.has(ext);
  const isPdf = ext === "pdf";

  return (
    <>
      <ul className="flex flex-col gap-2">
        {materials.map((material) => {
          const Icon = iconForExtension(extensionOf(material.fileUrl));
          return (
            <li
              key={material.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border p-4"
            >
              <button
                type="button"
                onClick={() => setPreview(material)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left hover:text-primary"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="truncate text-sm font-medium text-primary">
                  {material.title}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-3">
                <span className="inline-flex items-center gap-1 text-xs text-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatDate(material.uploadedAt)}
                </span>
                {renderActions && renderActions(material)}
              </div>
            </li>
          );
        })}
      </ul>

      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.title ?? ""}
        className="sm:max-w-3xl"
      >
        {preview &&
          (isImage ? (
            <img
              src={preview.fileUrl}
              alt={preview.title}
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={preview.fileUrl}
              title={preview.title}
              className="h-[70vh] w-full rounded-lg border border-border"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-secondary">
              <p>This file type can&rsquo;t be previewed here.</p>
              <a
                href={preview.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline"
              >
                Open in a new tab
              </a>
            </div>
          ))}
      </Modal>
    </>
  );
}
