"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function RescheduleConfirm({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="ghostDanger" size="sm" onClick={() => setOpen(true)}>
        Cancel Session
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Reschedule This Session?"
        description="A session can't be cancelled outright — ask for a new date and time instead. The original stays on the timetable until an admin approves the move."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Back
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => router.push(`/tutor/replacements?session=${sessionId}`)}
            >
              Reschedule
            </Button>
          </>
        }
      />
    </>
  );
}
