import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getSettings } from "@/services/queries/admin";
import { getOvertimeRateSettings } from "@/services/payroll/overtime";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PayslipTemplateForm } from "../PayslipTemplateForm";
import { OvertimeRatesForm } from "../OvertimeRatesForm";

export default async function PayrollSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const [{ settings }, overtimeRates] = await Promise.all([getSettings(), getOvertimeRateSettings()]);
  const byKey = new Map(settings.map((setting) => [setting.key, setting.value]));
  const values = Object.fromEntries(byKey);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Payroll" }]} />
        }
        title="Payroll"
        description="What appears on the payslip PDF a staff member downloads."
      />

      <Card>
        <CardHeader
          title="Payslip Template"
          description="Upload your own Word design for the payslip. Leave empty to use the built-in design."
        />
        <CardBody>
          <PayslipTemplateForm templateUrl={values.payslip_template_url || ""} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Overtime"
          description="Staff clocked out past 6PM get overtime worked out from these rates — Employment Act 1955 (RM4,000/month threshold), not something this centre sets on its own."
        />
        <CardBody>
          <OvertimeRatesForm
            belowThresholdRateRm={overtimeRates.belowThresholdRateRm}
            belowThresholdMultiplier={overtimeRates.belowThresholdMultiplier}
            aboveThresholdRateRm={overtimeRates.aboveThresholdRateRm}
            aboveThresholdMultiplier={overtimeRates.aboveThresholdMultiplier}
          />
        </CardBody>
      </Card>
    </>
  );
}
