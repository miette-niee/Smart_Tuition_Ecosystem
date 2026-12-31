import { Role } from "@prisma/client";
import { Download } from "lucide-react";
import { requireRole } from "@/middleware/auth/guards";
import { getPayslipsForUser } from "@/services/queries/payroll";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { PayslipFilters } from "@/components/feature/PayslipFilters";
import { PayslipViewButton } from "@/components/feature/PayslipViewButton";
import { monthNameLabel } from "@/lib/format";

export default async function DriverPayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const user = await requireRole(Role.DRIVER);
  const { year: rawYear, month: rawMonth } = await searchParams;
  const payslips = await getPayslipsForUser(user.id);

  const years = [...new Set(payslips.map((slip) => slip.period.split("-")[0]))].sort().reverse();
  const monthNumbers = [...new Set(payslips.map((slip) => slip.period.split("-")[1]))].sort();
  const activeYear = years.includes(rawYear ?? "") ? (rawYear as string) : "";
  const activeMonth = monthNumbers.includes(rawMonth ?? "") ? (rawMonth as string) : "";
  const visible = payslips.filter((slip) => {
    const [year, month] = slip.period.split("-");
    return (!activeYear || year === activeYear) && (!activeMonth || month === activeMonth);
  });

  return (
    <>
      <PageHeader
        title="Payroll"
        description="Your pay, one month at a time. A new payslip appears here once the center runs payroll for that period."
      />

      <Card>
        <CardBody className="flex flex-col gap-4">
          {payslips.length === 0 ? (
            <EmptyState
              title="Nothing Here Yet"
              description="Your first payslip appears once the center generates payroll for a month you were paid."
            />
          ) : (
            <>
              <PayslipFilters
                basePath="/driver/payroll"
                year={activeYear}
                month={activeMonth}
                yearOptions={years.map((value) => ({ value, label: value }))}
                monthOptions={monthNumbers.map((value) => ({
                  value,
                  label: monthNameLabel(`0000-${value}`),
                }))}
              />
              <Table
                rowKey={(slip) => slip.id}
                columns={[
                  { key: "month", header: "Month", render: (slip) => monthNameLabel(slip.period) },
                  { key: "reference", header: "Reference", render: (slip) => slip.reference },
                  {
                    key: "status",
                    header: "Status",
                    render: (slip) => (
                      <Badge tone={slip.status === "PAID" ? "success" : "neutral"}>
                        {slip.status === "PAID" ? "Paid" : "Unpaid"}
                      </Badge>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    hideLabelOnMobile: true,
                    render: (slip) => (
                      <div className="flex items-center gap-2">
                        <PayslipViewButton payslipId={slip.id} />
                        <a href={`/api/payroll/${slip.id}/pdf`} target="_blank" rel="noreferrer">
                          <Button type="button" variant="secondary" size="sm" icon={Download}>
                            Download
                          </Button>
                        </a>
                      </div>
                    ),
                  },
                ]}
                rows={visible}
                empty={
                  <EmptyState
                    title="Nothing for This Filter"
                    description="Try a different year or month."
                  />
                }
              />
            </>
          )}
        </CardBody>
      </Card>
    </>
  );
}
