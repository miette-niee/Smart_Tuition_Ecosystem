"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { withdrawTeachingRequest } from "@/services/actions/teaching";
import type { ActionResult } from "@/services/actions/result";

export function UnsubmitRequestButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(withdrawTeachingRequest, null);
  const toast = useToast();
  const lastHandled = useRef<ActionResult | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    setOpen(false);
    if (state.ok) {
      if (state.message) toast(state.message, "success");
      router.push("/tutor/application/subject");
    } else {
      toast(state.error, "error");
    }
  }, [state, toast, router]);

  return (
    <>
      <Button type="button" variant="danger" size="sm" icon={Undo2} onClick={() => setOpen(true)}>
        Withdraw
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Are You Sure?"
        description="Withdraw this request? You can apply again later if you change your mind."
        footer={
          <>
            <Button type="button" variant="ghostDanger" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <form action={formAction}>
              <input type="hidden" name="id" value={requestId} />
              <Button type="submit" variant="destructive" loading={pending}>
                Confirm
              </Button>
            </form>
          </>
        }
      />
    </>
  );
}
