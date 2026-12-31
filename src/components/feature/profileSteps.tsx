"use client";

import { Role } from "@prisma/client";
import { Input, Textarea } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Select";
import { InfoHint } from "@/components/ui/InfoHint";
import type { FormStep } from "@/components/feature/StepForm";
import { readNric } from "@/lib/nric";
import {
  EmergencyContactFields,
  MY_BANKS,
  MY_STATES,
  emergencyContactFieldNames,
  emergencyContactRequiredFields,
  useEmergencyContactRows,
  type Address,
  type EmergencyContactDefaults,
  type Option,
} from "@/components/feature/profileFields";

export const EMPLOYMENT_TYPE_OPTIONS: Option[] = [
  { value: "PART_TIME", label: "Part Time" },
  { value: "FULL_TIME", label: "Full Time" },
];

export interface GenderOption extends Option {
  code: string;
}

export interface ProfileStepValues {
  school: string;
  previousSchool: string;
  gradeLevelLabel: string;
  specialty: string;
  qualification: string;
  bio: string;
  jobTitle: string;
  department: string;
  hourlyRate: string;
  monthlySalary: string;
  bankBeneficiaryName: string;
  bankName: string;
  bankAccountNumber: string;
  epfNumber: string;
  socsoNumber: string;
  tinNumber: string;
  licenseNumber: string;
  licenseExpiry: string;
  medicalNotes: string;
  allergies: string;
  insuranceCompanyName: string;
  hospitalPhone: string;
}

export const BLANK_PROFILE_STEP_VALUES: ProfileStepValues = {
  school: "",
  previousSchool: "",
  gradeLevelLabel: "",
  specialty: "",
  qualification: "",
  bio: "",
  jobTitle: "",
  department: "",
  hourlyRate: "",
  monthlySalary: "",
  bankBeneficiaryName: "",
  bankName: "",
  bankAccountNumber: "",
  epfNumber: "",
  socsoNumber: "",
  tinNumber: "",
  licenseNumber: "",
  licenseExpiry: "",
  medicalNotes: "",
  allergies: "",
  insuranceCompanyName: "",
  hospitalPhone: "",
};

export type ProfileStepMode = "create" | "edit";

export interface ProfileStepContext {
  mode: ProfileStepMode;
  role: Role;
  values: ProfileStepValues;
  genders: GenderOption[];
  nric: string;
  setNric: (value: string) => void;
  address: Address;
  setAddressField: (field: keyof Address, value: string) => void;
  employmentType: string;
  setEmploymentType: (value: string) => void;
  contactRows: ReturnType<typeof useEmergencyContactRows>;
  contactDefaults: EmergencyContactDefaults[];
  ownerLabel: string;
  gradeLevels?: Option[];
  studentExtras?: React.ReactNode;
}

export function personalDetailsStep(context: ProfileStepContext): FormStep {
  const facts = readNric(context.nric);
  const derivedGender = facts
    ? context.genders.find((option) => option.code === facts.genderCode)
    : undefined;

  return {
    id: "personal",
    title: "Personal Details",
    description: "Used for records, payroll and emergencies.",
    fields: ["icNumber", "dateOfBirth", "genderId"],
    requiredFields: { icNumber: "an NRIC" },
    render: ({ fieldErrors }) => (
      <>
        <Input
          label={
            <span className="inline-flex items-center gap-1">
              NRIC Number
              <InfoHint
                label="NRIC format"
                text="12 digits, e.g. 050812101234. Dashes are fine — they are stripped."
              />
            </span>
          }
          name="icNumber"
          required
          value={context.nric}
          onChange={(event) => context.setNric(event.target.value)}
          error={fieldErrors?.icNumber}
        />
        <DatePicker
          label={
            <span className="inline-flex items-center gap-1">
              Birthdate
              <InfoHint
                label="Where Birthdate comes from"
                text={facts ? "Read from the NRIC above." : "Fills in once a full NRIC is entered."}
              />
            </span>
          }
          name="dateOfBirth"
          value={facts?.dateOfBirth ?? ""}
          readOnly
        />
        <Input
          label={
            <span className="inline-flex items-center gap-1">
              Gender
              <InfoHint
                label="Where Gender comes from"
                text={
                  facts
                    ? "Read from the last digit of the NRIC."
                    : "Fills in once a full NRIC is entered."
                }
              />
            </span>
          }
          value={derivedGender?.label ?? ""}
          readOnly
        />
        <input type="hidden" name="genderId" value={derivedGender?.value ?? ""} />
      </>
    ),
  };
}

export function addressStep(context: ProfileStepContext): FormStep {
  return {
    id: "address",
    title: "Address",
    description: "Where the center should write to.",
    fields: ["addressLine1", "addressLine2", "city", "state", "postcode"],
    requiredFields: {
      addressLine1: "address line 1",
      addressLine2: "address line 2",
      postcode: "a postcode",
      city: "a city",
      state: "a state",
    },
    render: () => (
      <>
        <Input
          label="Address Line 1"
          name="addressLine1"
          required
          value={context.address.addressLine1}
          onChange={(event) => context.setAddressField("addressLine1", event.target.value)}
        />
        <Input
          label="Address Line 2"
          name="addressLine2"
          required
          value={context.address.addressLine2}
          onChange={(event) => context.setAddressField("addressLine2", event.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Postcode"
            name="postcode"
            required
            value={context.address.postcode}
            onChange={(event) => context.setAddressField("postcode", event.target.value)}
          />
          <Input
            label="City"
            name="city"
            required
            value={context.address.city}
            onChange={(event) => context.setAddressField("city", event.target.value)}
          />
        </div>
        <Select
          label="State"
          name="state"
          options={MY_STATES}
          placeholder="Choose"
          required
          value={context.address.state}
          onChange={(event) => context.setAddressField("state", event.target.value)}
        />
      </>
    ),
  };
}

export function studentDetailsStep(context: ProfileStepContext): FormStep {
  const { gradeLevels, values } = context;
  return {
    id: "student",
    title: "Student Details",
    description: "Standard and school.",
    fields: gradeLevels ? ["gradeLevelId", "school", "previousSchool"] : ["school", "previousSchool"],
    requiredFields: gradeLevels ? { gradeLevelId: "the Standard" } : undefined,
    render: ({ fieldErrors }) => (
      <>
        {gradeLevels ? (
          <Select
            label={
              <span className="inline-flex items-center gap-1">
                Standard
                <InfoHint
                  label="What Standard decides"
                  text="Decides which subjects they can enrol in."
                />
              </span>
            }
            name="gradeLevelId"
            options={gradeLevels}
            placeholder="Choose"
            required
            error={fieldErrors?.gradeLevelId}
          />
        ) : (
          <Input
            label={
              <span className="inline-flex items-center gap-1">
                Standard
                <InfoHint
                  label="Where Standard comes from"
                  text="Set by the center. Ask an admin if it looks wrong."
                />
              </span>
            }
            value={values.gradeLevelLabel || "—"}
            readOnly
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Current School" name="school" defaultValue={values.school} />
          <Input label="Previous School" name="previousSchool" defaultValue={values.previousSchool} />
        </div>
        {context.studentExtras}
      </>
    ),
  };
}

export function teachingDetailsStep(context: ProfileStepContext): FormStep {
  const { values } = context;
  return {
    id: "teaching",
    title: "Teaching Details",
    description: "What they teach.",
    fields: ["specialty", "qualification", "bio"],
    render: () => (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Specialty" name="specialty" defaultValue={values.specialty} />
          <Input label="Qualification" name="qualification" defaultValue={values.qualification} />
        </div>
        <Textarea
          label={
            <span className="inline-flex items-center gap-1">
              Short Bio
              <InfoHint label="Who sees this" text="Shown to parents deciding on a class." />
            </span>
          }
          name="bio"
          rows={4}
          defaultValue={values.bio}
        />
      </>
    ),
  };
}

const SET_BY_CENTER = "Set by the center. Ask an admin if it looks wrong.";

function centerSetLabel(label: string) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      <InfoHint label={`Where ${label} comes from`} text={SET_BY_CENTER} />
    </span>
  );
}

export function employmentStep(context: ProfileStepContext): FormStep {
  const { values, employmentType, setEmploymentType } = context;
  const salaried = employmentType === "FULL_TIME";
  const readOnly = context.mode === "edit";
  const payLabel = salaried ? "Monthly Salary (RM)" : "Hourly Rate (RM)";
  const payValue = salaried ? values.monthlySalary : values.hourlyRate;

  return {
    id: "employment",
    title: "Employment Details",
    description: readOnly
      ? "What the center has on record for your employment."
      : "Decides whether the center pays them by the hour or by the month.",
    fields: readOnly
      ? []
      : ["jobTitle", "department", "employmentType", "hourlyRate", "monthlySalary"],
    requiredFields: readOnly
      ? undefined
      : {
          jobTitle: "a job title",
          department: "a department",
          employmentType: "an employment type",
          ...(salaried
            ? { monthlySalary: "a monthly salary" }
            : { hourlyRate: "an hourly rate" }),
        },
    render: () =>
      readOnly ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={centerSetLabel("Job Title")} value={values.jobTitle || "—"} readOnly />
            <Input
              label={centerSetLabel("Department")}
              value={values.department || "—"}
              readOnly
            />
          </div>
          <Input
            label={centerSetLabel("Employment Type")}
            value={
              EMPLOYMENT_TYPE_OPTIONS.find((option) => option.value === employmentType)?.label ??
              "—"
            }
            readOnly
          />
          <Input label={centerSetLabel(payLabel)} value={payValue || "—"} readOnly />
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Job Title" name="jobTitle" required defaultValue={values.jobTitle} />
            <Input
              label="Department"
              name="department"
              required
              defaultValue={values.department}
            />
          </div>
          <Select
            label="Employment Type"
            name="employmentType"
            value={employmentType}
            onChange={(event) => setEmploymentType(event.target.value)}
            options={EMPLOYMENT_TYPE_OPTIONS}
            required
          />
          <Input
            label={payLabel}
            name={salaried ? "monthlySalary" : "hourlyRate"}
            type="number"
            min={0}
            step="0.01"
            required
            defaultValue={payValue}
          />
        </>
      ),
  };
}

export function bankInformationStep(context: ProfileStepContext): FormStep {
  const { values } = context;
  return {
    id: "bank",
    title: "Bank Information",
    description: "Where payroll sends the pay. The center is told when this changes.",
    fields: [
      "bankBeneficiaryName",
      "bankName",
      "bankAccountNumber",
      "epfNumber",
      "socsoNumber",
      "tinNumber",
    ],
    requiredFields: {
      bankBeneficiaryName: "a bank beneficiary name",
      bankName: "a bank",
      bankAccountNumber: "a bank account number",
      epfNumber: "an EPF number",
      socsoNumber: "a SOCSO / PERKESO number",
    },
    render: ({ fieldErrors }) => (
      <>
        <Input
          label="Bank Beneficiary Name"
          name="bankBeneficiaryName"
          required
          defaultValue={values.bankBeneficiaryName}
          error={fieldErrors?.bankBeneficiaryName}
        />
        <Select
          label="Bank Type"
          name="bankName"
          options={MY_BANKS}
          placeholder="Choose"
          required
          defaultValue={values.bankName}
        />
        <Input
          label="Bank Account Number"
          name="bankAccountNumber"
          inputMode="numeric"
          required
          defaultValue={values.bankAccountNumber}
          error={fieldErrors?.bankAccountNumber}
        />
        <Input label="EPF Number" name="epfNumber" required defaultValue={values.epfNumber} />
        <Input
          label="SOCSO / PERKESO Number"
          name="socsoNumber"
          required
          defaultValue={values.socsoNumber}
        />
        <Input label="TIN Number" name="tinNumber" defaultValue={values.tinNumber} />
      </>
    ),
  };
}

export function licenceStep(context: ProfileStepContext): FormStep {
  const { values } = context;
  return {
    id: "licence",
    title: "Licence and Vehicle",
    description: "Licence details for a driver on the roster.",
    fields: ["licenseNumber", "licenseExpiry"],
    requiredFields: {
      licenseNumber: "a licence number",
      licenseExpiry: "a licence expiry date",
    },
    render: ({ fieldErrors }) => (
      <>
        <Input
          label="Licence Number"
          name="licenseNumber"
          required
          defaultValue={values.licenseNumber}
          error={fieldErrors?.licenseNumber}
        />
        <DatePicker
          label="Licence Expiry"
          name="licenseExpiry"
          required
          defaultValue={values.licenseExpiry}
          error={fieldErrors?.licenseExpiry}
        />
      </>
    ),
  };
}

export function emergencyContactStep(context: ProfileStepContext): FormStep {
  return {
    id: "emergency",
    title: "Emergency Contact",
    description: `Who to call if something happens to ${context.ownerLabel} at the center.`,
    fields: emergencyContactFieldNames(context.contactRows.ids),
    requiredFields: emergencyContactRequiredFields(context.contactRows.ids),
    render: ({ fieldErrors }) => (
      <EmergencyContactFields
        rows={context.contactRows}
        fieldErrors={fieldErrors}
        ownerLabel={context.ownerLabel}
        ownerAddress={context.address}
        defaults={context.contactDefaults}
      />
    ),
  };
}

export function medicalStep(context: ProfileStepContext): FormStep {
  const { values } = context;
  return {
    id: "medical",
    title: "Medical Details",
    description: "Anything the center should know, and who to call.",
    fields: ["allergies", "medicalNotes", "insuranceCompanyName", "hospitalPhone"],
    render: () => (
      <>
        <Textarea label="Allergies" name="allergies" defaultValue={values.allergies} />
        <Textarea
          label={
            <span className="inline-flex items-center gap-1">
              Medical Notes
              <InfoHint
                label="What to put here"
                text="Anything a tutor should know. Leave blank if nothing applies."
              />
            </span>
          }
          name="medicalNotes"
          rows={2}
          defaultValue={values.medicalNotes}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={
              <span className="inline-flex items-center gap-1">
                Insurance Company Name
                <InfoHint
                  label="Example insurers"
                  text="e.g. Presidential, HTAR, Columbia Hospital"
                />
              </span>
            }
            name="insuranceCompanyName"
            defaultValue={values.insuranceCompanyName}
          />
          <Input
            label="Hospital Phone Number"
            name="hospitalPhone"
            defaultValue={values.hospitalPhone}
          />
        </div>
      </>
    ),
  };
}

export function roleProfileSteps(context: ProfileStepContext): FormStep[] {
  switch (context.role) {
    case Role.STUDENT:
      return [studentDetailsStep(context), medicalStep(context)];
    case Role.TUTOR:
      return [
        teachingDetailsStep(context),
        employmentStep(context),
        bankInformationStep(context),
        emergencyContactStep(context),
      ];
    case Role.ADMIN:
    case Role.SYSTEM_ADMIN:
      return [
        employmentStep(context),
        bankInformationStep(context),
        emergencyContactStep(context),
      ];
    case Role.DRIVER:
      return [
        licenceStep(context),
        employmentStep(context),
        bankInformationStep(context),
        emergencyContactStep(context),
      ];
    default:
      return [];
  }
}
