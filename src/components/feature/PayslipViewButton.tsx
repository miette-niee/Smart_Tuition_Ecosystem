"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatMoney } from "@/lib/format";

interface PayslipViewData {
  reference: string;
  periodRange: string;
  baseSalary: number;
  allowance: number;
  allowanceNote: string | null;
  overtimeAmount: number;
  overtimeNote: string | null;
  claimsTotal: number;
  deduction: number;
  deductionNote: string | null;
  employeeEpf: number;
  employerEpf: number;
  employeeSocso: number;
  employerSocso: number;
  employeeEis: number;
  employerEis: number;
  netPay: number;
  bankName: string | null;
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "green" | "red" }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 text-sm">
      <span className="text-secondary">{label}</span>
      <span
        className={
          tone === "green" ? "font-medium text-success" : tone === "red" ? "font-medium text-error" : "text-primary"
        }
      >
        {value}
      </span>
    </div>
  );
}

export function PayslipViewButton({ payslipId }: { payslipId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PayslipViewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    setOpen(true);
    if (data || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/payroll/${payslipId}/view`);
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      setError("Could not load this payslip. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" icon={Eye} onClick={handleOpen}>
        View
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={data ? `Payslip ${data.reference}` : "Payslip"}
        description={data ? `${data.periodRange}` : undefined}
      >
        {loading && <p className="text-sm text-secondary">Loading…</p>}
        {error && <p className="text-sm text-error">{error}</p>}
        {data && (
          <div className="flex flex-col gap-4">
            <div>
              <Row label="Base Salary" value={formatMoney(data.baseSalary)} />
              {data.allowance > 0 && (
                <Row
                  label={data.allowanceNote ? `Allowance (${data.allowanceNote})` : "Allowance"}
                  value={formatMoney(data.allowance)}
                  tone="green"
                />
              )}
              {data.overtimeAmount > 0 && (
                <Row
                  label={data.overtimeNote ? `Overtime (${data.overtimeNote})` : "Overtime"}
                  value={formatMoney(data.overtimeAmount)}
                  tone="green"
                />
              )}
              {data.claimsTotal > 0 && (
                <Row label="Approved Claims" value={formatMoney(data.claimsTotal)} tone="green" />
              )}
              {data.deduction > 0 && (
                <Row
                  label={data.deductionNote || "Unpaid leave"}
                  value={`-${formatMoney(data.deduction)}`}
                  tone="red"
                />
              )}
            </div>

            <div className="border-t border-border pt-3">
              <p className="mb-1 text-xs font-semibold tracking-wide text-secondary uppercase">
                Employer Contributions
              </p>
              <Row label="EPF" value={formatMoney(data.employerEpf)} />
              <Row label="SOCSO" value={formatMoney(data.employerSocso)} />
              <Row label="EIS" value={formatMoney(data.employerEis)} />
            </div>

            <div className="border-t border-border pt-3">
              <p className="mb-1 text-xs font-semibold tracking-wide text-secondary uppercase">
                Employee Contributions
              </p>
              <Row label="EPF" value={`-${formatMoney(data.employeeEpf)}`} tone="red" />
              <Row label="SOCSO" value={`-${formatMoney(data.employeeSocso)}`} tone="red" />
              <Row label="EIS" value={`-${formatMoney(data.employeeEis)}`} tone="red" />
            </div>

            {data.bankName && (
              <div className="border-t border-border pt-3">
                <Row label="Bank" value={data.bankName} />
              </div>
            )}

            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-base font-semibold text-primary">Net Pay</span>
              <span className="text-lg font-bold text-success">{formatMoney(data.netPay)}</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
