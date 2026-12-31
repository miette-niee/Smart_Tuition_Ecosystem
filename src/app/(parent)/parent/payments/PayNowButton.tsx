"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CopyField } from "@/components/ui/CopyField";

export function PayNowButton({
  studentName,
  period,
  invoiceNumber,
  bankAccount,
}: {
  studentName: string;
  period: string;
  invoiceNumber: string;
  bankAccount: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" icon={CreditCard} onClick={() => setOpen(true)}>
        Pay Now
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title="Online Payment">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-secondary">
            Online payment isn&rsquo;t set up for this center yet. Pay at the center
            counter or by bank transfer using the details below. An admin marks the
            invoice paid once it clears, and the status on this page updates
            automatically.
          </p>

          {bankAccount && <CopyField label="Bank Account" value={bankAccount} />}
          <CopyField label="Reference" value={invoiceNumber} />

          <p className="text-xs text-secondary">
            For {studentName}, {period}.
          </p>
        </div>
      </Modal>
    </>
  );
}
