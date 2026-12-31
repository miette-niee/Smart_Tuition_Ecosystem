"use client";

import { useEffect, useRef, useState } from "react";
import { Braces, Check, FileText, X } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { DocxThumbnail } from "@/components/feature/DocxThumbnail";
import { updatePayslipTemplate } from "@/services/actions/admin";
import { checkPayslipTemplate } from "@/lib/uploads.client";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { PAYSLIP_TEMPLATE_PLACEHOLDERS } from "@/lib/payslip-template-placeholders";

export function PayslipTemplateForm({ templateUrl: initialTemplateUrl }: { templateUrl: string }) {
  const [templateUrl, setTemplateUrl] = useState(initialTemplateUrl);
  const [removeTemplate, setRemoveTemplate] = useState(false);
  const [fileName, setFileName] = useState("");
  const [previewBuffer, setPreviewBuffer] = useState<ArrayBuffer | null>(null);
  const [placeholdersOpen, setPlaceholdersOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const hasTemplate = templateUrl && !removeTemplate;

  useEffect(() => {
    if (!initialTemplateUrl) return;
    let cancelled = false;
    fetch(initialTemplateUrl)
      .then((response) => response.arrayBuffer())
      .then((buffer) => {
        if (!cancelled) setPreviewBuffer(buffer);
      })
      .catch(() => {
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickFile(file: File | null) {
    if (!file) return;
    const error = checkPayslipTemplate(file);
    if (error) {
      toast(error, "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFileName(file.name);
    setTemplateUrl("pending");
    setRemoveTemplate(false);
    setPreviewBuffer(null);
    file.arrayBuffer().then(setPreviewBuffer);
  }

  return (
    <div className="flex flex-col gap-4">
      <ActionForm
        action={updatePayslipTemplate}
        submitLabel="Save"
        submitVariant="success"
        submitIcon={Check}
        errorTitle="Could not save the payslip template"
        requireDirty
        onSuccess={() => setRemoveTemplate(false)}
      >
        {({ fieldErrors }) => (
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-primary">Template</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Braces}
                onClick={() => setPlaceholdersOpen(true)}
              >
                Placeholders
              </Button>
            </div>

            <div className="flex flex-col items-start">
              <div className="relative aspect-square w-28 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  name="template"
                  accept=".docx"
                  className="hidden"
                  onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={hasTemplate ? "Click to replace the template" : "Click to upload a template"}
                  className={cn(
                    "flex h-full w-full flex-col overflow-hidden rounded-lg border text-left",
                    hasTemplate
                      ? "border-border bg-surface hover:border-secondary"
                      : "border-dashed border-border text-secondary hover:border-secondary hover:text-primary",
                  )}
                >
                  {hasTemplate ? (
                    <>
                      <div className="relative min-h-0 flex-1 overflow-hidden">
                        <div className="flex h-full flex-col items-center justify-center gap-2 p-2 text-center text-secondary">
                          <FileText className="h-6 w-6 shrink-0" aria-hidden />
                        </div>
                        {previewBuffer && <DocxThumbnail buffer={previewBuffer} />}
                      </div>
                      <div className="flex items-center gap-1 border-t border-border bg-bg px-2 py-1.5">
                        <FileText className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                        <span className="truncate text-[10px] font-medium text-primary">
                          {fileName || "Template uploaded"}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-2 text-center">
                      <FileText className="h-6 w-6 shrink-0" aria-hidden />
                      <span className="text-xs">Upload template</span>
                    </div>
                  )}
                </button>
                {hasTemplate && (
                  <button
                    type="button"
                    onClick={() => {
                      setRemoveTemplate(true);
                      setTemplateUrl("");
                      setFileName("");
                      setPreviewBuffer(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Remove template"
                    className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-bg text-secondary shadow-sm hover:text-error"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </div>
            </div>

            {fieldErrors?.template && <p className="text-xs text-error">{fieldErrors.template}</p>}
            <input type="hidden" name="remove_template" value={removeTemplate ? "true" : "false"} />
          </div>
        )}
      </ActionForm>

      <Modal
        open={placeholdersOpen}
        onClose={() => setPlaceholdersOpen(false)}
        title="Placeholders Your Word Document Can Use"
        description="Type these tokens anywhere in your document — the system replaces each with the real value when a staff member downloads their payslip."
        className="sm:max-w-2xl"
      >
        <ul className="flex flex-col gap-1.5 text-xs">
          {PAYSLIP_TEMPLATE_PLACEHOLDERS.map((item) => (
            <li key={item.token} className="flex flex-wrap items-baseline gap-x-2">
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">{item.token}</code>
              <span className="text-secondary">{item.description}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
