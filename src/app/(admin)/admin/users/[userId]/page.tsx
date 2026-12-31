import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookOpen, Calendar, Clock, GraduationCap, Mail, MapPin, Phone, User } from "lucide-react";
import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import {
  getDriverDetail,
  getParentDetail,
  getStaffDetail,
  getTutorDetail,
} from "@/services/queries/admin";
import { listSubjects } from "@/services/queries/common";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ContactLines } from "@/components/feature/ContactLines";
import { SectionFilters } from "@/components/feature/SectionFilters";
import { FilteredEmptyState } from "@/components/feature/FilteredEmptyState";
import { AdminMfaCard } from "@/components/feature/AdminMfaCard";
import {
  DAY_NAMES,
  formatDate,
  formatDateNumeric,
  formatMoney,
  formatTimeRange,
  humanise,
  requestTone,
} from "@/lib/format";
import { hoursLabel } from "@/lib/statInsights";
import { periodChanges } from "@/components/ui/Trend";
import { getEnrolmentMomentum } from "@/services/queries/trends";
import { TutorSubjectsCard } from "./TutorSubjectsCard";
import { ReviewTeachingRequestForm } from "./ReviewTeachingRequestForm";
import { FilterBar } from "@/components/ui/FilterBar";

function joinWithAnd(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{
    classStandard?: string;
    classSubject?: string;
    taughtStandard?: string;
    taughtSubject?: string;
  }>;
}) {
  await requireRole(Role.SYSTEM_ADMIN, Role.ADMIN);
  const { userId } = await params;
  const filters = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (!user) notFound();

  if (user.role === Role.STUDENT) {
    const student = await prisma.studentProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!student) notFound();
    redirect(`/admin/students/${student.id}?from=users`);
  }

  return (
    <>
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        User Management
      </Link>

      {user.role === Role.TUTOR && <TutorDetail userId={userId} filters={filters} />}
      {user.role === Role.PARENT && <ParentDetail userId={userId} />}
      {user.role === Role.DRIVER && <DriverDetail userId={userId} />}
      {(user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN) && (
        <StaffDetail userId={userId} isSystemAdmin={user.role === Role.SYSTEM_ADMIN} />
      )}
    </>
  );
}

function ContactCard({
  name,
  role,
  email,
  phone,
}: {
  name: string;
  role: string;
  email: string;
  phone: string | null;
}) {
  return (
    <Card>
      <CardHeader title="Who to Contact" />
      <CardBody className="flex flex-col gap-1">
        <p className="text-sm font-medium text-primary">{name}</p>
        <p className="text-xs text-secondary">{role}</p>
        <div className="mt-1 flex flex-col gap-0.5 text-sm">
          {phone && (
            <a
              href={`tel:${phone.replace(/\s/g, "")}`}
              className="flex items-center gap-1.5 text-primary hover:underline"
            >
              <Phone className="h-3.5 w-3.5 text-secondary" aria-hidden />
              {phone}
            </a>
          )}
          <a
            href={`mailto:${email}`}
            className="flex items-center gap-1.5 truncate text-primary hover:underline"
          >
            <Mail className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
            {email}
          </a>
        </div>
      </CardBody>
    </Card>
  );
}

function PersonContactCard({
  name,
  role,
  email,
  phone,
  address,
  emergencyContacts,
}: {
  name: string;
  role: string;
  email: string;
  phone: string | null;
  address: string | null;
  emergencyContacts: { id: string; name: string; phone: string | null; email: string | null }[];
}) {
  return (
    <Card>
      <CardBody className="flex flex-col gap-5">
        <div>
          <p className="text-sm font-medium text-primary">{name}</p>
          <p className="text-xs text-secondary">{role}</p>
          <ContactLines phone={phone} email={email} icNumber={null} address={address} />
        </div>

        <div className="border-t border-border pt-4">
          <p className="text-sm font-medium text-primary">
            Emergency Contact{emergencyContacts.length === 1 ? "" : "s"}
          </p>
          {emergencyContacts.length === 0 ? (
            <p className="mt-1 text-sm text-secondary">No emergency contact on file.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-3">
              {emergencyContacts.map((contact) => (
                <li key={contact.id}>
                  <p className="text-sm text-primary">{contact.name}</p>
                  <div className="mt-1 flex flex-col gap-1 text-sm">
                    {contact.phone && (
                      <a
                        href={`tel:${contact.phone.replace(/\s/g, "")}`}
                        className="flex items-center gap-1.5 text-primary hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                        {contact.phone}
                      </a>
                    )}
                    {contact.email && (
                      <a
                        href={`mailto:${contact.email}`}
                        className="flex items-center gap-1.5 truncate text-primary hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                        {contact.email}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

async function TutorDetail({
  userId,
  filters,
}: {
  userId: string;
  filters: {
    classStandard?: string;
    classSubject?: string;
    taughtStandard?: string;
    taughtSubject?: string;
  };
}) {
  const [tutor, allSubjects, mfa] = await Promise.all([
    getTutorDetail(userId),
    listSubjects(),
    prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } }),
  ]);
  if (!tutor) notFound();

  const enrolmentMomentum = await getEnrolmentMomentum({ tutorId: tutor.id });
  const totalEnrolled = tutor.classes.reduce((sum, row) => sum + row.enrolledCount, 0);
  const assignedSubjectIds = new Set(tutor.subjectsTaught.map((row) => row.subjectId));
  const canAssignMore = allSubjects.some((subject) => !assignedSubjectIds.has(subject.id));
  const pendingRequests = tutor.teachingRequests.filter((request) => request.status === "PENDING");

  function standardOptionsFor(rows: { gradeLevel: string; gradeLevelSortOrder: number }[]) {
    return [...new Map(rows.map((row) => [row.gradeLevel, row.gradeLevelSortOrder])).entries()]
      .sort((a, b) => a[1] - b[1])
      .map(([label]) => ({ value: label, label }));
  }
  function subjectOptionsFor(rows: { subject: string }[]) {
    return [...new Set(rows.map((row) => row.subject))]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name }));
  }

  const classStandardOptions = standardOptionsFor(tutor.classes);
  const classSubjectOptions = subjectOptionsFor(tutor.classes);
  const filteredClasses = tutor.classes.filter(
    (row) =>
      (!filters.classStandard || row.gradeLevel === filters.classStandard) &&
      (!filters.classSubject || row.subject === filters.classSubject),
  );

  const taughtStandardOptions = standardOptionsFor(tutor.subjectsTaught);
  const taughtSubjectOptions = subjectOptionsFor(tutor.subjectsTaught);
  const filteredSubjectsTaught = tutor.subjectsTaught.filter(
    (row) =>
      (!filters.taughtStandard || row.gradeLevel === filters.taughtStandard) &&
      (!filters.taughtSubject || row.subject === filters.taughtSubject),
  );

  const majors = [...new Set(tutor.subjectsTaught.map((row) => row.subject))];
  const weeklyTeachingMinutes = tutor.classes.reduce(
    (sum, row) => sum + row.endTime - row.startTime,
    0,
  );

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-xl text-primary sm:text-2xl">{tutor.name}</h1>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <User className="h-4 w-4 shrink-0" aria-hidden />
            Tutor
          </span>
          {majors.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden />
              {joinWithAnd(majors)}
            </span>
          )}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Classes Taught"
          value={tutor.classes.length}
          insight={`${hoursLabel(weeklyTeachingMinutes)} of teaching a week`}
        />
        <StatCard
          label="Students Enrolled"
          value={totalEnrolled}
          insight={
            tutor.classes.length > 0
              ? `Average ${Math.round(totalEnrolled / tutor.classes.length)} per class`
              : "No classes yet"
          }
          changes={periodChanges(enrolmentMomentum, "week")}
        />
        <StatCard
          label="Hourly Rate"
          value={tutor.hourlyRate === null ? "—" : formatMoney(tutor.hourlyRate)}
          insight={tutor.joinedOn ? `Joined ${formatDate(tutor.joinedOn)}` : "Join date not recorded"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Classes"
              description="Every class this tutor currently teaches."
            />
            {(classStandardOptions.length > 0 || classSubjectOptions.length > 0) && (
              <FilterBar>
                <SectionFilters
                  filters={[
                    {
                      key: "classStandard",
                      label: "Standard",
                      placeholder: "All Standards",
                      options: classStandardOptions,
                    },
                    {
                      key: "classSubject",
                      label: "Subject",
                      placeholder: "All Subjects",
                      options: classSubjectOptions,
                    },
                  ]}
                />
              </FilterBar>
            )}
            <CardBody className="pt-0">
              {filteredClasses.length === 0 ? (
                <FilteredEmptyState
                  filterKeys={["classStandard", "classSubject"]}
                  emptyTitle="No Classes Yet"
                  emptyDescription="Not assigned to teach anything yet."
                />
              ) : (
                <ul className="flex flex-col gap-2">
                  {filteredClasses.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary">{row.subject}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary">
                          <span className="inline-flex items-center gap-1.5">
                            <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            {row.gradeLevel}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            {DAY_NAMES[row.dayOfWeek]} {formatTimeRange(row.startTime, row.endTime)}
                          </span>
                          {row.room && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {row.room}
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="text-sm text-secondary">
                        {row.enrolledCount} enrolled
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <TutorSubjectsCard
            userId={userId}
            subjectsTaught={filteredSubjectsTaught}
            standardOptions={taughtStandardOptions}
            subjectOptions={taughtSubjectOptions}
            canAssignMore={canAssignMore}
          />

          {pendingRequests.length > 0 && (
            <Card>
              <CardHeader
                title="Teaching Requests"
                description="Approving adds the subject to Subjects Taught immediately."
              />
              <CardBody>
                <ul className="flex flex-col gap-3">
                  {pendingRequests.map((request) => (
                    <li key={request.id} className="rounded-lg border border-border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-primary">{request.subject}</p>
                        <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                          <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {request.gradeLevel}
                        </span>
                        <Badge tone={requestTone[request.status]}>{humanise(request.status)}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-secondary">{request.reason}</p>
                      <div className="mt-3">
                        <ReviewTeachingRequestForm id={request.id} />
                      </div>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <PersonContactCard
            name={tutor.name}
            role="Tutor"
            email={tutor.email}
            phone={tutor.phone}
            address={tutor.address}
            emergencyContacts={tutor.emergencyContacts}
          />

          {tutor.bio && (
            <Card>
              <CardHeader title="Bio" />
              <CardBody>
                <p className="text-sm text-primary">{tutor.bio}</p>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Details" />
            <CardBody className="flex flex-col gap-2 text-sm">
              <p>
                <span className="text-secondary">Qualification: </span>
                <span className="text-primary">{tutor.qualification ?? "—"}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <span className="text-secondary">Joined: </span>
                <span className="inline-flex items-center gap-1 text-primary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {tutor.joinedOn ? formatDate(tutor.joinedOn) : "—"}
                </span>
              </p>
            </CardBody>
          </Card>

          <AdminMfaCard userId={userId} enabled={Boolean(mfa?.totpEnabledAt)} />
        </div>
      </div>
    </>
  );
}

async function ParentDetail({ userId }: { userId: string }) {
  const [parent, mfa] = await Promise.all([
    getParentDetail(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } }),
  ]);
  if (!parent) notFound();

  return (
    <>
      <PageHeader title={parent.name} description="Parent or Guardian" />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Children Linked"
          value={parent.children.length}
          insight={
            parent.children.length > 0
              ? [...new Set(parent.children.map((child) => child.gradeLevel))].join(", ")
              : "Not linked to a student yet"
          }
        />
        <StatCard
          label="Occupation"
          value={parent.occupation ?? "—"}
          insight={parent.employer ?? "Employer not recorded"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader title="Children" description="Students this guardian is linked to." />
            <CardBody>
              {parent.children.length === 0 ? (
                <EmptyState title="No Children Linked" description="Not linked to any student yet." />
              ) : (
                <ul className="flex flex-col gap-2">
                  {parent.children.map((child) => (
                    <li
                      key={child.studentId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/admin/students/${child.studentId}?from=users`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {child.name}
                        </Link>
                        <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-secondary">
                          <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                          {child.gradeLevel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {child.isEmergencyContact && (
                          <Badge tone="warning">Emergency contact</Badge>
                        )}
                        <span className="text-sm text-secondary">{child.relationship}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <ContactCard
            name={parent.name}
            role="Parent / Guardian"
            email={parent.email}
            phone={parent.phone}
          />
          {parent.employer && (
            <Card>
              <CardHeader title="Employer" />
              <CardBody>
                <p className="text-sm text-primary">{parent.employer}</p>
              </CardBody>
            </Card>
          )}

          <AdminMfaCard userId={userId} enabled={Boolean(mfa?.totpEnabledAt)} />
        </div>
      </div>
    </>
  );
}

async function DriverDetail({ userId }: { userId: string }) {
  const [driver, mfa] = await Promise.all([
    getDriverDetail(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } }),
  ]);
  if (!driver) notFound();

  const totalReserved = driver.routes.reduce((sum, row) => sum + row.reservedCount, 0);
  const busiestRoute = driver.routes.reduce<(typeof driver.routes)[number] | null>(
    (busiest, route) => (busiest === null || route.reservedCount > busiest.reservedCount ? route : busiest),
    null,
  );

  return (
    <>
      <PageHeader
        title={driver.name}
        description={`Driver${driver.vehiclePlate ? ` · ${driver.vehiclePlate}` : ""}`}
        action={
          <Badge tone={driver.onDuty ? "success" : "neutral"}>
            {driver.onDuty ? "On Duty" : "Off Duty"}
          </Badge>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Routes Assigned"
          value={driver.routes.length}
          insight={busiestRoute ? `Busiest: ${busiestRoute.name}` : "No routes yet"}
        />
        <StatCard
          label="Students Reserved"
          value={totalReserved}
          insight={
            driver.routes.length > 0
              ? `Average ${Math.round(totalReserved / driver.routes.length)} per route`
              : "No routes yet"
          }
        />
        <StatCard
          label="Vehicle Seats"
          value={driver.vehicleSeats ?? "—"}
          insight={
            driver.vehiclePlate
              ? [driver.vehiclePlate, driver.vehicleModel].filter(Boolean).join(" · ")
              : "No vehicle assigned"
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader title="Routes" description="Transport routes this driver covers." />
            <CardBody>
              {driver.routes.length === 0 ? (
                <EmptyState title="No Routes Assigned" description="Not assigned to any route yet." />
              ) : (
                <ul className="flex flex-col gap-2">
                  {driver.routes.map((route) => (
                    <li
                      key={route.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary">{route.name}</p>
                        <p className="mt-0.5 text-xs text-secondary">{route.areasServed}</p>
                      </div>
                      <span className="text-sm text-secondary">
                        {route.reservedCount} reserved
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <PersonContactCard
            name={driver.name}
            role="Driver"
            email={driver.email}
            phone={driver.phone}
            address={driver.address}
            emergencyContacts={driver.emergencyContacts}
          />
          <Card>
            <CardHeader title="Licence & Vehicle" />
            <CardBody className="flex flex-col gap-2 text-sm">
              <p>
                <span className="text-secondary">Licence: </span>
                <span className="text-primary">{driver.licenseNumber ?? "—"}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <span className="text-secondary">Expires: </span>
                <span className="inline-flex items-center gap-1 text-primary">
                  {driver.licenseExpiry && (
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  )}
                  {driver.licenseExpiry ? formatDateNumeric(driver.licenseExpiry) : "—"}
                </span>
              </p>
              <p>
                <span className="text-secondary">Vehicle: </span>
                <span className="text-primary">{driver.vehicleModel ?? "—"}</span>
              </p>
            </CardBody>
          </Card>

          <AdminMfaCard userId={userId} enabled={Boolean(mfa?.totpEnabledAt)} />
        </div>
      </div>
    </>
  );
}

async function StaffDetail({ userId, isSystemAdmin }: { userId: string; isSystemAdmin: boolean }) {
  const [staff, mfa] = await Promise.all([
    getStaffDetail(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } }),
  ]);
  if (!staff) notFound();

  const roleLabel = isSystemAdmin ? "System Admin" : "Center Staff";

  return (
    <>
      <PageHeader
        title={staff.name}
        description={`${roleLabel}${staff.title ? ` · ${staff.title}` : ""}`}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader title="Details" />
            <CardBody className="flex flex-col gap-2 text-sm">
              <p>
                <span className="text-secondary">Department: </span>
                <span className="text-primary">{staff.department ?? "—"}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <span className="text-secondary">Joined: </span>
                <span className="inline-flex items-center gap-1 text-primary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {formatDate(staff.joinedOn)}
                </span>
              </p>
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <PersonContactCard
            name={staff.name}
            role="Center Staff"
            email={staff.email}
            phone={staff.phone}
            address={staff.address}
            emergencyContacts={staff.emergencyContacts}
          />

          <AdminMfaCard userId={userId} enabled={Boolean(mfa?.totpEnabledAt)} />
        </div>
      </div>
    </>
  );
}
