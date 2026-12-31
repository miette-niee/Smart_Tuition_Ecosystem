"use client";

import { BellRing } from "lucide-react";
import { ActionForm } from "@/components/feature/ActionForm";
import { sendPaymentReminder } from "@/services/actions/billing";

export function ReminderButton({
  invoiceId,
  reminderCount,
  canLogToday,
}: {
  invoiceId: string;
  reminderCount: number;
  canLogToday: boolean;
}) {
  return (
    <ActionForm
      action={sendPaymentReminder}
      submitLabel="Log a Reminder"
      submitIcon={BellRing}
      submitVariant="secondary"
      errorTitle="Could not log the reminder"
      extraValid={canLogToday}
    >
      <input type="hidden" name="id" value={invoiceId} />
      <p className="text-sm text-secondary">
        {reminderCount === 0
          ? "Nobody has been chased about this invoice yet."
          : `Chased ${reminderCount} time${reminderCount === 1 ? "" : "s"} so far.`}
        {!canLogToday && " Already logged today — try again tomorrow."}
      </p>
    </ActionForm>
  );
}
