"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Plus, Search, X } from "lucide-react";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { InfoHint } from "@/components/ui/InfoHint";
import { Field, controlClasses, controlErrorClasses, readOnlyClasses } from "@/components/ui/Field";
import { StepForm, type FormStep } from "@/components/feature/StepForm";
import { createUser } from "@/services/actions/user-admin";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/ui/Toast";

import {
  BLANK_ADDRESS,
  MY_STATES,
  useEmergencyContactRows,
  type Address,
} from "@/components/feature/profileFields";
import {
  addressStep,
  medicalStep,
  personalDetailsStep,
  roleProfileSteps,
  studentDetailsStep,
  BLANK_PROFILE_STEP_VALUES,
  type ProfileStepContext,
} from "@/components/feature/profileSteps";

function generateTempPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%^&*-_=+";
  const all = upper + lower + digits + special;

  const randomFrom = (charset: string) => {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    return charset[bytes[0] % charset.length];
  };

  const length = 12;
  const chars = [randomFrom(upper), randomFrom(lower), randomFrom(digits), randomFrom(special)];
  while (chars.length < length) chars.push(randomFrom(all));

  for (let i = chars.length - 1; i > 0; i--) {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const j = bytes[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

interface Option {
  value: string;
  label: string;
}

interface GenderOption extends Option {
  code: string;
}

const ROLE_OPTIONS: Option[] = [
  { value: Role.STUDENT, label: "Student" },
  { value: Role.PARENT, label: "Parent or guardian" },
  { value: Role.TUTOR, label: "Tutor" },
  { value: Role.DRIVER, label: "Driver" },
  { value: Role.ADMIN, label: "Center staff" },
  { value: Role.SYSTEM_ADMIN, label: "System Admin" },
];

function NewGuardianRow({
  id,
  relationships,
  onRemove,
  removable,
  fieldErrors,
  studentAddress,
  trailingAction,
}: {
  id: string;
  relationships: Option[];
  onRemove: () => void;
  removable: boolean;
  fieldErrors?: Record<string, string>;
  studentAddress: Address;
  trailingAction?: React.ReactNode;
}) {
  const [sameAddress, setSameAddress] = useState(false);
  const [ownAddress, setOwnAddress] = useState<Address>(BLANK_ADDRESS);
  const address = sameAddress ? studentAddress : ownAddress;
  const setField = (field: keyof Address, value: string) =>
    setOwnAddress((current) => ({ ...current, [field]: value }));

  return (
    <div className="flex flex-col gap-4">
      {removable && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onRemove}
            className="text-secondary hover:text-error"
            aria-label="Remove this guardian"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Relationship to Student"
          name={`newGuardianRelationshipId-${id}`}
          options={relationships}
          placeholder="Choose"
          required
          error={fieldErrors?.[`newGuardianRelationshipId-${id}`]}
        />
        <Input
          label="Full Name"
          name={`newGuardianName-${id}`}
          required
          error={fieldErrors?.[`newGuardianName-${id}`]}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Contact Number"
          name={`newGuardianPhone-${id}`}
          required
        />
        <Input
          label="Email"
          name={`newGuardianEmail-${id}`}
          type="email"
          required
          error={fieldErrors?.[`newGuardianEmail-${id}`]}
        />
      </div>
      <Input
        label="NRIC"
        name={`newGuardianIcNumber-${id}`}
        required
        error={fieldErrors?.[`newGuardianIcNumber-${id}`]}
        hint="12 digits. Dashes are fine — they are stripped."
      />

      <Input
        label="Address Line 1"
        name={`newGuardianAddressLine1-${id}`}
        required
        value={address.addressLine1}
        onChange={(event) => setField("addressLine1", event.target.value)}
        readOnly={sameAddress}
      />
      <Input
        label="Address Line 2"
        name={`newGuardianAddressLine2-${id}`}
        required
        value={address.addressLine2}
        onChange={(event) => setField("addressLine2", event.target.value)}
        readOnly={sameAddress}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Postcode"
          name={`newGuardianPostcode-${id}`}
          required
          value={address.postcode}
          onChange={(event) => setField("postcode", event.target.value)}
          readOnly={sameAddress}
        />
        <Input
          label="City"
          name={`newGuardianCity-${id}`}
          required
          value={address.city}
          onChange={(event) => setField("city", event.target.value)}
          readOnly={sameAddress}
        />
      </div>
      {sameAddress ? (
        <Input label="State" value={address.state} readOnly />
      ) : (
        <Select
          label="State"
          name={`newGuardianState-${id}`}
          options={MY_STATES}
          placeholder="Choose"
          required
          value={address.state}
          onChange={(event) => setField("state", event.target.value)}
        />
      )}
      {sameAddress && (
        <input type="hidden" name={`newGuardianState-${id}`} value={address.state} />
      )}

      <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
        <input
          type="checkbox"
          checked={sameAddress}
          onChange={(event) => setSameAddress(event.target.checked)}
          className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
        />
        Same address as Student
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
          <input
            type="checkbox"
            name={`newGuardianIsEmergencyContact-${id}`}
            value="on"
            defaultChecked
            className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
          />
          <span className="inline-flex items-center gap-1">
            Mark as Emergency Contact
            <InfoHint
              label="Emergency contact"
              text="The center calls whoever is marked here if something happens to the student."
            />
          </span>
        </label>
        {trailingAction}
      </div>
    </div>
  );
}

function ChildSearchField({
  studentOptions,
}: {
  studentOptions: Option[];
}) {
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState<Option[]>([]);

  const needle = term.trim().toLowerCase();
  const matches = needle
    ? studentOptions
        .filter(
          (student) =>
            student.label.toLowerCase().includes(needle) &&
            !selected.some((child) => child.value === student.value),
        )
        .slice(0, 8)
    : [];

  function selectChild(option: Option) {
    setSelected((current) => [...current, option]);
    setTerm("");
  }
  function removeChild(value: string) {
    setSelected((current) => current.filter((child) => child.value !== value));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-primary">Children</legend>

      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((child) => (
            <li
              key={child.value}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm text-primary"
            >
              {child.label}
              <input type="hidden" name="linkedStudentIds" value={child.value} />
              <button
                type="button"
                onClick={() => removeChild(child.value)}
                aria-label={`Remove ${child.label}`}
                className="text-secondary hover:text-error"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
          aria-hidden
        />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search"
          aria-label="Search students"
          className="h-11 w-full rounded-lg border border-border bg-field pr-3 pl-9 text-sm text-primary placeholder:text-secondary"
        />
        {matches.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-border bg-bg shadow-lg">
            {matches.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  onClick={() => selectChild(option)}
                  className="flex min-h-11 w-full items-center px-3 text-left text-sm text-primary hover:bg-surface"
                >
                  {option.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </fieldset>
  );
}

export function CreateUserForm({
  gradeLevels,
  genders,
  relationships,
  studentOptions,
  canCreateSystemAdmin,
}: {
  gradeLevels: Option[];
  genders: GenderOption[];
  relationships: Option[];
  studentOptions: Option[];
  canCreateSystemAdmin: boolean;
}) {
  const roleOptions = canCreateSystemAdmin
    ? ROLE_OPTIONS
    : ROLE_OPTIONS.filter((option) => option.value !== Role.SYSTEM_ADMIN);
  const [role, setRole] = useState<string>(Role.STUDENT);
  const [nric, setNric] = useState("");
  const [password, setPassword] = useState("");
  const [autoGenPassword, setAutoGenPassword] = useState(false);
  const [passwordCopied, setPasswordCopied] = useState(false);
  const toast = useToast();
  function toggleAutoGenPassword(checked: boolean) {
    setAutoGenPassword(checked);
    setPassword(checked ? generateTempPassword() : "");
  }
  async function copyPassword() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(password);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = password;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setPasswordCopied(true);
      toast("Temporary password copied.", "success");
      setTimeout(() => setPasswordCopied(false), 2000);
    } catch {
      toast("Could not copy — select and copy the text manually.", "error");
    }
  }
  const [studentAddress, setStudentAddress] = useState<Address>(BLANK_ADDRESS);
  const setAddressField = (field: keyof Address, value: string) =>
    setStudentAddress((current) => ({ ...current, [field]: value }));

  const rowIdPrefix = useId();
  const nextGuardianRow = useRef(1);
  const [guardianRowIds, setGuardianRowIds] = useState<string[]>([`${rowIdPrefix}g0`]);
  const addGuardianRow = () =>
    setGuardianRowIds((ids) => [...ids, `${rowIdPrefix}g${nextGuardianRow.current++}`]);
  const removeGuardianRow = (id: string) =>
    setGuardianRowIds((ids) => ids.filter((existing) => existing !== id));

  const contactRows = useEmergencyContactRows(rowIdPrefix);

  const [employmentType, setEmploymentType] = useState("PART_TIME");


  const account: FormStep = {
    id: "account",
    title: "Account",
    description: "Who this is, and how they will sign in.",
    fields: ["role", "name", "email", "phone", "password"],
    requiredFields: {
      role: "an account type",
      name: "a name",
      email: "an email",
      phone: "a contact number",
      password: "a temporary password",
    },
    render: ({ fieldErrors }) => (
      <>
        <Select
          label="Account Type"
          name="role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          options={roleOptions}
          required
          error={fieldErrors?.role}
          hint="This decides what the account can see and do."
        />
        <Input
          label="Full Name"
          name="name"
          required
          error={fieldErrors?.name}
          hint="As it appears on their IC."
        />
        <Input
          label="Email"
          name="email"
          type="email"
          required
          error={fieldErrors?.email}
          hint="Used to sign in. Must be unique."
        />
        <Input
          label="Contact Number"
          name="phone"
          required
          error={fieldErrors?.phone}
        />
        <Field
          label="Temporary Password"
          htmlFor="password"
          required
          error={fieldErrors?.password}
          hint="At least 10 characters. Give it to them and ask them to change it."
        >
          <div className="relative">
            <input
              id="password"
              name="password"
              type="text"
              required
              readOnly={autoGenPassword}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={cn(
                controlClasses,
                autoGenPassword && readOnlyClasses,
                autoGenPassword && "pr-10",
                fieldErrors?.password && controlErrorClasses,
              )}
            />
            {autoGenPassword && password && (
              <button
                type="button"
                onClick={copyPassword}
                aria-label="Copy temporary password"
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-secondary hover:text-primary"
              >
                {passwordCopied ? (
                  <Check className="h-4 w-4 text-success" aria-hidden />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden />
                )}
              </button>
            )}
          </div>
          <label className="mt-1.5 flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
            <input
              type="checkbox"
              checked={autoGenPassword}
              onChange={(event) => toggleAutoGenPassword(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
            />
            Automatically Generate Temporary Password
          </label>
        </Field>
      </>
    ),
  };

  const context: ProfileStepContext = {
    mode: "create",
    role: role as Role,
    values: BLANK_PROFILE_STEP_VALUES,
    genders,
    nric,
    setNric,
    address: studentAddress,
    setAddressField,
    employmentType,
    setEmploymentType,
    contactRows,
    contactDefaults: [],
    ownerLabel: "them",
    gradeLevels,
  };

  const roleSteps: FormStep[] = (() => {
    switch (role) {
      case Role.STUDENT: {
        const guardianInformation: FormStep = {
          id: "guardian",
          title: "Guardian Information",
          description: "Link an existing guardian, or create a new one now.",
          fields: guardianRowIds.flatMap((id) => [
            `newGuardianName-${id}`,
            `newGuardianEmail-${id}`,
            `newGuardianRelationshipId-${id}`,
            `newGuardianIcNumber-${id}`,
          ]),
          requiredFields: Object.assign(
            {},
            ...guardianRowIds.map((id) => ({
              [`newGuardianRelationshipId-${id}`]: "the relationship to the student",
              [`newGuardianName-${id}`]: "the guardian's name",
              [`newGuardianPhone-${id}`]: "the guardian's contact number",
              [`newGuardianEmail-${id}`]: "the guardian's email",
              [`newGuardianIcNumber-${id}`]: "the guardian's NRIC",
              [`newGuardianAddressLine1-${id}`]: "address line 1",
              [`newGuardianAddressLine2-${id}`]: "address line 2",
              [`newGuardianPostcode-${id}`]: "a postcode",
              [`newGuardianCity-${id}`]: "a city",
              [`newGuardianState-${id}`]: "a state",
            })),
          ),
          render: ({ fieldErrors }) => (
            <>
              <div className="flex flex-col gap-3">
                {guardianRowIds.map((id, index) => (
                  <NewGuardianRow
                    key={id}
                    id={id}
                    relationships={relationships}
                    onRemove={() => removeGuardianRow(id)}
                    removable={guardianRowIds.length > 1}
                    fieldErrors={fieldErrors}
                    studentAddress={studentAddress}
                    trailingAction={
                      index === guardianRowIds.length - 1 ? (
                        <Button type="button" variant="secondary" onClick={addGuardianRow}>
                          <Plus className="h-4 w-4" aria-hidden />
                          Add Another Guardian
                        </Button>
                      ) : undefined
                    }
                  />
                ))}
                <p className="text-xs text-secondary">
                  Creates a Parent account for them using the temporary password above.
                  If that email already has an account, it is linked instead of
                  creating a duplicate.
                </p>
              </div>
            </>
          ),
        };

        return [studentDetailsStep(context), guardianInformation, medicalStep(context)];
      }
      case Role.TUTOR:
        return roleProfileSteps(context);
      case Role.PARENT: {
        const parentDetails: FormStep = {
          id: "parent",
          title: "Children Detail",
          description: "Link this guardian to their child, or children, right away.",
          fields: ["parentRelationshipTypeId"],
          requiredFields:
            studentOptions.length === 0
              ? undefined
              : {
                  parentRelationshipTypeId: "the relationship to the child",
                  linkedStudentIds: "at least one child",
                },
          render: ({ fieldErrors }) =>
            studentOptions.length === 0 ? (
              <p className="text-sm text-secondary">
                No student accounts exist yet — create the child&apos;s account
                first if you want it linked here.
              </p>
            ) : (
              <>
                <Select
                  label="Relationship to Child"
                  name="parentRelationshipTypeId"
                  options={relationships}
                  placeholder="Choose"
                  required
                  hint="Applies to every child selected below."
                  error={fieldErrors?.parentRelationshipTypeId}
                />
                <ChildSearchField studentOptions={studentOptions} />
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
                  <input
                    type="checkbox"
                    name="parentIsEmergencyContact"
                    value="on"
                    defaultChecked
                    className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
                  />
                  <span className="inline-flex items-center gap-1">
                    Mark as Emergency Contact
                    <InfoHint
                      label="Emergency contact"
                      text="Applies to every child selected above. The center calls whoever is marked here if something happens to the student."
                    />
                  </span>
                </label>
              </>
            ),
        };

        return [parentDetails];
      }
      default:
        return roleProfileSteps(context);
    }
  })();

  return (
    <StepForm
      action={createUser}
      steps={[account, personalDetailsStep(context), addressStep(context), ...roleSteps]}
      submitLabel="Create"
      title="Could not create the account"
      description="The account is active straight away — there is no approval step for an account the center creates."
      hideErrorBanner
      onCancel={
        <Link href="/admin/users">
          <Button type="button" variant="ghostDanger">
            Cancel
          </Button>
        </Link>
      }
    />
  );
}
