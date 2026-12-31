import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FullPageStatus } from "@/components/ui/FullPageStatus";
import { HOME_FOR_ROLE, requireUser } from "@/middleware/auth/guards";

export default async function AccessDeniedPage() {
  const user = await requireUser();

  return (
    <FullPageStatus
      icon={ShieldAlert}
      tone="warning"
      title="This Page Is Inaccessible"
      description="You don't have permission to view it with this account."
      primaryAction={
        <Link href={HOME_FOR_ROLE[user.role]}>
          <Button>Back to Dashboard</Button>
        </Link>
      }
    />
  );
}
