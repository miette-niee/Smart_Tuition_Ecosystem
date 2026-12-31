"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/format";

export function ErrorLogDetail({
  message,
  stack,
  path,
  createdAt,
}: {
  message: string;
  stack: string | null;
  path: string | null;
  createdAt: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Details
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Error Details"
        description={formatDateTime(createdAt)}
        className="sm:max-w-2xl"
      >
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-xs font-medium text-secondary">Message</p>
            <p className="mt-1 text-sm break-words text-primary">{message}</p>
          </div>
          {path && (
            <div>
              <p className="text-xs font-medium text-secondary">Path</p>
              <p className="mt-1 text-sm break-all text-primary">{path}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-secondary">Stack trace</p>
            <pre className="mt-1 max-h-96 overflow-auto rounded-lg border border-border bg-surface p-3 text-xs whitespace-pre-wrap text-primary">
              {stack || "No stack trace was captured for this error."}
            </pre>
          </div>
        </div>
      </Modal>
    </>
  );
}
