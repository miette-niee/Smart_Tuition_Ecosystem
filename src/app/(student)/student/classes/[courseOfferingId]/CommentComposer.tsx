"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Send, X } from "lucide-react";
import { commentOnClassAnnouncement } from "@/services/actions/classStream";
import { checkCommentImage } from "@/lib/uploads.client";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { ComposerHint, useSubmitOnEnter } from "@/components/ui/ComposerHint";
import { cn } from "@/lib/cn";
import { useActionResult } from "@/lib/useActionResult";

export function CommentComposer({
  announcementId,
  initialBody = "",
}: {
  announcementId: string;
  initialBody?: string;
}) {
  const [, formAction, pending] = useActionResult(commentOnClassAnnouncement, {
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

  const [body, setBody] = useState(initialBody);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialBody) return;
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    const caret = initialBody.length;
    textarea.setSelectionRange(caret, caret);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickFile(picked: File | null) {
    setFileError(null);
    if (!picked) {
      setFile(null);
      return;
    }
    const problem = checkCommentImage(picked);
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
      <input type="hidden" name="announcementId" value={announcementId} />

      {file && previewUrl && (
        <div className="relative w-fit">
          <img
            src={previewUrl}
            alt={file.name}
            className="h-16 w-16 rounded-lg border border-border object-cover"
          />
          <button
            type="button"
            onClick={() => pickFile(null)}
            aria-label="Remove image"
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
          aria-label="Add a comment"
          className="min-h-9 flex-1 resize-none overflow-hidden border-0 bg-transparent py-2 text-sm text-primary placeholder:text-secondary focus:outline-none"
        />

        <div className="flex shrink-0 items-center gap-0.5 py-1 pr-1">
          <EmojiPicker value={body} onChange={setBody} textareaRef={textareaRef} />

          <label className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-surface hover:text-primary">
            <ImageIcon className="h-4 w-4" aria-hidden />
            <input
              ref={fileInputRef}
              type="file"
              name="image"
              accept="image/png,image/jpeg,image/webp,image/gif"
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
              canSend
                ? "text-primary hover:bg-surface"
                : "text-secondary",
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
