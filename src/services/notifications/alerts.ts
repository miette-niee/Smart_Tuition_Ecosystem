import { NotificationTone, Role } from "@prisma/client";
import {
  notify,
  notifyAdmins,
  notifyClassStudents,
  notifyClassStudentsAndGuardians,
  notifyGuardiansOf,
  notifyStudentAndGuardians,
  notifySystemAdmins,
} from "./emit";
import { toDateKey } from "@/lib/dateTime";

const { ERROR, NEUTRAL, WARNING } = NotificationTone;

async function allOf(tasks: Promise<void>[]): Promise<void> {
  await Promise.all(tasks);
}

/**
 * Where a "check your security settings" notification should send a role.
 * PARENT has no settings/profile page yet, so those notifications stay
 * unlinked for that role rather than pointing at a page that doesn't exist.
 */
function settingsProfileHref(role: Role | undefined): string | undefined {
  switch (role) {
    case Role.ADMIN:
    case Role.SYSTEM_ADMIN:
      return "/admin/settings/profile";
    case Role.TUTOR:
      return "/tutor/settings/profile";
    case Role.STUDENT:
      return "/student/settings/profile";
    case Role.DRIVER:
      return "/driver/settings/profile";
    default:
      return undefined;
  }
}

export const feeDueSoon = (studentProfileId: string, v: { amount: string; due: string; invoiceId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "FEE_DUE_SOON",
    title: `Fee of ${v.amount} due ${v.due}`,
    detail: "Pay at the center counter before the due date to avoid a late fee.",
    tone: WARNING,
    dedupeKey: `fee-due-soon:${v.invoiceId}`,
  });

export const lateFeeStarted = (studentProfileId: string, v: { perDay: string; invoiceId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "LATE_FEE_STARTED",
    title: "A late fee has started on your invoice",
    detail: `${v.perDay} is added for every day this stays unpaid.`,
    tone: ERROR,
    dedupeKey: `late-fee:${v.invoiceId}`,
  });

export const partPaymentReceived = (studentProfileId: string, v: { paid: string; balance: string; invoiceId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "PART_PAYMENT_RECEIVED",
    title: `${v.paid} received — ${v.balance} still outstanding`,
    detail: "Thank you. The remaining balance is still due.",
    tone: WARNING,
    dedupeKey: `part-payment:${v.invoiceId}:${v.paid}`,
  });

export const paymentReceived = (studentProfileId: string, v: { amount: string; period: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "PAYMENT_RECEIVED",
    title: `Payment received — ${v.amount}`,
    detail: `Thank you. The ${v.period} invoice is settled.`,
  });

export const invoiceRaised = (studentProfileId: string, v: { amount: string; period: string; due: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "INVOICE_RAISED",
    title: `New invoice for ${v.period} — ${v.amount}`,
    detail: `Due ${v.due}.`,
  });

export const autoBillFoundNobody = (v: { period: string }) =>
  notifySystemAdmins({
    kind: "AUTO_BILL_EMPTY",
    title: `Auto-bill ran for ${v.period} and billed nobody`,
    detail: "Usually a misconfiguration — check fees are set and students are enrolled.",
    tone: ERROR,
    dedupeKey: `auto-bill-empty:${v.period}`,
  });

export const familyChronicallyLate = (v: { studentName: string; lateCount: number; studentId: string }) =>
  notifyAdmins({
    kind: "CHRONICALLY_LATE",
    title: `${v.studentName}'s family is chronically late`,
    detail: `${v.lateCount} late or unpaid invoices. Consider a call before the next bill.`,
    tone: WARNING,
    dedupeKey: `chronic-late:${v.studentId}:${v.lateCount}`,
  });

export const childDidNotArrive = (studentProfileId: string, v: { studentName: string; subject: string; sessionId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "DID_NOT_ARRIVE",
    title: `${v.studentName} has not arrived at ${v.subject}`,
    detail: "The class has started and nobody has marked them in yet.",
    tone: ERROR,
    dedupeKey: `no-arrival:${v.sessionId}:${studentProfileId}`,
  });

export const childMarkedLate = (studentProfileId: string, v: { studentName: string; subject: string; minutes: number | null; sessionId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "MARKED_LATE",
    title:
      v.minutes === null
        ? `${v.studentName} was marked late`
        : `${v.studentName} arrived ${v.minutes} minute${v.minutes === 1 ? "" : "s"} late`,
    detail: `${v.subject}.`,
    tone: WARNING,
    dedupeKey: `late:${v.sessionId}:${studentProfileId}`,
  });

export const childCheckedIn = (studentProfileId: string, v: { studentName: string; subject: string; sessionId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "CHECKED_IN",
    title: `${v.studentName} is in class`,
    detail: `Checked in for ${v.subject}.`,
    dedupeKey: `checked-in:${v.sessionId}:${studentProfileId}`,
  });

export const attendanceBelowThreshold = (studentProfileId: string, v: { rate: number }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "ATTENDANCE_LOW",
    title: `Attendance has dropped to ${v.rate}%`,
    detail: "Below the 75% the center expects. Talk to the office if something is getting in the way.",
    tone: ERROR,
    dedupeKey: `attendance-low:${studentProfileId}:${v.rate}`,
  });

export const threeAbsencesInARow = (studentProfileId: string, v: { studentName: string; sessionId: string }) => allOf([
  notifyGuardiansOf(studentProfileId, {
    kind: "ABSENCE_STREAK",
    title: `${v.studentName} has missed three classes in a row`,
    detail: "Let the center know if there is something they should be aware of.",
    tone: ERROR,
    dedupeKey: `streak:${studentProfileId}:${v.sessionId}`,
  }),
  notifyAdmins({
    kind: "ABSENCE_STREAK",
    title: `${v.studentName} has missed three classes in a row`,
    detail: "Worth a call home.",
    tone: WARNING,
    dedupeKey: `streak-admin:${studentProfileId}:${v.sessionId}`,
  }),
]);

export const attendanceNotMarked = (tutorUserId: string, v: { subject: string; date: string; sessionId: string }) =>
  notify(tutorUserId, {
    kind: "ATTENDANCE_UNMARKED",
    title: `Attendance not marked for ${v.subject}`,
    detail: `The class on ${v.date} has finished and the roster is still empty.`,
    tone: WARNING,
    dedupeKey: `unmarked:${v.sessionId}`,
  });

export const centreAttendanceDipped = (v: { rate: number; week: string }) =>
  notifyAdmins({
    kind: "CENTRE_ATTENDANCE_DIP",
    title: `Centre attendance was ${v.rate}% this week`,
    detail: "Below target. Open Reports to see which classes pulled it down.",
    tone: WARNING,
    dedupeKey: `attendance-dip:${v.week}`,
  });

export const homeworkAssigned = (courseOfferingId: string, v: { title: string; subject: string; due: string; homeworkId: string }) =>
  notifyClassStudentsAndGuardians(courseOfferingId, {
    kind: "HOMEWORK_ASSIGNED",
    title: `New homework: ${v.title}`,
    detail: `${v.subject} — due ${v.due}.`,
    dedupeKey: `hw-assigned:${v.homeworkId}`,
  });

export const homeworkDueTomorrow = (studentProfileId: string, v: { title: string; subject: string; homeworkId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "HOMEWORK_DUE_TOMORROW",
    title: `"${v.title}" is due tomorrow`,
    detail: `${v.subject} — not submitted yet.`,
    tone: WARNING,
    dedupeKey: `hw-tomorrow:${v.homeworkId}:${studentProfileId}`,
  });

export const homeworkMissed = (studentProfileId: string, v: { title: string; subject: string; homeworkId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "HOMEWORK_MISSED",
    title: `"${v.title}" was never submitted`,
    detail: `${v.subject} — the due date has passed.`,
    tone: ERROR,
    dedupeKey: `hw-missed:${v.homeworkId}:${studentProfileId}`,
  });

export const homeworkGradedForGuardians = (studentProfileId: string, v: { studentName: string; title: string; score: string; submissionId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "HOMEWORK_GRADED",
    title: `${v.studentName}'s "${v.title}" was graded`,
    detail: v.score,
    dedupeKey: `hw-graded:${v.submissionId}`,
  });

export const feedbackLeft = (studentUserId: string, v: { title: string; submissionId: string }) =>
  notify(studentUserId, {
    kind: "HOMEWORK_FEEDBACK",
    title: `Your tutor left feedback on "${v.title}"`,
    detail: "Open the homework to read it.",
    dedupeKey: `hw-feedback:${v.submissionId}`,
  });

export const tutorRepliedToComment = (studentUserId: string, v: { title: string; commentId: string }) =>
  notify(studentUserId, {
    kind: "HOMEWORK_COMMENT_REPLY",
    title: `Your tutor replied on "${v.title}"`,
    detail: "Open the homework to read the reply.",
    dedupeKey: `hw-comment:${v.commentId}`,
  });

export const studentCommented = (tutorUserId: string, v: { studentName: string; title: string; commentId: string }) =>
  notify(tutorUserId, {
    kind: "HOMEWORK_COMMENT",
    title: `${v.studentName} commented on "${v.title}"`,
    detail: "Open the submission to reply.",
    dedupeKey: `hw-student-comment:${v.commentId}`,
  });

export const submissionsWaiting = (tutorUserId: string, v: { count: number; oldestDays: number }) =>
  notify(tutorUserId, {
    kind: "GRADING_BACKLOG",
    title: `${v.count} submission${v.count === 1 ? "" : "s"} still ungraded`,
    detail: `The oldest has been waiting ${v.oldestDays} days.`,
    tone: WARNING,
    dedupeKey: `grading-backlog:${tutorUserId}:${toDateKey(new Date())}`,
  });

export const quizPublished = (courseOfferingId: string, v: { title: string; subject: string; quizId: string }) =>
  notifyClassStudents(courseOfferingId, {
    kind: "QUIZ_PUBLISHED",
    title: `New quiz: ${v.title}`,
    detail: `${v.subject} — open Classes to take it.`,
    dedupeKey: `quiz-published:${v.quizId}`,
  });

export const quizResultReleased = (studentProfileId: string, v: { title: string; score: string; submissionId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "QUIZ_RESULT",
    title: `Quiz result for "${v.title}"`,
    detail: v.score,
    dedupeKey: `quiz-result:${v.submissionId}`,
  });

export const scoreBelowThreshold = (studentProfileId: string, v: { title: string; percent: number; ref: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "SCORE_LOW",
    title: `${v.percent}% on "${v.title}"`,
    detail: "Below 50%. Ask your tutor to go through it with you.",
    tone: WARNING,
    dedupeKey: `score-low:${v.ref}`,
  });

export const schoolResultSubmitted = (tutorUserIds: string[], v: { studentName: string; resultId: string }) => allOf([
  notify(tutorUserIds, {
    kind: "SCHOOL_RESULT_SUBMITTED",
    title: `${v.studentName} submitted a school exam result`,
    detail: "Review it before it counts towards their record.",
    tone: WARNING,
    dedupeKey: `school-result:${v.resultId}`,
  }),
  notifyAdmins({
    kind: "SCHOOL_RESULT_SUBMITTED",
    title: `${v.studentName} submitted a school exam result`,
    detail: "Awaiting a tutor's review.",
    dedupeKey: `school-result-admin:${v.resultId}`,
  }),
]);

export const courseMaterialAdded = (courseOfferingId: string, v: { name: string; subject: string; materialId: string }) =>
  notifyClassStudents(courseOfferingId, {
    kind: "MATERIAL_ADDED",
    title: `New material in ${v.subject}`,
    detail: v.name,
    dedupeKey: `material:${v.materialId}`,
  });

export const classStartsSoon = (courseOfferingId: string, v: { subject: string; time: string; room: string | null; sessionId: string }) =>
  notifyClassStudentsAndGuardians(courseOfferingId, {
    kind: "CLASS_SOON",
    title: `${v.subject} starts at ${v.time}`,
    detail: v.room ? `Room ${v.room}.` : "Check your timetable for the room.",
    dedupeKey: `class-soon:${v.sessionId}`,
  });

export const classStartsSoonForTutor = (tutorUserId: string, v: { subject: string; time: string; sessionId: string }) =>
  notify(tutorUserId, {
    kind: "CLASS_SOON",
    title: `You teach ${v.subject} at ${v.time}`,
    detail: "Starting within the hour.",
    dedupeKey: `class-soon-tutor:${v.sessionId}`,
  });

export const replacementScheduled = (courseOfferingId: string, v: { subject: string; date: string; time: string; sessionId: string }) =>
  notifyClassStudentsAndGuardians(courseOfferingId, {
    kind: "REPLACEMENT_SCHEDULED",
    title: `Replacement ${v.subject} class on ${v.date}`,
    detail: `${v.time}. It is on your timetable now.`,
    dedupeKey: `replacement:${v.sessionId}`,
  });

export const holidayComingUp = (userIds: string[], v: { label: string; date: string; holidayId: string }) =>
  notify(userIds, {
    kind: "HOLIDAY_UPCOMING",
    title: `${v.label} on ${v.date}`,
    detail: "No classes that day.",
    dedupeKey: `holiday:${v.holidayId}`,
  });

export const roomDoubleBooked = (v: { room: string; date: string; detail: string; ref: string }) =>
  notifyAdmins({
    kind: "ROOM_DOUBLE_BOOKED",
    title: `${v.room} is double-booked on ${v.date}`,
    detail: v.detail,
    tone: ERROR,
    dedupeKey: `room-clash:${v.ref}`,
  });

export const classCapacityAlert = (v: { subject: string; message: string; offeringId: string; state: string }) =>
  notifyAdmins({
    kind: "CLASS_CAPACITY",
    title: `${v.subject} — ${v.message}`,
    detail: "Open Classes to adjust the roster or capacity.",
    tone: WARNING,
    dedupeKey: `capacity:${v.offeringId}:${v.state}`,
  });

export const classPostPublished = (courseOfferingId: string, v: { subject: string; postId: string }) =>
  notifyClassStudents(courseOfferingId, {
    kind: "CLASS_POST",
    title: `New post in ${v.subject}`,
    detail: "Open the class stream to read it.",
    dedupeKey: `class-post:${v.postId}`,
  });

export const classPostCommented = (tutorUserId: string, v: { commenterName: string; subject: string; commentId: string }) =>
  notify(tutorUserId, {
    kind: "CLASS_POST_COMMENT",
    title: `${v.commenterName} commented in ${v.subject}`,
    detail: "Open the class stream to reply.",
    dedupeKey: `post-comment:${v.commentId}`,
  });

export const leaveDecided = (userId: string, v: { approved: boolean; dates: string; note: string | null; requestId: string }) =>
  notify(userId, {
    kind: "LEAVE_DECIDED",
    title: `Your leave for ${v.dates} was ${v.approved ? "approved" : "rejected"}`,
    detail: v.note ?? (v.approved ? "Overlapping classes are marked excused." : "Ask the office if you need this reconsidered."),
    tone: v.approved ? NEUTRAL : ERROR,
    dedupeKey: `leave-decided:${v.requestId}`,
  });

export const leaveAutoRejected = (userId: string, v: { dates: string; requestId: string }) =>
  notify(userId, {
    kind: "LEAVE_AUTO_REJECTED",
    title: `Your leave for ${v.dates} was closed unreviewed`,
    detail: "The date passed before anyone decided. Raise a new one if you still need it.",
    tone: ERROR,
    dedupeKey: `leave-stale:${v.requestId}`,
  });

export const coverApplicationDecided = (tutorUserId: string, v: { approved: boolean; subject: string; date: string; bidId: string }) =>
  notify(tutorUserId, {
    kind: "COVER_DECIDED",
    title: `Your cover application was ${v.approved ? "accepted" : "declined"}`,
    detail: `${v.subject} on ${v.date}.`,
    tone: v.approved ? NEUTRAL : WARNING,
    dedupeKey: `cover-decided:${v.bidId}`,
  });

export const coverAssignedToTutor = (tutorUserId: string, v: { subject: string; date: string; time: string; coverId: string }) =>
  notify(tutorUserId, {
    kind: "COVER_ASSIGNED",
    title: `You are covering ${v.subject} on ${v.date}`,
    detail: `${v.time}. It is on your timetable now.`,
    tone: WARNING,
    dedupeKey: `cover-assigned:${v.coverId}`,
  });

export const rescheduleDecided = (studentUserId: string, v: { approved: boolean; subject: string; date: string; requestId: string }) =>
  notify(studentUserId, {
    kind: "RESCHEDULE_DECIDED",
    title: `Your reschedule request was ${v.approved ? "approved" : "rejected"}`,
    detail: v.approved
      ? `You are booked into ${v.subject} on ${v.date}.`
      : `${v.subject} on ${v.date} — ask for a different session.`,
    tone: v.approved ? NEUTRAL : ERROR,
    dedupeKey: `reschedule-decided:${v.requestId}`,
  });

export const classChangeDecided = (studentProfileId: string, v: { approved: boolean; subject: string; requestId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "CLASS_CHANGE_DECIDED",
    title: `Your class change was ${v.approved ? "approved" : "rejected"}`,
    detail: v.approved
      ? `You are now in the new ${v.subject} slot.`
      : `${v.subject} — the slot was not available.`,
    tone: v.approved ? NEUTRAL : ERROR,
    dedupeKey: `class-change-decided:${v.requestId}`,
  });

export const replacementAutoRejected = (tutorUserId: string, v: { subject: string; requestId: string }) =>
  notify(tutorUserId, {
    kind: "REPLACEMENT_AUTO_REJECTED",
    title: `Replacement for ${v.subject} was not approved`,
    detail: "Another request took that tutor or room first. Propose a different time.",
    tone: WARNING,
    dedupeKey: `replacement-auto:${v.requestId}`,
  });

export const teachingRequestDecided = (tutorUserId: string, v: { approved: boolean; subject: string; requestId: string }) =>
  notify(tutorUserId, {
    kind: "TEACHING_DECIDED",
    title: `Your request to teach ${v.subject} was ${v.approved ? "approved" : "rejected"}`,
    detail: v.approved ? "You can be assigned classes for it now." : "Ask the office why if you need to.",
    tone: v.approved ? NEUTRAL : WARNING,
    dedupeKey: `teaching-decided:${v.requestId}`,
  });

export const subjectAssigned = (tutorUserId: string, v: { subject: string; ref: string }) =>
  notify(tutorUserId, {
    kind: "SUBJECT_ASSIGNED",
    title: `You have been assigned ${v.subject}`,
    detail: "It now appears in your teaching subjects.",
    dedupeKey: `subject-assigned:${v.ref}`,
  });

export const requestWaitingTooLong = (v: { kindLabel: string; count: number; day: string }) =>
  notifyAdmins({
    kind: "REQUEST_AGEING",
    title: `${v.count} ${v.kindLabel}${v.count === 1 ? "" : "s"} waiting more than 3 days`,
    detail: "People are waiting on a decision.",
    tone: ERROR,
    dedupeKey: `ageing:${v.kindLabel}:${v.day}`,
  });

export const requestPinged = (v: { senderName: string; kindLabel: string; href: string; messageId: string }) =>
  notifyAdmins({
    kind: "REQUEST_PINGED",
    title: `${v.senderName} pinged you about a ${v.kindLabel}`,
    detail: "Open Messages to see what they asked.",
    tone: WARNING,
    href: v.href,
    dedupeKey: `ping:${v.messageId}`,
  });

export const childPickedUp = (studentProfileId: string, v: { studentName: string; route: string; logId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "PICKED_UP",
    title: `${v.studentName} has been picked up`,
    detail: `On the way with ${v.route}.`,
    dedupeKey: `pickup:${v.logId}`,
  });

export const childDroppedOff = (studentProfileId: string, v: { studentName: string; route: string; logId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "DROPPED_OFF",
    title: `${v.studentName} has been dropped off`,
    detail: `${v.route} — the run is complete for them.`,
    dedupeKey: `dropoff:${v.logId}`,
  });

export const vanApproaching = (studentProfileId: string, v: { route: string; reservationId: string; day: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "VAN_APPROACHING",
    title: "The van is about 10 minutes away",
    detail: `${v.route} — please be ready at the pickup point.`,
    tone: WARNING,
    dedupeKey: `van-near:${v.reservationId}:${v.day}`,
  });

export const pickupTimeChanged = (studentProfileId: string, v: { studentName: string; time: string; reservationId: string; changedAt: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "PICKUP_TIME_CHANGED",
    title: `${v.studentName}'s pickup time is now ${v.time}`,
    detail: "Updated by the center.",
    tone: WARNING,
    dedupeKey: `pickup-time:${v.reservationId}:${v.changedAt}`,
  });

export const reservationConfirmed = (studentProfileId: string, v: { studentName: string; route: string; reservationId: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "RESERVATION_CONFIRMED",
    title: `Transport booked for ${v.studentName}`,
    detail: `${v.route}.`,
    dedupeKey: `reservation:${v.reservationId}`,
  });

export const reservationMoved = (studentProfileId: string, v: { studentName: string; route: string; reservationId: string; movedAt: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "RESERVATION_MOVED",
    title: `${v.studentName} has moved to ${v.route}`,
    detail: "A different van and driver will collect them.",
    tone: WARNING,
    dedupeKey: `reservation-moved:${v.reservationId}:${v.movedAt}`,
  });

export const driverOnLeaveToday = (studentProfileId: string, v: { route: string; day: string }) =>
  notifyGuardiansOf(studentProfileId, {
    kind: "DRIVER_ON_LEAVE",
    title: "Your usual driver is on leave today",
    detail: `${v.route} — the center is arranging cover.`,
    tone: WARNING,
    dedupeKey: `driver-leave:${v.route}:${v.day}`,
  });

export const studentAddedToRoute = (driverUserId: string, v: { studentName: string; route: string; reservationId: string }) =>
  notify(driverUserId, {
    kind: "ROUTE_STUDENT_ADDED",
    title: `${v.studentName} added to ${v.route}`,
    detail: "They are on your run from the next pickup.",
    dedupeKey: `route-add:${v.reservationId}`,
  });

export const studentCancelledToday = (driverUserId: string, v: { studentName: string; reservationId: string; day: string }) =>
  notify(driverUserId, {
    kind: "ROUTE_STUDENT_CANCELLED",
    title: `${v.studentName} is not travelling today`,
    detail: "Cancelled by the family.",
    tone: WARNING,
    dedupeKey: `route-cancel:${v.reservationId}:${v.day}`,
  });

export const driverDailyRun = (driverUserId: string, v: { count: number; day: string }) =>
  notify(driverUserId, {
    kind: "DRIVER_RUN_TODAY",
    title: `${v.count} student${v.count === 1 ? "" : "s"} on today's run`,
    detail: "Open Students for the pickup order.",
    dedupeKey: `run:${driverUserId}:${v.day}`,
  });

export const routeChangeDecided = (driverUserId: string, v: { approved: boolean; route: string; requestId: string }) =>
  notify(driverUserId, {
    kind: "ROUTE_CHANGE_DECIDED",
    title: `Your route change was ${v.approved ? "approved" : "rejected"}`,
    detail: `${v.route}.`,
    tone: v.approved ? NEUTRAL : WARNING,
    dedupeKey: `route-change-decided:${v.requestId}`,
  });

export const routeHasNoDriver = (v: { route: string; routeId: string; day: string }) =>
  notifyAdmins({
    kind: "ROUTE_NO_DRIVER",
    title: `${v.route} has bookings but no driver`,
    detail: "Assign one before the next run.",
    tone: ERROR,
    dedupeKey: `route-no-driver:${v.routeId}:${v.day}`,
  });

export const licenceExpiringSoon = (driverUserId: string, v: { days: number; expiry: string; driverId: string }) => allOf([
  notify(driverUserId, {
    kind: "LICENCE_EXPIRING",
    title: `Your licence expires in ${v.days} days`,
    detail: `Expires ${v.expiry}. Give the office the renewal when you have it.`,
    tone: WARNING,
    dedupeKey: `licence:${v.driverId}:${v.expiry}`,
  }),
  notifyAdmins({
    kind: "LICENCE_EXPIRING",
    title: `A driver's licence expires in ${v.days} days`,
    detail: `Expires ${v.expiry}.`,
    tone: WARNING,
    dedupeKey: `licence-admin:${v.driverId}:${v.expiry}`,
  }),
]);

export const inviteAnswered = (userIds: string[], v: { studentName: string; subject: string; accepted: boolean; enrolmentId: string }) =>
  notify(userIds, {
    kind: "INVITE_ANSWERED",
    title: `${v.studentName} ${v.accepted ? "accepted" : "declined"} ${v.subject}`,
    detail: v.accepted ? "They are on the roster now." : "The seat is free again.",
    tone: v.accepted ? NEUTRAL : WARNING,
    dedupeKey: `invite-answered:${v.enrolmentId}`,
  });

export const enrolledInClass = (studentProfileId: string, v: { subject: string; when: string; enrolmentId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "ENROLLED",
    title: `Enrolled in ${v.subject}`,
    detail: `${v.when}. It is on the timetable now.`,
    dedupeKey: `enrolled:${v.enrolmentId}`,
  });

export const dropScheduled = (studentProfileId: string, v: { subject: string; date: string; enrolmentId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "DROP_SCHEDULED",
    title: `${v.subject} will stop on ${v.date}`,
    detail: "You can undo this any time before that date.",
    tone: WARNING,
    dedupeKey: `drop-scheduled:${v.enrolmentId}`,
  });

export const dropTomorrow = (studentProfileId: string, v: { subject: string; enrolmentId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "DROP_TOMORROW",
    title: `${v.subject} stops tomorrow`,
    detail: "Last chance to undo it from your Enrolment page.",
    tone: WARNING,
    dedupeKey: `drop-tomorrow:${v.enrolmentId}`,
  });

export const dropFinalised = (studentProfileId: string, v: { subject: string; enrolmentId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "DROP_FINAL",
    title: `${v.subject} has ended`,
    detail: "Re-enrol from the Enrolment page if you want it back.",
    dedupeKey: `drop-final:${v.enrolmentId}`,
  });

export const removedFromClass = (studentProfileId: string, v: { subject: string; enrolmentId: string }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "REMOVED_FROM_CLASS",
    title: `Removed from ${v.subject}`,
    detail: "The center made this change. Ask the office if this looks wrong.",
    tone: WARNING,
    dedupeKey: `removed:${v.enrolmentId}`,
  });

export const studentLeftClass = (tutorUserId: string, v: { studentName: string; subject: string; enrolmentId: string }) =>
  notify(tutorUserId, {
    kind: "STUDENT_LEFT_CLASS",
    title: `${v.studentName} has left ${v.subject}`,
    detail: "They are off the roster from now on.",
    tone: WARNING,
    dedupeKey: `student-left:${v.enrolmentId}`,
  });

export const academicYearEnded = (studentProfileId: string, v: { year: number }) =>
  notifyStudentAndGuardians(studentProfileId, {
    kind: "YEAR_ENDED",
    title: `${v.year} has ended — enrolments closed`,
    detail: "Re-enrol for the new year from the Enrolment page.",
    tone: WARNING,
    dedupeKey: `year-ended:${studentProfileId}:${v.year}`,
  });

export const reEnrolmentOpen = (parentUserIds: string[], v: { year: number }) =>
  notify(parentUserIds, {
    kind: "REENROLMENT_OPEN",
    title: `Re-enrolment for ${v.year} is open`,
    detail: "Pick your child's classes before the good slots fill up.",
    dedupeKey: `reenrol:${v.year}`,
  });

export const newDirectMessage = (userIds: string[], v: { senderName: string; preview: string; messageId: string; href: string }) =>
  notify(userIds, {
    kind: "NEW_MESSAGE",
    title: `Message from ${v.senderName}`,
    detail: v.preview,
    href: v.href,
    dedupeKey: `message:${v.messageId}`,
  });

export const messageFromOffice = (userIds: string[], v: { preview: string; messageId: string; href: string }) =>
  notify(userIds, {
    kind: "OFFICE_MESSAGE",
    title: "Message from the center office",
    detail: v.preview,
    href: v.href,
    dedupeKey: `office-message:${v.messageId}`,
  });

export const addedToGroup = (userIds: string[], v: { groupName: string; groupId: string }) =>
  notify(userIds, {
    kind: "ADDED_TO_GROUP",
    title: `You were added to ${v.groupName}`,
    detail: "Open Messages to see the conversation.",
    dedupeKey: `group-added:${v.groupId}`,
  });

export const urgentAnnouncement = (userIds: string[], v: { title: string; body: string; announcementId: string }) =>
  notify(userIds, {
    kind: "URGENT_ANNOUNCEMENT",
    title: v.title,
    detail: v.body,
    tone: ERROR,
    dedupeKey: `urgent:${v.announcementId}`,
  });

export const passwordChanged = (userId: string, v: { at: string }) =>
  notify(userId, {
    kind: "PASSWORD_CHANGED",
    title: "Your password was changed",
    detail: `${v.at}. If this was not you, tell the center immediately.`,
    tone: WARNING,
    dedupeKey: `password:${userId}:${v.at}`,
  });

export const twoFactorChanged = (userId: string, v: { enabled: boolean; at: string }) =>
  notify(userId, {
    kind: "TWO_FACTOR_CHANGED",
    title: `Two-factor authentication was turned ${v.enabled ? "on" : "off"}`,
    detail: `${v.at}. If this was not you, tell the center immediately.`,
    tone: v.enabled ? NEUTRAL : ERROR,
    dedupeKey: `2fa:${userId}:${v.at}`,
  });

export const twoFactorResetByAdmin = (userId: string, v: { at: string }) =>
  notify(userId, {
    kind: "TWO_FACTOR_RESET",
    title: "An admin reset your two-factor authentication",
    detail: `${v.at}. Set it up again from Settings.`,
    tone: ERROR,
    dedupeKey: `2fa-reset:${userId}:${v.at}`,
  });

export const newDeviceSignIn = (userId: string, v: { at: string; fingerprint: string; role?: Role }) =>
  notify(userId, {
    kind: "NEW_DEVICE",
    title: "New sign-in from a device you have not used before",
    detail: `${v.at}. If this was not you, change your password.`,
    tone: WARNING,
    href: settingsProfileHref(v.role),
    dedupeKey: `device:${userId}:${v.fingerprint}`,
  });

export const accountApproved = (userId: string) =>
  notify(userId, {
    kind: "ACCOUNT_APPROVED",
    title: "Your account is approved",
    detail: "You can sign in and use the system now.",
    dedupeKey: `account-approved:${userId}`,
  });

export const ownBankDetailsChanged = (userId: string, v: { at: string }) =>
  notify(userId, {
    kind: "OWN_BANK_CHANGED",
    title: "Your bank details were changed",
    detail: `${v.at}. The center has been told. If this was not you, say so now.`,
    tone: WARNING,
    dedupeKey: `own-bank:${userId}:${v.at}`,
  });

export const guardianLinked = (studentUserId: string, v: { guardianName: string; linkId: string }) =>
  notify(studentUserId, {
    kind: "GUARDIAN_LINKED",
    title: `${v.guardianName} was linked to your account`,
    detail: "They can see your fees, attendance and progress.",
    dedupeKey: `guardian-linked:${v.linkId}`,
  });

export const childLinked = (parentUserId: string, v: { studentName: string; linkId: string }) =>
  notify(parentUserId, {
    kind: "CHILD_LINKED",
    title: `${v.studentName} was linked to your account`,
    detail: "You can see their fees, attendance and progress now.",
    dedupeKey: `child-linked:${v.linkId}`,
  });

export const repeatedFailedSignIns = (v: { count: number; window: string }) =>
  notifyAdmins({
    kind: "FAILED_SIGNINS",
    title: "Sign-in attempts are being rate-limited",
    detail: `More than ${v.count} failed attempts in the last 15 minutes. Could be a forgotten password, could be someone guessing — check the sign-in attempt log.`,
    tone: ERROR,
    dedupeKey: `failed-signin:${v.window}`,
  });

export const claimDecided = (userId: string, v: { approved: boolean; amount: string; claimId: string }) =>
  notify(userId, {
    kind: "CLAIM_DECIDED",
    title: `Your ${v.amount} claim was ${v.approved ? "approved" : "rejected"}`,
    detail: v.approved ? "It will be included in your next payslip." : "Open Claims to see the reason.",
    tone: v.approved ? NEUTRAL : WARNING,
    dedupeKey: `claim-decided:${v.claimId}`,
  });

export const claimSubmitted = (v: { staffName: string; amount: string; claimId: string }) =>
  notifyAdmins({
    kind: "CLAIM_SUBMITTED",
    title: `${v.staffName} submitted a ${v.amount} claim`,
    detail: "Waiting on your decision.",
    tone: WARNING,
    dedupeKey: `claim-submitted:${v.claimId}`,
  });

export const forgotToClockOut = (userId: string, v: { day: string }) =>
  notify(userId, {
    kind: "NO_CLOCK_OUT",
    title: "You did not clock out",
    detail: `${v.day}. Tell the office so your hours are right.`,
    tone: WARNING,
    dedupeKey: `no-clockout:${userId}:${v.day}`,
  });

export const staffNotClockedIn = (v: { names: string[]; day: string }) =>
  notifyAdmins({
    kind: "STAFF_NOT_CLOCKED_IN",
    title: `${v.names.length} staff have not clocked in today`,
    detail: v.names.slice(0, 5).join(", "),
    tone: WARNING,
    dedupeKey: `not-clocked-in:${v.day}`,
  });

export const programmePublished = (userIds: string[], v: { name: string; programmeId: string }) =>
  notify(userIds, {
    kind: "PROGRAMME_PUBLISHED",
    title: `New programme: ${v.name}`,
    detail: "Open Programmes to enrol.",
    dedupeKey: `programme:${v.programmeId}`,
  });

export const cronFailed = (v: { job: string; message: string; at: string }) =>
  notifySystemAdmins({
    kind: "CRON_FAILED",
    title: `The ${v.job} job failed`,
    detail: v.message,
    tone: ERROR,
    dedupeKey: `cron-failed:${v.job}:${v.at}`,
  });

export const cronMissed = (v: { job: string; day: string }) =>
  notifySystemAdmins({
    kind: "CRON_MISSED",
    title: `The ${v.job} job has not run when it should have`,
    detail: "Check the scheduler is still pointed at this environment.",
    tone: ERROR,
    dedupeKey: `cron-missed:${v.job}:${v.day}`,
  });

export const errorsSpiked = (v: { count: number; hour: string }) =>
  notifySystemAdmins({
    kind: "ERRORS_SPIKED",
    title: `${v.count} errors logged in the last hour`,
    detail: "Open the Error Log to see what is failing.",
    tone: ERROR,
    dedupeKey: `errors:${v.hour}`,
  });

export const problemReported = (v: { reporterName: string; kind: string; reportId: string }) => allOf([
  notifyAdmins({
    kind: "PROBLEM_REPORTED",
    title: `${v.reporterName} reported a problem`,
    detail: v.kind,
    tone: WARNING,
    dedupeKey: `report:${v.reportId}`,
  }),
  notifySystemAdmins({
    kind: "PROBLEM_REPORTED",
    title: `${v.reporterName} reported a problem`,
    detail: v.kind,
    tone: WARNING,
    dedupeKey: `report-sys:${v.reportId}`,
  }),
]);

export const rolloverOverdue = (v: { year: number }) =>
  notifyAdmins({
    kind: "ROLLOVER_DUE",
    title: `The ${v.year} year-end rollover has not run`,
    detail: "Run it from Settings > Academic Year.",
    tone: ERROR,
    dedupeKey: `rollover-due:${v.year}`,
  });

export const maintenanceBannerStuck = (v: { day: string }) =>
  notifySystemAdmins({
    kind: "BANNER_STUCK",
    title: "The maintenance banner has been on for over 24 hours",
    detail: "Every signed-in user is still seeing it.",
    tone: WARNING,
    dedupeKey: `banner:${v.day}`,
  });

export const sqlWriteBlocked = (v: { actorName: string; preview: string; at: string }) =>
  notifySystemAdmins({
    kind: "SQL_WRITE_BLOCKED",
    title: `${v.actorName} tried to run a write query in SQL Terminal`,
    detail: `${v.preview} — the terminal is read-only and refused it.`,
    tone: ERROR,
    dedupeKey: `sql-write:${v.actorName}:${v.at}`,
  });

export const branchUnreachable = (v: { slug: string; job: string; at: string }) =>
  notifySystemAdmins({
    kind: "BRANCH_UNREACHABLE",
    title: `Branch ${v.slug} could not be reached`,
    detail: `The ${v.job} job failed for it. Its data may be stale.`,
    tone: ERROR,
    dedupeKey: `branch-down:${v.slug}:${v.at}`,
  });
