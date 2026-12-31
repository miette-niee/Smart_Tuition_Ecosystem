"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

export interface Option {
  value: string;
  label: string;
}

export interface Address {
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postcode: string;
}

export const BLANK_ADDRESS: Address = {
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postcode: "",
};

export const MY_STATES: Option[] = [
  "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang",
  "Perak", "Perlis", "Pulau Pinang", "Sabah", "Sarawak", "Selangor",
  "Terengganu", "Kuala Lumpur", "Labuan", "Putrajaya",
].map((name) => ({ value: name, label: name }));

export const MY_BANKS: Option[] = [
  "Maybank", "CIMB Bank", "Public Bank", "RHB Bank", "Hong Leong Bank",
  "AmBank", "Bank Islam Malaysia", "Bank Rakyat", "Alliance Bank",
  "Affin Bank", "Bank Simpanan Nasional", "Bank Muamalat Malaysia",
  "MBSB Bank", "Agrobank", "Al Rajhi Bank Malaysia", "UOB Malaysia",
  "OCBC Bank Malaysia", "HSBC Bank Malaysia", "Standard Chartered Malaysia",
  "Citibank Malaysia",
].map((name) => ({ value: name, label: name }));

export interface EmergencyContactDefaults extends Address {
  name: string;
  phone: string;
  email: string;
}

export const BLANK_EMERGENCY_CONTACT: EmergencyContactDefaults = {
  ...BLANK_ADDRESS,
  name: "",
  phone: "",
  email: "",
};

export function EmergencyContactRow({
  id,
  onRemove,
  removable,
  fieldErrors,
  ownerLabel,
  ownerAddress,
  trailingAction,
  defaults = BLANK_EMERGENCY_CONTACT,
}: {
  id: string;
  onRemove: () => void;
  removable: boolean;
  fieldErrors?: Record<string, string>;
  ownerLabel: string;
  ownerAddress: Address;
  trailingAction?: React.ReactNode;
  defaults?: EmergencyContactDefaults;
}) {
  const [sameAddress, setSameAddress] = useState(false);
  const [ownAddress, setOwnAddress] = useState<Address>({
    addressLine1: defaults.addressLine1,
    addressLine2: defaults.addressLine2,
    city: defaults.city,
    state: defaults.state,
    postcode: defaults.postcode,
  });
  const address = sameAddress ? ownerAddress : ownAddress;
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
            aria-label="Remove this contact"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Name"
          name={`emergencyContactName-${id}`}
          defaultValue={defaults.name}
          required
          error={fieldErrors?.[`emergencyContactName-${id}`]}
        />
        <Input
          label="Phone"
          name={`emergencyContactPhone-${id}`}
          defaultValue={defaults.phone}
          required
        />
      </div>
      <Input
        label="Email"
        name={`emergencyContactEmail-${id}`}
        type="email"
        required
        error={fieldErrors?.[`emergencyContactEmail-${id}`]}
      />

      <Input
        label="Address Line 1"
        name={`emergencyContactAddressLine1-${id}`}
        required
        value={address.addressLine1}
        onChange={(event) => setField("addressLine1", event.target.value)}
        readOnly={sameAddress}
      />
      <Input
        label="Address Line 2"
        name={`emergencyContactAddressLine2-${id}`}
        required
        value={address.addressLine2}
        onChange={(event) => setField("addressLine2", event.target.value)}
        readOnly={sameAddress}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Postcode"
          name={`emergencyContactPostcode-${id}`}
          required
          value={address.postcode}
          onChange={(event) => setField("postcode", event.target.value)}
          readOnly={sameAddress}
        />
        <Input
          label="City"
          name={`emergencyContactCity-${id}`}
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
          name={`emergencyContactState-${id}`}
          options={MY_STATES}
          placeholder="Choose"
          required
          value={address.state}
          onChange={(event) => setField("state", event.target.value)}
        />
      )}
      {sameAddress && (
        <input type="hidden" name={`emergencyContactState-${id}`} value={address.state} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-primary">
          <input
            type="checkbox"
            checked={sameAddress}
            onChange={(event) => setSameAddress(event.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--color-action)]"
          />
          Same address as {ownerLabel}
        </label>
        {trailingAction}
      </div>
    </div>
  );
}

export function useEmergencyContactRows(prefix: string, initialCount = 1) {
  const next = useRef(Math.max(initialCount, 1));
  const [ids, setIds] = useState<string[]>(() =>
    Array.from({ length: Math.max(initialCount, 1) }, (_, index) => `${prefix}c${index}`),
  );
  return {
    ids,
    add: () => setIds((current) => [...current, `${prefix}c${next.current++}`]),
    remove: (id: string) =>
      setIds((current) => (current.length > 1 ? current.filter((row) => row !== id) : current)),
  };
}

export function EmergencyContactFields({
  rows,
  fieldErrors,
  ownerLabel,
  ownerAddress,
  defaults = [],
}: {
  rows: ReturnType<typeof useEmergencyContactRows>;
  fieldErrors?: Record<string, string>;
  ownerLabel: string;
  ownerAddress: Address;
  defaults?: EmergencyContactDefaults[];
}) {
  return (
    <div className="flex flex-col gap-4">
      {rows.ids.map((id, index) => (
        <EmergencyContactRow
          key={id}
          id={id}
          onRemove={() => rows.remove(id)}
          removable={rows.ids.length > 1}
          fieldErrors={fieldErrors}
          ownerLabel={ownerLabel}
          ownerAddress={ownerAddress}
          defaults={defaults[index] ?? BLANK_EMERGENCY_CONTACT}
          trailingAction={
            index === rows.ids.length - 1 ? (
              <Button type="button" variant="secondary" onClick={rows.add}>
                <Plus className="h-4 w-4" aria-hidden />
                Add Another Emergency Contact
              </Button>
            ) : undefined
          }
        />
      ))}
    </div>
  );
}

export function emergencyContactFieldNames(ids: string[]): string[] {
  return ids.flatMap((id) => [`emergencyContactName-${id}`, `emergencyContactEmail-${id}`]);
}

export function emergencyContactRequiredFields(ids: string[]): Record<string, string> {
  return Object.assign(
    {},
    ...ids.map((id) => ({
      [`emergencyContactName-${id}`]: "a name",
      [`emergencyContactPhone-${id}`]: "a phone number",
      [`emergencyContactEmail-${id}`]: "an email",
      [`emergencyContactAddressLine1-${id}`]: "address line 1",
      [`emergencyContactAddressLine2-${id}`]: "address line 2",
      [`emergencyContactPostcode-${id}`]: "a postcode",
      [`emergencyContactCity-${id}`]: "a city",
      [`emergencyContactState-${id}`]: "a state",
    })),
  );
}
