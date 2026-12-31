import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FullPageStatus } from "@/components/ui/FullPageStatus";

export default function NotFound() {
  return (
    <FullPageStatus
      icon={FileQuestion}
      tone="neutral"
      title="That Page Does Not Exist"
      description="The link may be out of date, or the record may belong to someone else — you can only open data linked to your own account."
      primaryAction={
        <Link href="/">
          <Button>Back to Dashboard</Button>
        </Link>
      }
    />
  );
}
