"use client";

import { useState } from "react";
import { Pencil, Check } from "lucide-react";
import { ActionButton, ActionForm } from "@/components/feature/ActionForm";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { saveRoom, deleteRoom } from "@/services/actions/rooms";

export interface RoomRow {
  id: string;
  name: string;
  capacity: number;
}

export function RoomsCard({ rooms }: { rooms: RoomRow[] }) {
  if (rooms.length === 0) {
    return (
      <EmptyState
        title="No Rooms Added"
        description="Add one before a tutor can pick a room on their New Class form."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {rooms.map((room) => (
        <RoomListRow key={room.id} room={room} />
      ))}
    </ul>
  );
}

function RoomListRow({ room }: { room: RoomRow }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="rounded-lg border border-border p-3">
        <ActionForm
          action={saveRoom}
          submitLabel="Save"
          submitIcon={Check}
          submitVariant="success"
          errorTitle="Could not save the room"
          onSuccess={() => setEditing(false)}
          requireDirty
          footer={
            <Button type="button" variant="ghostDanger" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          }
        >
          {({ fieldErrors }) => (
            <div className="grid w-full gap-4 sm:grid-cols-2">
              <input type="hidden" name="id" value={room.id} />
              <Input
                label="Room Name"
                name="name"
                defaultValue={room.name}
                required
                error={fieldErrors?.name}
              />
              <Input
                label="Capacity"
                name="capacity"
                type="number"
                min={1}
                defaultValue={room.capacity}
                required
                error={fieldErrors?.capacity}
              />
            </div>
          )}
        </ActionForm>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
      <p className="text-sm text-primary">
        {room.name} <span className="text-secondary">— {room.capacity} seats</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>
          Edit
        </Button>
        <ActionButton
          action={deleteRoom}
          fields={{ id: room.id }}
          label="Remove"
          icon="remove"
          variant="danger"
          confirm={`Remove ${room.name}? Any class still set to this room needs to be moved first.`}
        />
      </div>
    </li>
  );
}
