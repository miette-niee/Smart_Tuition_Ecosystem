import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/EmptyState";
import { AdminAiAssistantChat } from "@/components/feature/AdminAiAssistantChat";
import { isAiBlocked } from "@/services/ai/access";
import { readAiWidgetEnabled } from "@/services/people/profile";
import { AiWidgetToggle } from "./AiWidgetToggle";

export default async function AdminAiAssistantPage() {
  const user = await requireRole(Role.ADMIN, Role.SYSTEM_ADMIN);
  const [blocked, widgetEnabled] = await Promise.all([
    isAiBlocked(user.id),
    readAiWidgetEnabled(user.id),
  ]);

  return (
    <>
      <PageHeader
        title="AI Assistant"
        description={
          user.role === Role.SYSTEM_ADMIN
            ? "Ask about anything in the system — people, enrolments, attendance, approvals, transport, homework — except billing, payments and payroll. It reads the live database and answers with real numbers."
            : "Ask about anything the front desk handles — fees, enrolments, leave/MC, class changes, attendance. It reads the live database and answers with real numbers."
        }
      />
      {blocked ? (
        <ErrorState
          title="AI Access Is Off for This Account"
          description="A System Admin has turned off AI access for this account. Contact one to have it restored."
        />
      ) : (
        <>
          <Card>
            <CardBody>
              <AiWidgetToggle initialEnabled={widgetEnabled} />
            </CardBody>
          </Card>
          <AdminAiAssistantChat ownerId={user.id} moneyTopicsBlocked={user.role === Role.SYSTEM_ADMIN} />
        </>
      )}
    </>
  );
}
