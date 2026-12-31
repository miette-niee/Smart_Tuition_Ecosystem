"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Paperclip, Send, X } from "lucide-react";
import { postHomeworkComment } from "@/services/actions/coursework";
import { checkPostAttachment } from "@/lib/uploads.client";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { ComposerHint, useSubmitOnEnter } from "@/components/ui/ComposerHint";
import { extensionOf, iconForExtension } from "@/components/feature/MaterialGrid";
import { cn } from "@/lib/cn";
import { useActionResult } from "@/lib/useActionResult";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const ACCEPT = ".pdf,.doc,.docx,.xlsx,.csv,.ppt,.pptx,.png,.jpg,.jpeg,.webp";

export function HomeworkCommentComposer({
  homeworkId,
  studentId,
}: {
  homeworkId: string;
  studentId?: string;
}) {
  const [, formAction, pending] = useActionResult(postHomeworkComment, {
    onSuccess: () => {
      setBody("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      formRef.current?.reset();
    },
  });
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  function pickFile(picked: File | null) {
    setFileError(null);
    if (!picked) {
      setFile(null);
      return;
    }
    const problem = checkPostAttachment(picked);
    if (problem) {
      setFileError(problem);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFile(picked);
  }

  const canSend = (body.trim().length > 0 || file !== null) && !pending;

  const handleKeyDown = useSubmitOnEnter(formRef, canSend);

  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-1.5">
      <input type="hidden" name="homeworkId" value={homeworkId} />
      {studentId && <input type="hidden" name="studentId" value={studentId} />}

      {file && (
        <div className="relative w-fit">
          {IMAGE_EXTENSIONS.has(extensionOf(file.name)) && previewUrl ? (
            <img
              src={previewUrl}
              alt={file.name}
              className="h-16 w-16 rounded-lg border border-border object-cover"
            />
          ) : (
            (() => {
              const FileIcon = iconForExtension(extensionOf(file.name));
              return (
                <div
                  title={file.name}
                  className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface p-1 text-secondary"
                >
                  <FileIcon className="h-5 w-5 shrink-0" aria-hidden />
                  <span className="w-full truncate px-0.5 text-center text-[10px] leading-tight">
                    {file.name}
                  </span>
                </div>
              );
            })()
          )}
          <button
            type="button"
            onClick={() => pickFile(null)}
            aria-label="Remove file"
            className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error"
          >
            <X className="h-3 w-3" aria-hidden />
          </button>
        </div>
      )}
      {fileError && <p className="text-xs text-error">{fileError}</p>}

      <div className="flex items-center gap-1 rounded-lg border border-border bg-field pl-3 focus-within:border-secondary">
        <textarea
          ref={textareaRef}
          name="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          aria-label="Ask a question"
          className="min-h-9 flex-1 resize-none overflow-hidden border-0 bg-transparent py-2 text-sm text-primary placeholder:text-secondary focus:outline-none"
        />

        <div className="flex shrink-0 items-center gap-0.5 py-1 pr-1">
          <EmojiPicker value={body} onChange={setBody} textareaRef={textareaRef} />

          <label className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary">
            <Paperclip className="h-4 w-4" aria-hidden />
            <input
              ref={fileInputRef}
              type="file"
              name="image"
              accept={ACCEPT}
              className="hidden"
              onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
            />
          </label>

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send"
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
              canSend ? "text-primary hover:bg-surface" : "text-secondary",
            )}
          >
            <Send className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>
      <ComposerHint />
    </form>
  );
}
