"use client";

import { RefreshCw } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { refreshOverdueInvoices } from "@/services/actions/billing";

export function RefreshOverdueButton() {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  return (
    <Button icon={RefreshCw}
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await refreshOverdueInvoices();
          toast(
            result.ok ? (result.message ?? "Done.") : result.error,
            result.ok ? "success" : "error",
          );
        })
      }
    >
      Mark Overdue
    </Button>
  );
}
