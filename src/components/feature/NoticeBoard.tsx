import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { NoticeItem } from "./NoticeItem";
import type { AnnouncementRow } from "@/services/queries/announcements";

export function NoticeBoard({ notices }: { notices: AnnouncementRow[] }) {
  if (notices.length === 0) return null;

  const unread = notices.filter((notice) => notice.unread).length;
  const newestNotice = notices.reduce((newest, notice) =>
    new Date(notice.createdAt).getTime() > new Date(newest.createdAt).getTime() ? notice : newest,
  );

  return (
    <Card className="border-0 bg-transparent sm:border sm:border-border sm:bg-bg">
      <CardHeader
        title="Notice Board"
        description="Posted by the center. Urgent notices are outlined in red."
        action={
          <>
            <Link
              href="/admin/notices"
              className="flex items-center gap-0.5 text-xs font-medium text-primary sm:hidden"
            >
              Read More
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {unread > 0 && (
              <Badge tone="warning" className="hidden sm:inline-flex">
                {unread} unread
              </Badge>
            )}
          </>
        }
      />
      <CardBody>
        <ul className="sm:hidden">
          <NoticeItem notice={newestNotice} />
        </ul>
        <ul className="hidden flex-col gap-3 sm:flex">
          {notices.map((notice) => (
            <NoticeItem key={notice.id} notice={notice} />
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
