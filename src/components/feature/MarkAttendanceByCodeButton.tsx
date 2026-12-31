"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { ActionForm } from "@/components/feature/ActionForm";
import { markAttendanceByCode } from "@/services/actions/attendance";

export function MarkAttendanceByCodeButton({
  label = "Mark Attendance",
  variant = "primary",
  size = "md",
}: {
  label?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        icon={KeyRound}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Mark Attendance"
        description="Enter the 6-digit code your tutor shared in class."
      >
        <ActionForm
          action={markAttendanceByCode}
          submitLabel="Mark Attendance"
          submitIcon={KeyRound}
          errorTitle="Could not mark attendance"
          resetOnSuccess
          onSuccess={() => setOpen(false)}
        >
          {({ fieldErrors }) => (
            <Input
              label="Attendance Code"
              name="code"
              inputMode="numeric"
              maxLength={6}
              autoComplete="off"
              required
              error={fieldErrors?.code}
            />
          )}
        </ActionForm>
      </Modal>
    </>
  );
}
