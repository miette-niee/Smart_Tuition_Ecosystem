"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { Mail, Trash2, Users } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { useToast } from "@/components/ui/Toast";
import {
  cancelClassInvite,
  removeStudentFromClass,
  setShowClassmatesToStudents,
} from "@/services/actions/classParticipants";
import { AddStudentsPanel } from "./AddStudentsPanel";
import type { getParticipantsForTutor } from "@/services/queries/tutor";

function ClassmatesVisibilityToggle({
  courseOfferingId,
  show,
}: {
  courseOfferingId: string;
  show: boolean;
}) {
  const [state, formAction, pending] = useActionState(setShowClassmatesToStudents, null);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();
  const lastHandled = useRef<typeof state>(null);

  useEffect(() => {
    if (!state || state === lastHandled.current) return;
    lastHandled.current = state;
    if (state.ok) {
      if (state.message) toast(state.message, "success");
    } else {
      toast(state.error, "error");
    }
  }, [state, toast]);

  return (
    <form
      key={`${courseOfferingId}-${show}`}
      ref={formRef}
      action={formAction}
    >
      <input type="hidden" name="courseOfferingId" value={courseOfferingId} />
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-secondary">
        Show Students Classmate
        <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
          <input
            type="checkbox"
            name="show"
            value="true"
            defaultChecked={show}
            disabled={pending}
            onChange={() => formRef.current?.requestSubmit()}
            className="peer sr-only"
          />
          <span className="pointer-events-none absolute inset-0 rounded-full bg-border transition-colors peer-checked:bg-primary" />
          <span className="pointer-events-none absolute left-0.5 h-4 w-4 rounded-full bg-bg shadow-sm transition-transform peer-checked:translate-x-4" />
        </span>
      </label>
    </form>
  );
}

export function Participants({
  courseOfferingId,
  data,
}: {
  courseOfferingId: string;
  data: Awaited<ReturnType<typeof getParticipantsForTutor>>;
}) {
  if (!data) return null;
  const { roster, invited, eligible, showClassmatesToStudents } = data;

  return (
    <div className="flex flex-col gap-4">
      {invited.length > 0 && (
        <Card>
          <CardHeader
            title="Invited"
            description="Waiting on the student to accept or decline."
          />
          <CardBody>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {invited.map((student) => (
                <li
                  key={student.studentId}
                  className="flex flex-col gap-2 rounded-lg border border-border p-3"
                >
                  <p className="flex min-w-0 items-center gap-1.5 text-sm text-primary">
                    <Mail className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                    <span className="truncate">{student.name}</span>
                  </p>
                  <ActionButton
                    action={cancelClassInvite}
                    fields={{ courseOfferingId, studentId: student.studentId }}
                    label="Withdraw"
                    variant="ghostDanger"
                    className="self-start"
                    confirm={`Withdraw the invite to ${student.name}?`}
                  />
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Participants"
          description={`${roster.length} student${roster.length === 1 ? "" : "s"} enrolled.`}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <ClassmatesVisibilityToggle
                courseOfferingId={courseOfferingId}
                show={showClassmatesToStudents}
              />
              <AddStudentsPanel courseOfferingId={courseOfferingId} eligible={eligible} />
            </div>
          }
        />
        <CardBody>
          {roster.length === 0 ? (
            <EmptyState
              title="Nobody Enrolled Yet"
              description="Add a student above, or wait for one to enrol themselves."
            />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {roster.map((student) => (
                <li
                  key={student.studentId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border p-3"
                >
                  <Link
                    href={`/tutor/students/${student.studentId}`}
                    className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    <Users className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
                    <span className="truncate">{student.name}</span>
                  </Link>
                  <ActionButton
                    action={removeStudentFromClass}
                    fields={{ courseOfferingId, studentId: student.studentId }}
                    label={<Trash2 className="h-3.5 w-3.5" aria-hidden />}
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 min-w-0 shrink-0 rounded-full p-0 text-secondary hover:bg-transparent hover:text-error"
                    confirm={`Remove ${student.name} from this class?`}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
