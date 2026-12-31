"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { saveRoom } from "@/services/actions/rooms";
import { fieldErrorsOf, useActionResult } from "@/lib/useActionResult";

export function AddRoomButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const formId = useId();
  const [state, formAction, pending] = useActionResult(saveRoom, {
    onSuccess: () => {
      setOpen(false);
      setName("");
      setCapacity("");
    },
  });

  const fieldErrors = fieldErrorsOf(state);
  const canSubmit = name.trim().length > 0 && capacity.trim().length > 0;

  return (
    <>
      <Button type="button" variant="success" size="sm" icon={Plus} onClick={() => setOpen(true)}>
        Add Room
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Room"
        description="What a tutor's Edit Class Room dropdown will be able to pick."
        footer={
          <>
            <Button type="button" variant="ghostDanger" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="success" loading={pending} disabled={!canSubmit}>
              Add Room
            </Button>
          </>
        }
      >
        <form id={formId} action={formAction} className="flex flex-col gap-4">
          <Input
            label="Room Name"
            name="name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={fieldErrors?.name}
          />
          <Input
            label="Capacity"
            name="capacity"
            type="number"
            min={1}
            required
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
            error={fieldErrors?.capacity}
          />
        </form>
      </Modal>
    </>
  );
}
