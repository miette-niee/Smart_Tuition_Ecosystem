"use client";

import { Input } from "@/components/ui/Input";

export function EntitlementRow({
  leaveTypeId,
  label,
  entitled,
  used,
}: {
  leaveTypeId: string;
  label: string;
  entitled: number;
  used: number;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <input type="hidden" name="leaveTypeId" value={leaveTypeId} />
      <Input
        label={label}
        name={`entitled_${leaveTypeId}`}
        type="number"
        min={used}
        max={365}
        step="0.5"
        defaultValue={entitled}
      />
      <p className="text-xs text-secondary">
        {used} day{used === 1 ? "" : "s"} already approved this year.
      </p>
    </div>
  );
}
