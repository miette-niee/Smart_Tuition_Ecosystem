import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { getSettings } from "@/services/queries/admin";
import { parseInvoiceCharges } from "@/lib/invoice-charges";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { InvoiceContentForm } from "../InvoiceContentForm";
import { InvoiceChargesForm } from "../InvoiceChargesForm";
import { InvoiceBillingForm } from "../InvoiceBillingForm";
import { InvoiceTemplateForm } from "../InvoiceTemplateForm";

export default async function InvoiceSettingsPage() {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const { settings } = await getSettings();
  const byKey = new Map(settings.map((setting) => [setting.key, setting.value]));
  const values = Object.fromEntries(byKey);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs items={[{ label: "Settings", href: "/admin/settings" }, { label: "Invoice" }]} />
        }
        title="Invoice"
        description="What appears on the invoice/receipt PDF a family downloads."
      />

      <Card>
        <CardHeader
          title="Invoice Template"
          description="Upload your own Word design for the invoice/receipt. Leave empty to use the built-in design below."
        />
        <CardBody>
          <InvoiceTemplateForm templateUrl={values.invoice_template_url || ""} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Billing Rules"
          description="The late-fee schedule and when a student is flagged as a chronic late payer."
        />
        <CardBody>
          <InvoiceBillingForm values={values} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Invoice Content"
          description="Payment terms and the footer note printed on every invoice and receipt."
        />
        <CardBody>
          <InvoiceContentForm values={values} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Charges"
          description="Optional named rows between Subtotal and Total — a service tax, a discount, anything else."
        />
        <CardBody>
          <InvoiceChargesForm
            enabled={values.invoice_charges_enabled === "true"}
            charges={parseInvoiceCharges(values.invoice_charges)}
            centerName={values.center_name || "Bright Path Tuition"}
            paymentTerms={
              values.invoice_payment_terms ||
              (Number(values.late_fee_per_day) > 0
                ? `Payment is due by the date above. A late fee of RM ${values.late_fee_per_day} per day applies to any balance still unpaid after the due date.`
                : "Payment is due by the date above.")
            }
            footerNote={
              values.invoice_footer_note || "This document is computer-generated and does not require a signature."
            }
          />
        </CardBody>
      </Card>
    </>
  );
}
