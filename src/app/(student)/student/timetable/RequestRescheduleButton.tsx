import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function RequestRescheduleButton({ sessionId }: { sessionId: string }) {
  return (
    <Link href={`/student/timetable/reschedule/${sessionId}`}>
      <Button icon={CalendarClock} variant="secondary" size="sm">
        Request Reschedule
      </Button>
    </Link>
  );
}
