import Link from "next/link";
import { Calendar, Clock } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import type { AudienceCode } from "@/services/content/resolve";
import { listEditableContent } from "@/services/queries/content";
import { countAudience, listAllAnnouncements } from "@/services/queries/announcements";
import { postAnnouncement, retireAnnouncement } from "@/services/actions/announcements";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/feature/ActionForm";
import { TabCount, tabClasses } from "@/components/ui/tab-parts";
import { PageTabBar } from "@/components/ui/PageTabBar";
import { SlotEditor } from "./SlotEditor";
import { AnnouncementForm } from "./AnnouncementForm";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";

const AUDIENCE_LABEL: Record<AudienceCode, string> = {
  ALL: "Everybody",
  STUDENT: "Students",
  PARENT: "Parents",
  TUTOR: "Tutors",
  DRIVER: "Drivers",
  ADMIN: "Staff",
  SYSTEM_ADMIN: "System Admins",
};

const TONE_BADGE = {
  INFO: "neutral",
  WARNING: "warning",
  URGENT: "error",
} as const;

const TONE_LABEL = {
  INFO: "Information",
  WARNING: "Needs attention",
  URGENT: "Urgent",
} as const;

export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);

  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "wording" ? "wording" : "notices";

  const [slots, notices] = await Promise.all([
    listEditableContent(),
    listAllAnnouncements(),
  ]);

  const reach = await Promise.all(
    notices.map((notice) => countAudience(notice.audiences)),
  );

  const now = new Date();

  const TABS = [
    { value: "notices", label: "Notices", count: notices.length },
    { value: "wording", label: "Page Wording", count: slots.length },
  ] as const;

  return (
    <>
      <PageHeader
        title="Page Content"
        description="Post notices to the whole center, and reword the headings people see."
      />

      <PageTabBar aria-label="Filter page content">
        {TABS.map((entry) => {
          const active = entry.value === tab;
          return (
            <Link
              key={entry.value}
              href={`/admin/content?tab=${entry.value}`}
              role="tab"
              aria-selected={active}
              className={tabClasses(active)}
              scroll={false}
            >
              {entry.label}
              <TabCount value={entry.count} active={active} />
            </Link>
          );
        })}
      </PageTabBar>

      {tab === "notices" ? (
        <>
          <Card>
            <CardHeader
              title="Post a Notice"
              description="Appears on the notice board of every role you tick, and in their bell until they mark it read."
            />
            <CardBody>
              <AnnouncementForm action={postAnnouncement} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Notices"
              description="Reads are counted against the number of active accounts each notice went to."
            />
            <CardBody>
              {notices.length === 0 ? (
                <EmptyState
                  title="Nothing Posted Yet"
                  description="A notice reaches every role you choose, straight away."
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {notices.map((notice, index) => {
                    const expired =
                      notice.expiresAt !== null && notice.expiresAt <= now;
                    const audience = reach[index];

                    return (
                      <li
                        key={notice.id}
                        className="rounded-lg border border-border p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
                              {notice.title}
                              <Badge tone={TONE_BADGE[notice.tone]}>
                                {TONE_LABEL[notice.tone]}
                              </Badge>
                              {notice.isPinned && <Badge>Pinned</Badge>}
                              {expired && <Badge tone="neutral">Expired</Badge>}
                            </p>
                            <p className="mt-1 text-sm whitespace-pre-line text-secondary">
                              {notice.body}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-1 text-xs text-secondary">
                              {notice.audiences
                                .map((value) => AUDIENCE_LABEL[value])
                                .join(", ")}{" "}
                              · {notice.postedBy.name} ·{" "}
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                {formatDateTime(notice.createdAt)}
                              </span>
                              {notice.expiresAt && (
                                <span className="inline-flex items-center gap-1">
                                  · {expired ? "expired" : "until"}
                                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                  {formatDate(notice.expiresAt)}
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-2">
                            <span className="text-xs text-secondary tabular-nums">
                              {formatNumber(notice._count.reads)} of{" "}
                              {formatNumber(audience)} read
                            </span>
                            <ActionButton
                              action={retireAnnouncement}
                              fields={{ id: notice.id }}
                              label="Take Down"
                              icon="delete"
                              variant="danger"
                              confirm={`Take down "${notice.title}"? It disappears from every dashboard.`}
                            />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
        </>
      ) : (
        <>
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-sm text-primary">
              Changes are live as soon as you save — there is no separate
              publish step.
            </p>
            <p className="mt-1 text-sm text-secondary">
              Clearing a field puts the built-in wording back, so a page can
              never end up with a blank heading. Placeholders in braces, like{" "}
              <code className="font-mono text-xs">{"{gradeLevel}"}</code>, are
              replaced per student.
            </p>
          </div>

          <div className="flex flex-col gap-6">
            {slots.map((slot) => (
              <SlotEditor key={slot.key} slot={slot} />
            ))}
          </div>
        </>
      )}

      <div className="h-16 sm:hidden" aria-hidden />
    </>
  );
}
