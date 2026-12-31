"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { StagedFileTile } from "@/components/feature/StagedFileTile";

const ACCEPT = ".png,.jpg,.jpeg,.webp,.gif";

export function ReportAttachmentField({ error }: { error?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);

  function clear() {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <Field label="Screenshot" error={error} hint="Optional — a photo of the screen helps a lot.">
      <input
        ref={inputRef}
        type="file"
        name="attachment"
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      {file ? (
        <StagedFileTile file={file} onRemove={clear} />
      ) : (
        <Button
          type="button"
          variant="secondary"
          icon={Upload}
          onClick={() => inputRef.current?.click()}
          className="w-full"
        >
          Attach a Photo
        </Button>
      )}
    </Field>
  );
}
