"use client";

import { useMemo, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ActionForm } from "@/components/feature/ActionForm";
import { addStudentToClass, inviteStudentsToClass } from "@/services/actions/classParticipants";

export function AddStudentsPanel({
  courseOfferingId,
  eligible,
}: {
  courseOfferingId: string;
  eligible: { studentId: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(
    () =>
      eligible.filter((student) =>
        student.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [eligible, query],
  );

  function toggle(studentId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  return (
    <>
      <Button icon={UserPlus} size="sm" onClick={() => setOpen(true)}>
        Add Participants
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Participants"
        description="Invite them to accept first, or add them straight in."
      >
        {eligible.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-3 text-sm text-secondary">
            No other students in this Standard are free to add — everyone eligible is already
            enrolled or invited.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search
                className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
                aria-hidden
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                aria-label="Search students"
                className="h-10 w-full rounded-lg border border-border bg-field pl-9 pr-3 text-sm text-primary placeholder:text-secondary"
              />
            </div>

            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {filtered.length === 0 ? (
                <li className="p-2 text-sm text-secondary">No students match.</li>
              ) : (
                filtered.map((student) => (
                  <li key={student.studentId}>
                    <label className="flex items-center gap-2 rounded-md border border-transparent p-2 text-sm text-primary transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop">
                      <input
                        type="checkbox"
                        checked={selected.has(student.studentId)}
                        onChange={() => toggle(student.studentId)}
                        className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                      />
                      <span className="truncate">{student.name}</span>
                    </label>
                  </li>
                ))
              )}
            </ul>

            <p className="text-xs text-secondary">
              {selected.size} student{selected.size === 1 ? "" : "s"} selected
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
              <ActionForm
                action={addStudentToClass}
                submitLabel={selected.size > 1 ? "Add All" : "Add"}
                submitVariant="secondary"
                errorTitle="Could not add that student"
                extraValid={selected.size > 0}
                onSuccess={() => {
                  setSelected(new Set());
                  setOpen(false);
                }}
              >
                {() => (
                  <>
                    <input type="hidden" name="courseOfferingId" value={courseOfferingId} />
                    {[...selected].map((studentId) => (
                      <input key={studentId} type="hidden" name="studentId" value={studentId} />
                    ))}
                  </>
                )}
              </ActionForm>
              <ActionForm
                action={inviteStudentsToClass}
                submitLabel="Invite"
                submitIcon={UserPlus}
                submitVariant="success"
                errorTitle="Could not send invites"
                extraValid={selected.size > 0}
                onSuccess={() => {
                  setSelected(new Set());
                  setOpen(false);
                }}
              >
                {() => (
                  <>
                    <input type="hidden" name="courseOfferingId" value={courseOfferingId} />
                    {[...selected].map((studentId) => (
                      <input key={studentId} type="hidden" name="studentId" value={studentId} />
                    ))}
                  </>
                )}
              </ActionForm>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
