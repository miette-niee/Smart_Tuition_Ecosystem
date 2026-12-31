"use client";

import { useId, useState } from "react";
import { UserPlus, Check } from "lucide-react";
import Link from "next/link";

import { Role } from "@prisma/client";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { InfoHint } from "@/components/ui/InfoHint";
import { updateProfileInfo } from "@/services/actions/settings";
import type {
  ProfileEmergencyContact,
  ProfileInfoValues,
} from "@/services/people/profileValues";
import {
  useEmergencyContactRows,
  type Address,
  type EmergencyContactDefaults,
} from "@/components/feature/profileFields";
import {
  addressStep,
  personalDetailsStep,
  roleProfileSteps,
  type GenderOption,
  type ProfileStepContext,
} from "@/components/feature/profileSteps";

export type { ProfileInfoValues };

export function ProfileInfoEditor({
  role,
  values,
  genders,
  emergencyContacts,
}: {
  role: Role;
  values: ProfileInfoValues;
  genders: GenderOption[];
  emergencyContacts?: ProfileEmergencyContact[];
}) {
  const [nric, setNric] = useState(values.icNumber);
  const [employmentType, setEmploymentType] = useState(values.employmentTypeCode);
  const [address, setAddress] = useState<Address>({
    addressLine1: values.addressLine1,
    addressLine2: values.addressLine2,
    city: values.city,
    state: values.state,
    postcode: values.postcode,
  });
  const setAddressField = (field: keyof Address, value: string) =>
    setAddress((current) => ({ ...current, [field]: value }));

  const rowIdPrefix = useId().replace(/:/g, "");
  const contactDefaults: EmergencyContactDefaults[] = (emergencyContacts ?? []).map(
    (contact) => ({
      name: contact.name,
      phone: contact.phone ?? "",
      email: contact.email ?? "",
      addressLine1: contact.addressLine1 ?? "",
      addressLine2: contact.addressLine2 ?? "",
      city: contact.city ?? "",
      state: contact.state ?? "",
      postcode: contact.postcode ?? "",
    }),
  );
  const contactRows = useEmergencyContactRows(rowIdPrefix, contactDefaults.length || 1);

  const guardianAndNotes = (
    <>
      <div className="flex flex-col gap-4 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            Parent / Guardian Details
            <InfoHint
              label="Who the center calls"
              text="Anyone marked as an emergency contact is who the center calls if something happens to you at the center."
            />
          </p>
          <Link href="/student/settings/profile/guardians/new">
            <Button type="button" variant="secondary" size="sm" icon={UserPlus}>
              Add Parent / Guardian
            </Button>
          </Link>
        </div>

        {values.guardians.length === 0 ? (
          <p className="text-sm text-secondary">
            Nobody is linked yet. Add a parent or guardian so the center knows who to
            call.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {values.guardians.map((guardian) => (
              <li
                key={guardian.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-primary">{guardian.name}</p>
                  <p className="mt-0.5 text-xs text-secondary">{guardian.relationship}</p>
                  <p className="mt-1 text-sm text-secondary">
                    {[guardian.phone, guardian.email].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                {guardian.isEmergencyContact && (
                  <Badge tone="warning">Emergency contact</Badge>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Address Line 1" value={values.guardianAddressLine1 || "—"} readOnly />
          <Input label="Address Line 2" value={values.guardianAddressLine2 || "—"} readOnly />
          <Input label="Postcode" value={values.guardianPostcode || "—"} readOnly />
          <Input label="State" value={values.guardianState || "—"} readOnly />
          <Input label="City" value={values.guardianCity || "—"} readOnly />
        </div>
      </div>

      {values.tutorNotesForStudent.length > 0 && (
        <div className="flex flex-col gap-4 border-t border-border pt-4">
          <p className="text-sm font-medium text-primary">Notes from Your Tutors</p>
          {values.tutorNotesForStudent.map((entry, index) => (
            <Textarea
              key={`${entry.tutorName}-${index}`}
              label={
                <span className="inline-flex items-center gap-1">
                  {`Note from ${entry.tutorName}`}
                  <InfoHint label="Who wrote this" text="Left by this tutor — only they can edit it." />
                </span>
              }
              value={entry.note}
              readOnly
              rows={3}
            />
          ))}
        </div>
      )}
    </>
  );

  const context: ProfileStepContext = {
    mode: "edit",
    role,
    values,
    genders,
    nric,
    setNric,
    address,
    setAddressField,
    employmentType,
    setEmploymentType,
    contactRows,
    contactDefaults,
    ownerLabel: "me",
    studentExtras: role === Role.STUDENT ? guardianAndNotes : undefined,
  };

  const account: FormStep = {
    id: "account",
    title: "Account",
    description: "Who you are, and how the center reaches you.",
    fields: ["name", "email", "phone"],
    requiredFields: { name: "a name", email: "an email", phone: "a contact number" },
    render: ({ fieldErrors }) => (
      <>
        <Input
          label="Full Name"
          name="name"
          defaultValue={values.name}
          error={fieldErrors?.name}
          required
        />
        <Input
          label="Email"
          name="email"
          type="email"
          defaultValue={values.email}
          error={fieldErrors?.email}
          required
        />
        <Input
          label="Contact Number"
          name="phone"
          defaultValue={values.phone}
          error={fieldErrors?.phone}
          required
        />
      </>
    ),
  };

  const steps: FormStep[] = [
    account,
    personalDetailsStep(context),
    addressStep(context),
    ...roleProfileSteps(context),
  ];

  return (
    <StepForm
      action={updateProfileInfo}
      steps={steps}
      submitLabel="Save Changes"
      submitIcon={Check}
      submitVariant="success"
      title="Could not save that"
      requireDirty
    />
  );
}
