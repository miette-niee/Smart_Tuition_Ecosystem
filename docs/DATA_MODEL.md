# Data Model

93 tables, 805 columns, 27 enums, 24 composite unique constraints, 143 indexes.

Generated from `prisma/schema.prisma` by `scripts/generate-data-model.py`.
Do not edit by hand — rerun the script instead.

Column names are the Postgres ones (snake_case), so this is usable
directly from `psql` and pgAdmin. Each table lists its real columns, its
relations with their `ON DELETE` behaviour, and its table-level
constraints and indexes.

**Retention** marks what a purge job may touch — see the Retention Policy
at the end. `KEEP 7y` is financial/statutory and must never be
auto-deleted. `KEEP (library)` is centre-owned teaching material that
outlives any one student. `PURGE` is per-student activity that can age out.

## Tables

### `announcement`

*Prisma model:* `Announcement` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `announcement`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `title` | String |  |  |
| `body` | String |  |  |
| `expires_at` | DateTime | nullable |  |
| `is_pinned` | Boolean | default `false` |  |
| `posted_by_id` | String | `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |
| `tone_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `postedBy` | `User` | `postedById` | `Restrict` (Prisma default) |
| `tone` | `Tone` | `toneId` | `SetNull` (Prisma default) |
| `audiences` | `AnnouncementAudienceLink`[] | — (reverse side) | — |
| `reads` | `AnnouncementRead`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([isPinned, createdAt(sort: Desc)])`
- `@@index([postedById])`
- `@@index([toneId])`

### `announcement_audience_link`

*Prisma model:* `AnnouncementAudienceLink` · *Retention:* **KEEP**

> [NEW] Many-to-many between an announcement and its audiences. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `announcement_id` | String | `@db.Uuid` |  |
| `audience_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `announcement` | `Announcement` | `announcementId` | `Cascade` |
| `audience` | `Audience` | `audienceId` | `Restrict` |

**Table constraints and indexes**

- `@@unique([announcementId, audienceId])`
- `@@index([audienceId])`

### `announcement_read`

*Prisma model:* `AnnouncementRead` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `announcement_read`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `announcement_id` | String | `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `read_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `announcement` | `Announcement` | `announcementId` | `Cascade` |
| `user` | `User` | `userId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([announcementId, userId])`
- `@@index([userId])`

### `app_report`

*Prisma model:* `AppReport` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `app_report`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `role` | Role |  | enum `Role`. |
| `category` | String |  |  |
| `description` | String |  |  |
| `created_at` | DateTime | default `now()` |  |
| `status` | ReportStatus |  | enum `ReportStatus`. |
| `resolved_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |

**Table constraints and indexes**

- `@@index([status, createdAt])`
- `@@index([userId])`

### `approval_request`

*Prisma model:* `ApprovalRequest` · *Retention:* **KEEP**

> [NEW] The single approval lifecycle. Replaces the shared spine of 8 request tables. · Retention: KEEP (7y where financial)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `request_kind` | ApprovalKind |  | enum `ApprovalKind`. |
| `requester_id` | String | `@db.Uuid` |  |
| `requester_role` | Role |  | enum `Role`. |
| `on_behalf_of_user_id` | String | nullable, `@db.Uuid` |  |
| `status` | RequestStatus | default `PENDING` | enum `RequestStatus`. |
| `reason` | String |  |  |
| `submitted_at` | DateTime | default `now()` |  |
| `due_by` | DateTime | nullable |  |
| `escalated_at` | DateTime | nullable |  |
| `reviewed_by_id` | String | nullable, `@db.Uuid` |  |
| `reviewed_at` | DateTime | nullable |  |
| `review_note` | String | nullable |  |
| `auto_resolved` | Boolean | default `false` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `requester` | `User` | `requesterId` | `Restrict` |
| `onBehalfOfUser` | `User` | `onBehalfOfUserId` | `Restrict` |
| `reviewedBy` | `User` | `reviewedById` | `Restrict` |
| `testResults` | `TestResult`[] | — (reverse side) | — |
| `messageReferences` | `MessageReference`[] | — (reverse side) | — |
| `leaveRequestDetails` | `LeaveRequestDetail`[] | — (reverse side) | — |
| `expenseClaimDetails` | `ExpenseClaimDetail`[] | — (reverse side) | — |
| `classChangeDetails` | `ClassChangeDetail`[] | — (reverse side) | — |
| `sessionReplacementDetails` | `SessionReplacementDetail`[] | — (reverse side) | — |
| `replacementClassDetails` | `ReplacementClassDetail`[] | — (reverse side) | — |
| `routeChangeDetails` | `RouteChangeDetail`[] | — (reverse side) | — |
| `subjectTeachingDetails` | `SubjectTeachingDetail`[] | — (reverse side) | — |
| `mcCoverBidDetails` | `McCoverBidDetail`[] | — (reverse side) | — |
| `mCCoverLeaveRequests` | `MCCover`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([status, requestKind, submittedAt])`
- `@@index([requesterId, status])`
- `@@index([reviewedById, reviewedAt])`
- `@@index([onBehalfOfUserId])`

### `attachment`

*Prisma model:* `Attachment` · *Retention:* **KEEP**

> [NEW] Every file in the system, for every owner type. Replaces 6 attachment child tables and 8 inline *_url columns. · Retention: Follows its owner

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `owner_type` | AttachmentOwner |  | enum `AttachmentOwner`. |
| `owner_id` | String | `@db.Uuid` |  |
| `title` | String | nullable |  |
| `description` | String | nullable |  |
| `url` | String |  |  |
| `storage_key` | String | unique |  |
| `file_name` | String |  |  |
| `content_type` | String |  |  |
| `size_bytes` | BigInt |  |  |
| `checksum_sha256` | String | nullable |  |
| `sort_order` | Int | default `0` |  |
| `uploaded_by_id` | String | `@db.Uuid` |  |
| `uploaded_at` | DateTime | default `now()` |  |
| `deleted_at` | DateTime | nullable |  |
| `purged_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `uploadedBy` | `User` | `uploadedById` | `Restrict` |

**Table constraints and indexes**

- `@@index([ownerType, ownerId, sortOrder])`
- `@@index([uploadedAt])`
- `@@index([uploadedById])`

### `attendance`

*Prisma model:* `Attendance` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `attendance`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `class_session_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `status` | AttendanceStatus |  | enum `AttendanceStatus`. |
| `check_in_at` | DateTime | nullable |  |
| `minutes_late` | Int | nullable |  |
| `asked_question` | Boolean | default `false` |  |
| `answered_question` | Boolean | default `false` |  |
| `marked_by_id` | String | nullable, `@db.Uuid` |  |
| `marked_at` | DateTime | default `now()` |  |
| `note` | String | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `classSession` | `ClassSession` | `classSessionId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `markedBy` | `User` | `markedById` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@unique([classSessionId, studentId])`
- `@@index([studentId, markedAt])`
- `@@index([markedById])`

### `audience`

*Prisma model:* `Audience` · *Retention:* **KEEP**

> [NEW] Lookup, was the AnnounceAudience enum used in an array column. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `announcementLinks` | `AnnouncementAudienceLink`[] | — (reverse side) | — |

### `audit_log`

*Prisma model:* `AuditLog` · *Retention:* **KEEP**

> [NEW] Generic before/after trail for privileged mutations. Partitioned monthly. · Retention: KEEP 7y (financial entities)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `actor_id` | String | nullable, `@db.Uuid` |  |
| `action` | String |  |  |
| `entity_type` | String |  |  |
| `entity_id` | String | `@db.Uuid` |  |
| `before` | Json | nullable |  |
| `after` | Json | nullable |  |
| `ip_address` | String | nullable |  |
| `user_agent` | String | nullable |  |
| `request_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `actor` | `User` | `actorId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([entityType, entityId, createdAt(sort: Desc)])`
- `@@index([actorId, createdAt(sort: Desc)])`

### `claim_category`

*Prisma model:* `ClaimCategory` · *Retention:* **KEEP**

> [NEW] Lookup, was the ClaimCategory enum. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `requires_receipt` | Boolean | default `true` |  |
| `max_amount` | Decimal | nullable |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `claimCategoryLinks` | `ClaimCategoryLink`[] | — (reverse side) | — |

### `claim_category_link`

*Prisma model:* `ClaimCategoryLink` · *Retention:* **KEEP**

> [NEW] Many-to-many between a claim and its categories. Replaces the ClaimCategory[] array. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `approval_request_id` | String | `@db.Uuid` |  |
| `claim_category_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ExpenseClaimDetail` | `approvalRequestId` | `Cascade` |
| `claimCategory` | `ClaimCategory` | `claimCategoryId` | `Restrict` |

**Table constraints and indexes**

- `@@unique([approvalRequestId, claimCategoryId])`
- `@@index([claimCategoryId])`

### `class_change_detail`

*Prisma model:* `ClassChangeDetail` · *Retention:* **KEEP**

> [NEW] Class change specifics (was class_change_request). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `from_course_offering_id` | String | `@db.Uuid` |  |
| `to_course_offering_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Restrict` (Prisma default) |
| `fromCourseOffering` | `CourseOffering` | `fromCourseOfferingId` | `Restrict` (Prisma default) |
| `toCourseOffering` | `CourseOffering` | `toCourseOfferingId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([fromCourseOfferingId])`
- `@@index([studentId])`
- `@@index([toCourseOfferingId])`

### `class_post`

*Prisma model:* `ClassPost` · *Retention:* **KEEP**

> [RENAMED] Carried over from `class_announcement`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `course_offering_id` | String | `@db.Uuid` |  |
| `author_id` | String | `@db.Uuid` |  |
| `body` | String |  |  |
| `pinned` | Boolean | default `false` |  |
| `scheduled_at` | DateTime | nullable |  |
| `is_draft` | Boolean | default `false` |  |
| `archived_at` | DateTime | nullable |  |
| `auto_archive_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `edited_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `Cascade` |
| `author` | `User` | `authorId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([courseOfferingId, pinned, createdAt(sort: Desc)])`
- `@@index([authorId])`

### `class_session`

*Prisma model:* `ClassSession` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `class_session`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `course_offering_id` | String | `@db.Uuid` |  |
| `session_date` | DateTime |  |  |
| `start_time` | Int |  |  |
| `end_time` | Int |  |  |
| `status` | SessionStatus | default `SCHEDULED` | enum `SessionStatus`. |
| `cancellation_reason` | String | nullable |  |
| `tutor_checked_in_at` | DateTime | nullable |  |
| `attendance_code` | String | nullable |  |
| `attendance_code_generated_at` | DateTime | nullable |  |
| `replacement_for_session_id` | String | unique, nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `room_id` | String | nullable, `@db.Uuid` |  |
| `syllabus_topic_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `Cascade` |
| `replacementForSession` | `ClassSession` | `replacementForSessionId` | `SetNull` (Prisma default) |
| `room` | `Room` | `roomId` | `SetNull` (Prisma default) |
| `syllabusTopic` | `SyllabusTopic` | `syllabusTopicId` | `SetNull` (Prisma default) |
| `replacedBy` | `ClassSession` | — | — |
| `attendance` | `Attendance`[] | — (reverse side) | — |
| `messageReferences` | `MessageReference`[] | — (reverse side) | — |
| `sessionReplacementDetailOriginalSessions` | `SessionReplacementDetail`[] | — (reverse side) | — |
| `sessionReplacementDetailSubstituteSessions` | `SessionReplacementDetail`[] | — (reverse side) | — |
| `replacementClassDetailOriginalSessions` | `ReplacementClassDetail`[] | — (reverse side) | — |
| `mcCover` | `MCCover`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([courseOfferingId])`
- `@@index([roomId])`
- `@@index([syllabusTopicId])`

### `comment`

*Prisma model:* `Comment` · *Retention:* **KEEP**

> [NEW] One comment on anything. Replaces class_announcement_comment, homework_comment and quiz_submission_comment. · Retention: PURGE (2y)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `owner_type` | CommentOwner |  | enum `CommentOwner`. |
| `owner_id` | String | `@db.Uuid` |  |
| `author_id` | String | `@db.Uuid` |  |
| `student_context_id` | String | nullable, `@db.Uuid` |  |
| `parent_comment_id` | String | nullable, `@db.Uuid` |  |
| `body` | String |  |  |
| `created_at` | DateTime | default `now()` |  |
| `edited_at` | DateTime | nullable |  |
| `deleted_at` | DateTime | nullable |  |
| `deleted_by_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `author` | `User` | `authorId` | `Restrict` |
| `studentContext` | `StudentProfile` | `studentContextId` | `SetNull` (Prisma default) |
| `parentComment` | `Comment` | `parentCommentId` | `SetNull` (Prisma default) |
| `deletedBy` | `User` | `deletedById` | `SetNull` (Prisma default) |
| `commentParentComments` | `Comment`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([ownerType, ownerId, createdAt])`
- `@@index([authorId])`
- `@@index([parentCommentId])`
- `@@index([deletedById])`
- `@@index([studentContextId])`

### `conversation`

*Prisma model:* `Conversation` · *Retention:* **KEEP**

> [NEW] One conversation of any shape. Replaces message_thread and admin_thread. · Retention: PURGE (2y)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `kind` | ConversationKind |  | enum `ConversationKind`. |
| `subject` | String | nullable |  |
| `student_context_id` | String | nullable, `@db.Uuid` |  |
| `created_by_id` | String | `@db.Uuid` |  |
| `last_message_at` | DateTime | nullable |  |
| `closed_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `studentContext` | `StudentProfile` | `studentContextId` | `SetNull` (Prisma default) |
| `createdBy` | `User` | `createdById` | `Restrict` (Prisma default) |
| `conversationParticipants` | `ConversationParticipant`[] | — (reverse side) | — |
| `messages` | `Message`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([kind, lastMessageAt(sort: Desc)])`
- `@@index([studentContextId])`
- `@@index([createdById])`

### `conversation_participant`

*Prisma model:* `ConversationParticipant` · *Retention:* **KEEP**

> [NEW] Who is in a conversation, and their per-person state. Replaces the hardcoded participant columns and the three muted_by_* booleans. · Retention: PURGE (2y)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `conversation_id` | String | `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `participant_role` | ConversationRole | nullable | enum `ConversationRole`. |
| `joined_at` | DateTime | default `now()` |  |
| `left_at` | DateTime | nullable |  |
| `muted_at` | DateTime | nullable |  |
| `notify_level` | NotifyLevel | default `ALL` | enum `NotifyLevel`. |
| `last_read_message_id` | String | nullable, `@db.Uuid` |  |
| `last_read_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `conversation` | `Conversation` | `conversationId` | `Cascade` |
| `user` | `User` | `userId` | `Restrict` |
| `lastReadMessage` | `Message` | `lastReadMessageId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@unique([conversationId, userId])`
- `@@index([userId, conversationId])`
- `@@index([lastReadMessageId])`

### `course_offering`

*Prisma model:* `CourseOffering` · *Retention:* **KEEP (library)**

> [MODIFIED] Carried over from `course_offering`. · Retention: KEEP (library)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `subject_id` | String | `@db.Uuid` |  |
| `tutor_id` | String | `@db.Uuid` |  |
| `name` | String | nullable |  |
| `day_of_week` | Int |  |  |
| `start_time` | Int |  |  |
| `end_time` | Int |  |  |
| `capacity` | Int | default `15` |  |
| `allow_self_check_in` | Boolean | default `false` |  |
| `show_classmates_to_students` | Boolean | default `true` |  |
| `exam_submission_enabled` | Boolean | default `false` |  |
| `exam_submission_title` | String |  |  |
| `fee_per_term` | Decimal | default `0` |  |
| `starts_on` | DateTime | nullable |  |
| `ends_on` | DateTime | nullable |  |
| `created_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |
| `archived_at` | DateTime | nullable |  |
| `archived_visible_to_students` | Boolean | default `true` |  |
| `position` | Int | default `0` |  |
| `room_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `subject` | `Subject` | `subjectId` | `Restrict` (Prisma default) |
| `tutor` | `TutorProfile` | `tutorId` | `Restrict` (Prisma default) |
| `createdBy` | `User` | `createdById` | `SetNull` (Prisma default) |
| `room` | `Room` | `roomId` | `SetNull` (Prisma default) |
| `sessions` | `ClassSession`[] | — (reverse side) | — |
| `enrolments` | `Enrolment`[] | — (reverse side) | — |
| `homework` | `Homework`[] | — (reverse side) | — |
| `quizzes` | `Quiz`[] | — (reverse side) | — |
| `liveQuizzes` | `LiveQuiz`[] | — (reverse side) | — |
| `posts` | `ClassPost`[] | — (reverse side) | — |
| `classChangeDetailFromCourseOfferings` | `ClassChangeDetail`[] | — (reverse side) | — |
| `classChangeDetailToCourseOfferings` | `ClassChangeDetail`[] | — (reverse side) | — |
| `invoiceLines` | `InvoiceLine`[] | — (reverse side) | — |
| `invoiceScheduleLines` | `InvoiceScheduleLine`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([subjectId, tutorId])`
- `@@index([createdById])`
- `@@index([roomId])`
- `@@index([tutorId])`

### `driver_availability`

*Prisma model:* `DriverAvailability` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `driver_availability`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `driver_id` | String | `@db.Uuid` |  |
| `day_of_week` | Int |  |  |
| `start_time` | Int |  |  |
| `end_time` | Int |  |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `driver` | `DriverProfile` | `driverId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([driverId, dayOfWeek, startTime])`

### `driver_location_ping`

*Prisma model:* `DriverLocationPing` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `driver_location_ping`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `driver_id` | String | `@db.Uuid` |  |
| `lat` | Float |  |  |
| `lng` | Float |  |  |
| `accuracy_meters` | Float | nullable |  |
| `recorded_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `driver` | `DriverProfile` | `driverId` | `Cascade` |

**Table constraints and indexes**

- `@@index([driverId, timestamp(sort: Desc)])`

### `driver_profile`

*Prisma model:* `DriverProfile` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `driver_profile`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `license_number` | String | nullable |  |
| `license_expiry` | DateTime | nullable |  |
| `on_duty` | Boolean | default `false` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `routeChangeDetailDrivers` | `RouteChangeDetail`[] | — (reverse side) | — |
| `driverVehicleAssignmentDrivers` | `DriverVehicleAssignment`[] | — (reverse side) | — |
| `routes` | `TransportRoute`[] | — (reverse side) | — |
| `availability` | `DriverAvailability`[] | — (reverse side) | — |
| `locationPings` | `DriverLocationPing`[] | — (reverse side) | — |

### `driver_vehicle_assignment`

*Prisma model:* `DriverVehicleAssignment` · *Retention:* **KEEP**

> [NEW] Which driver drove which vehicle, and when. Preserves history. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `driver_id` | String | `@db.Uuid` |  |
| `vehicle_id` | String | `@db.Uuid` |  |
| `assigned_from` | DateTime |  |  |
| `assigned_to` | DateTime | nullable |  |
| `note` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `driver` | `DriverProfile` | `driverId` | `Restrict` (Prisma default) |
| `vehicle` | `Vehicle` | `vehicleId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([driverId, assignedFrom(sort: Desc)])`
- `@@index([vehicleId])`

### `emergency_contact`

*Prisma model:* `EmergencyContact` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `emergency_contact`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `name` | String |  |  |
| `phone` | String | nullable |  |
| `email` | String | nullable |  |
| `address_line_1` | String | nullable |  |
| `address_line_2` | String | nullable |  |
| `city` | String | nullable |  |
| `state` | String | nullable |  |
| `postcode` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `relationship_type_id` | String | nullable, `@db.Uuid` |  |
| `is_primary` | Boolean | default `false` |  |
| `sort_order` | Int | default `0` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `relationshipType` | `RelationshipType` | `relationshipTypeId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([relationshipTypeId])`

### `employment_profile`

*Prisma model:* `EmploymentProfile` · *Retention:* **KEEP**

> [NEW] Employment, banking and statutory data for any paid person. Replaces bank/salary columns duplicated on 3 profile tables. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `employment_type_id` | String | nullable, `@db.Uuid` |  |
| `job_title` | String | nullable |  |
| `department` | String | nullable |  |
| `joined_on` | DateTime | nullable |  |
| `ended_on` | DateTime | nullable |  |
| `monthly_salary` | Decimal | nullable |  |
| `hourly_rate` | Decimal | nullable |  |
| `bank_beneficiary_name` | String | nullable |  |
| `bank_name` | String | nullable |  |
| `bank_account_number` | String | nullable |  |
| `epf_number` | String | nullable |  |
| `socso_number` | String | nullable |  |
| `tin_number` | String | nullable |  |
| `eis_applicable` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `employmentType` | `EmploymentType` | `employmentTypeId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([employmentTypeId])`

### `employment_type`

*Prisma model:* `EmploymentType` · *Retention:* **KEEP**

> [NEW] Lookup, was the TutorEmploymentType enum - now available to every staff role. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `is_salaried` | Boolean | default `true` |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `employmentProfiles` | `EmploymentProfile`[] | — (reverse side) | — |

### `enrolment`

*Prisma model:* `Enrolment` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `enrolment`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `course_offering_id` | String | `@db.Uuid` |  |
| `status` | EnrolmentStatus | default `ACTIVE` | enum `EnrolmentStatus`. |
| `enrolled_at` | DateTime | default `now()` |  |
| `dropped_at` | DateTime | nullable |  |
| `drop_reason` | String | nullable |  |
| `pending_drop_at` | DateTime | nullable |  |
| `position` | Int | default `0` |  |
| `period_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `Cascade` |
| `period` | `Period` | `periodId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([courseOfferingId])`
- `@@index([periodId])`

### `error_log`

*Prisma model:* `ErrorLog` · *Retention:* **PURGE**

> [CARRIED] Kept from the old schema — the redesign has no replacement for it. Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `message` | String |  |  |
| `stack` | String | nullable |  |
| `path` | String | nullable |  |
| `source` | String |  | "action" (caught inside a Server Action) or "request" (escaped all the way to Next's own onRequestError hook). |
| `user_id` | String | nullable, `@db.Uuid` |  |
| `user_email` | String | nullable |  |
| `user_role` | Role | nullable | enum `Role`. |
| `created_at` | DateTime | default `now()` |  |

**Table constraints and indexes**

- `@@index([createdAt])`

### `expense_claim_detail`

*Prisma model:* `ExpenseClaimDetail` · *Retention:* **KEEP**

> [NEW] Expense claim specifics. 1:1 with approval_request (was claim). · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `amount` | Decimal |  |  |
| `currency` | String | default `"MYR"` |  |
| `applied_period_id` | String | nullable, `@db.Uuid` |  |
| `description` | String |  |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `appliedPeriod` | `Period` | `appliedPeriodId` | `SetNull` (Prisma default) |
| `claimCategoryLinkApprovalRequests` | `ClaimCategoryLink`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([appliedPeriodId])`

### `gender`

*Prisma model:* `Gender` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `users` | `User`[] | — (reverse side) | — |

### `grade_level`

*Prisma model:* `GradeLevel` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `students` | `StudentProfile`[] | — (reverse side) | — |
| `subjects` | `Subject`[] | — (reverse side) | — |

### `holiday`

*Prisma model:* `Holiday` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `holiday`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `date` | DateTime | unique |  |
| `label` | String |  |  |
| `created_at` | DateTime | default `now()` |  |
| `holiday_type_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `holidayType` | `HolidayType` | `holidayTypeId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([holidayTypeId])`

### `holiday_type`

*Prisma model:* `HolidayType` · *Retention:* **KEEP**

> [NEW] Lookup, was the HolidayType enum. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `holidays` | `Holiday`[] | — (reverse side) | — |

### `homework`

*Prisma model:* `Homework` · *Retention:* **KEEP (library)**

> [MODIFIED] Carried over from `homework`. · Retention: KEEP (library)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `course_offering_id` | String | `@db.Uuid` |  |
| `title` | String |  |  |
| `description` | String | nullable |  |
| `due_date` | DateTime |  |  |
| `allow_resubmit` | Boolean | default `true` |  |
| `post_at` | DateTime | nullable |  |
| `closes_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `syllabus_topic_id` | String | nullable, `@db.Uuid` |  |
| `max_score` | Int | nullable, default `100` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `Cascade` |
| `syllabusTopic` | `SyllabusTopic` | `syllabusTopicId` | `SetNull` (Prisma default) |
| `submissions` | `HomeworkSubmission`[] | — (reverse side) | — |
| `unsubmitLogs` | `HomeworkUnsubmitLog`[] | — (reverse side) | — |
| `messageReferences` | `MessageReference`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([courseOfferingId, dueDate])`
- `@@index([syllabusTopicId])`

### `homework_submission`

*Prisma model:* `HomeworkSubmission` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `homework_submission`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `homework_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `status` | SubmissionStatus | default `DRAFT` | enum `SubmissionStatus`. |
| `submitted_at` | DateTime | nullable |  |
| `note` | String | nullable |  |
| `score` | Int | nullable |  |
| `feedback` | String | nullable |  |
| `graded_at` | DateTime | nullable |  |
| `updated_at` | DateTime | default `now()`, auto-updated |  |
| `max_score_snapshot` | Int |  |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `homework` | `Homework` | `homeworkId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([homeworkId, studentId])`
- `@@index([studentId])`

### `homework_unsubmit_log`

*Prisma model:* `HomeworkUnsubmitLog` · *Retention:* **PURGE**

> [KEPT] Unchanged from the current schema. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `homework_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `unsubmitted_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `homework` | `Homework` | `homeworkId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |

**Table constraints and indexes**

- `@@index([homeworkId, studentId])`
- `@@index([studentId])`

### `invoice`

*Prisma model:* `Invoice` · *Retention:* **KEEP 7y**

> [MODIFIED] Carried over from `invoice`. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `invoice_number` | String | unique |  |
| `student_id` | String | `@db.Uuid` |  |
| `issued_on` | DateTime | default `now()` |  |
| `due_date` | DateTime |  |  |
| `subtotal` | Decimal |  |  |
| `discount_amount` | Decimal | default `0` |  |
| `tax_rate` | Decimal | default `0` |  |
| `tax_amount` | Decimal | default `0` |  |
| `total` | Decimal |  |  |
| `currency` | String |  |  |
| `status` | InvoiceStatus | default `UNPAID` | enum `InvoiceStatus`. |
| `paid_at` | DateTime | nullable |  |
| `auto_billed` | Boolean | default `false` |  |
| `last_reminded_at` | DateTime | nullable |  |
| `reminder_count` | Int | default `0` |  |
| `note` | String | nullable |  |
| `created_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |
| `charges_snapshot` | Json | nullable |  |
| `period_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `createdBy` | `User` | `createdById` | `SetNull` (Prisma default) |
| `period` | `Period` | `periodId` | `Restrict` |
| `messageReferences` | `MessageReference`[] | — (reverse side) | — |
| `lines` | `InvoiceLine`[] | — (reverse side) | — |
| `reminderLogs` | `InvoiceReminderLog`[] | — (reverse side) | — |
| `payments` | `Payment`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([studentId, periodId])`
- `@@index([createdById])`
- `@@index([periodId])`

### `invoice_line`

*Prisma model:* `InvoiceLine` · *Retention:* **KEEP 7y**

> [KEPT] Unchanged from the current schema. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `invoice_id` | String | `@db.Uuid` |  |
| `description` | String |  |  |
| `course_offering_id` | String | nullable, `@db.Uuid` |  |
| `quantity` | Int | default `1` |  |
| `unit_amount` | Decimal |  |  |
| `line_total` | Decimal |  |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `invoice` | `Invoice` | `invoiceId` | `Cascade` |
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([invoiceId])`
- `@@index([courseOfferingId])`

### `invoice_reminder_log`

*Prisma model:* `InvoiceReminderLog` · *Retention:* **KEEP 7y**

> [KEPT] Unchanged from the current schema. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `invoice_id` | String | `@db.Uuid` |  |
| `reminded_at` | DateTime | default `now()` |  |
| `logged_by_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `invoice` | `Invoice` | `invoiceId` | `Cascade` |
| `loggedBy` | `User` | `loggedById` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([invoiceId, remindedAt])`
- `@@index([loggedById])`

### `invoice_schedule`

*Prisma model:* `InvoiceSchedule` · *Retention:* **KEEP 7y**

> [MODIFIED] Carried over from `invoice_schedule`. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `student_id` | String | unique, `@db.Uuid` |  |
| `months_remaining` | Int |  |  |
| `active` | Boolean | default `true` |  |
| `created_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `last_billed_period_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `createdBy` | `User` | `createdById` | `SetNull` (Prisma default) |
| `lastBilledPeriod` | `Period` | `lastBilledPeriodId` | `SetNull` (Prisma default) |
| `invoiceScheduleLines` | `InvoiceScheduleLine`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([createdById])`
- `@@index([lastBilledPeriodId])`

### `invoice_schedule_line`

*Prisma model:* `InvoiceScheduleLine` · *Retention:* **KEEP**

> [NEW] One recurring charge on a billing schedule. Replaces invoice_schedule.charges Json. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `invoice_schedule_id` | String | `@db.Uuid` |  |
| `description` | String |  |  |
| `course_offering_id` | String | nullable, `@db.Uuid` |  |
| `quantity` | Int | default `1` |  |
| `unit_amount` | Decimal |  |  |
| `sort_order` | Int | default `0` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `invoiceSchedule` | `InvoiceSchedule` | `invoiceScheduleId` | `Cascade` |
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([invoiceScheduleId])`
- `@@index([courseOfferingId])`

### `leave_balance`

*Prisma model:* `LeaveBalance` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `leave_balance`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `leave_type_id` | String | `@db.Uuid` |  |
| `year` | Int |  |  |
| `entitled` | Decimal |  |  |
| `used` | Decimal | default `0` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `leaveType` | `LeaveType` | `leaveTypeId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@unique([userId, leaveTypeId, year])`
- `@@index([leaveTypeId])`

### `leave_request_detail`

*Prisma model:* `LeaveRequestDetail` · *Retention:* **KEEP**

> [NEW] Leave/MC specifics. 1:1 with approval_request (was mc_application). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `category_id` | String | nullable, `@db.Uuid` |  |
| `leave_type_id` | String | nullable, `@db.Uuid` |  |
| `date_from` | DateTime |  |  |
| `date_to` | DateTime |  |  |
| `day_part` | DayPart | default `FULL` | enum `DayPart`. |
| `days_deducted` | Decimal | nullable |  |
| `on_behalf_of_student_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `category` | `MCCategory` | `categoryId` | `SetNull` (Prisma default) |
| `leaveType` | `LeaveType` | `leaveTypeId` | `SetNull` (Prisma default) |
| `onBehalfOfStudent` | `StudentProfile` | `onBehalfOfStudentId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([dateFrom, dateTo])`
- `@@index([categoryId])`
- `@@index([leaveTypeId])`
- `@@index([onBehalfOfStudentId])`

### `leave_type`

*Prisma model:* `LeaveType` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `default_days` | Decimal | default `0` |  |
| `is_paid` | Boolean | default `true` |  |
| `allows_backdating` | Boolean | default `false` |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `leaveRequestDetails` | `LeaveRequestDetail`[] | — (reverse side) | — |
| `balances` | `LeaveBalance`[] | — (reverse side) | — |

### `live_quiz`

*Prisma model:* `LiveQuiz` · *Retention:* **KEEP (library)**

> [KEPT] Unchanged from the current schema. · Retention: KEEP (library)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `course_offering_id` | String | `@db.Uuid` |  |
| `title` | String |  |  |
| `instructions` | String | nullable |  |
| `questions` | Json |  |  |
| `default_time_limit_seconds` | Int | default `20` |  |
| `default_points` | Int | default `1000` |  |
| `total_marks` | Int | nullable |  |
| `quiz_time_limit_minutes` | Int | nullable |  |
| `auto_advance` | Boolean | default `true` |  |
| `randomize_questions` | Boolean | default `false` |  |
| `randomize_options` | Boolean | default `false` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `Cascade` |
| `sessions` | `LiveQuizSession`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([courseOfferingId])`

### `live_quiz_answer`

*Prisma model:* `LiveQuizAnswer` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `live_quiz_answer`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `session_id` | String | `@db.Uuid` |  |
| `participant_id` | String | `@db.Uuid` |  |
| `question_index` | Int |  |  |
| `selected_index` | Int | nullable |  |
| `selected_indexes` | Int[] | default `[]` |  |
| `correct` | Boolean |  |  |
| `points_awarded` | Int |  |  |
| `answered_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `session` | `LiveQuizSession` | `sessionId` | `Cascade` |
| `participant` | `LiveQuizParticipant` | `participantId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([participantId, questionIndex])`
- `@@index([sessionId])`

### `live_quiz_participant`

*Prisma model:* `LiveQuizParticipant` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `live_quiz_participant`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `session_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `total_score` | Int | default `0` |  |
| `joined_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `session` | `LiveQuizSession` | `sessionId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `answers` | `LiveQuizAnswer`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@unique([sessionId, studentId])`
- `@@index([studentId])`

### `live_quiz_session`

*Prisma model:* `LiveQuizSession` · *Retention:* **PURGE**

> [KEPT] Unchanged from the current schema. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `live_quiz_id` | String | `@db.Uuid` |  |
| `hosted_by_id` | String | `@db.Uuid` |  |
| `status` | LiveQuizSessionStatus | default `LOBBY` | enum `LiveQuizSessionStatus`. |
| `current_question_index` | Int | default `0` |  |
| `question_started_at` | DateTime | nullable |  |
| `phase_started_at` | DateTime | nullable |  |
| `started_at` | DateTime | nullable |  |
| `ended_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `liveQuiz` | `LiveQuiz` | `liveQuizId` | `Cascade` |
| `hostedBy` | `User` | `hostedById` | `Restrict` (Prisma default) |
| `participants` | `LiveQuizParticipant`[] | — (reverse side) | — |
| `answers` | `LiveQuizAnswer`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([liveQuizId, status])`
- `@@index([hostedById])`

### `login_attempt`

*Prisma model:* `LoginAttempt` · *Retention:* **PURGE**

> [CARRIED] Kept from the old schema — the redesign has no replacement for it. Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `identifier` | String |  |  |
| `attempted_at` | DateTime | default `now()` |  |

**Table constraints and indexes**

- `@@index([identifier, attemptedAt])`

### `mc_category`

*Prisma model:* `MCCategory` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `leaveRequestDetailCategorys` | `LeaveRequestDetail`[] | — (reverse side) | — |

### `mc_cover`

*Prisma model:* `MCCover` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `mc_cover`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `class_session_id` | String | `@db.Uuid` |  |
| `cover_tutor_id` | String | nullable, `@db.Uuid` |  |
| `assigned_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `leave_request_id` | String | `@db.Uuid` |  |
| `assigned_by_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `classSession` | `ClassSession` | `classSessionId` | `Cascade` |
| `coverTutor` | `TutorProfile` | `coverTutorId` | `SetNull` (Prisma default) |
| `leaveRequest` | `ApprovalRequest` | `leaveRequestId` | `Restrict` (Prisma default) |
| `assignedBy` | `User` | `assignedById` | `Restrict` |
| `mcCoverBidDetailCovers` | `McCoverBidDetail`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@unique([leaveRequestId, classSessionId])`
- `@@index([assignedById])`
- `@@index([classSessionId])`
- `@@index([coverTutorId])`

### `mc_cover_bid_detail`

*Prisma model:* `McCoverBidDetail` · *Retention:* **KEEP**

> [NEW] Tutor bidding to cover a session (was mc_cover_request). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `cover_id` | String | `@db.Uuid` |  |
| `tutor_id` | String | `@db.Uuid` |  |
| `note` | String | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `cover` | `MCCover` | `coverId` | `Restrict` (Prisma default) |
| `tutor` | `TutorProfile` | `tutorId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@unique([coverId, tutorId])`
- `@@index([tutorId])`

### `message`

*Prisma model:* `Message` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `message`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `sender_id` | String | `@db.Uuid` |  |
| `body` | String |  |  |
| `edited_at` | DateTime | nullable |  |
| `deleted_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `conversation_id` | String | `@db.Uuid` |  |
| `reply_to_message_id` | String | nullable, `@db.Uuid` |  |
| `deleted_by_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `sender` | `User` | `senderId` | `Restrict` (Prisma default) |
| `conversation` | `Conversation` | `conversationId` | `Cascade` |
| `replyToMessage` | `Message` | `replyToMessageId` | `SetNull` (Prisma default) |
| `deletedBy` | `User` | `deletedById` | `SetNull` (Prisma default) |
| `conversationParticipantLastReadMessages` | `ConversationParticipant`[] | — (reverse side) | — |
| `messageReplyToMessages` | `Message`[] | — (reverse side) | — |
| `messageReferences` | `MessageReference`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([conversationId, createdAt(sort: Desc)])`
- `@@index([deletedById])`
- `@@index([replyToMessageId])`
- `@@index([senderId])`

### `message_reference`

*Prisma model:* `MessageReference` · *Retention:* **KEEP**

> [NEW] A message pointing at a business object. Replaces message_ping and admin_message_ping. · Retention: PURGE (2y)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `message_id` | String | `@db.Uuid` |  |
| `ref_kind` | MessageRefKind |  | enum `MessageRefKind`. |
| `approval_request_id` | String | nullable, `@db.Uuid` |  |
| `invoice_id` | String | nullable, `@db.Uuid` |  |
| `class_session_id` | String | nullable, `@db.Uuid` |  |
| `homework_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `message` | `Message` | `messageId` | `Cascade` |
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `SetNull` (Prisma default) |
| `invoice` | `Invoice` | `invoiceId` | `SetNull` (Prisma default) |
| `classSession` | `ClassSession` | `classSessionId` | `SetNull` (Prisma default) |
| `homework` | `Homework` | `homeworkId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([messageId])`
- `@@index([approvalRequestId])`
- `@@index([classSessionId])`
- `@@index([homeworkId])`
- `@@index([invoiceId])`

### `page`

*Prisma model:* `Page` · *Retention:* **KEEP**

> [NEW] A CMS page. Merges page_content with the parent half of content_block. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `key` | String | unique |  |
| `title` | String | nullable |  |
| `subtitle` | String | nullable |  |
| `is_published` | Boolean | default `true` |  |
| `updated_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `updatedBy` | `User` | `updatedById` | `SetNull` (Prisma default) |
| `pageBlocks` | `PageBlock`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([updatedById])`

### `page_block`

*Prisma model:* `PageBlock` · *Retention:* **KEEP**

> [NEW] An ordered content block on a page (was content_block). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `page_id` | String | `@db.Uuid` |  |
| `heading` | String | nullable |  |
| `body` | String | nullable |  |
| `tone_id` | String | nullable, `@db.Uuid` |  |
| `sort_order` | Int | default `0` |  |
| `is_published` | Boolean | default `true` |  |
| `created_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `page` | `Page` | `pageId` | `Cascade` |
| `tone` | `Tone` | `toneId` | `SetNull` (Prisma default) |
| `createdBy` | `User` | `createdById` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([pageId, sortOrder])`
- `@@index([createdById])`
- `@@index([toneId])`

### `parent_profile`

*Prisma model:* `ParentProfile` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `occupation` | String | nullable |  |
| `employer` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `children` | `ParentStudentLink`[] | — (reverse side) | — |

### `parent_student_link`

*Prisma model:* `ParentStudentLink` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `parent_student_link`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `parent_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `relationship_type_id` | String | `@db.Uuid` |  |
| `is_emergency_contact` | Boolean | default `false` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `parent` | `ParentProfile` | `parentId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `relationshipType` | `RelationshipType` | `relationshipTypeId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@unique([parentId, studentId])`
- `@@index([relationshipTypeId])`
- `@@index([studentId])`

### `payment`

*Prisma model:* `Payment` · *Retention:* **KEEP 7y**

> [KEPT] Unchanged from the current schema. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `invoice_id` | String | `@db.Uuid` |  |
| `amount` | Decimal |  |  |
| `payment_method_id` | String | `@db.Uuid` |  |
| `reference` | String | nullable |  |
| `received_on` | DateTime | default `now()` |  |
| `note` | String | nullable |  |
| `recorded_by_id` | String | `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `invoice` | `Invoice` | `invoiceId` | `Cascade` |
| `paymentMethod` | `PaymentMethod` | `paymentMethodId` | `Restrict` (Prisma default) |
| `recordedBy` | `User` | `recordedById` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([invoiceId])`
- `@@index([receivedOn])`
- `@@index([paymentMethodId])`
- `@@index([recordedById])`

### `payment_method`

*Prisma model:* `PaymentMethod` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `payments` | `Payment`[] | — (reverse side) | — |

### `payroll_component`

*Prisma model:* `PayrollComponent` · *Retention:* **KEEP**

> [NEW] The configurable list of payslip components. Replaces 13 hardcoded payslip columns. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `kind` | PayrollComponentKind |  | enum `PayrollComponentKind`. |
| `is_employer_contribution` | Boolean | default `false` |  |
| `is_taxable` | Boolean | default `true` |  |
| `affects_epf` | Boolean | default `true` |  |
| `effective_from` | DateTime | nullable |  |
| `effective_to` | DateTime | nullable |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `payslipLineComponents` | `PayslipLine`[] | — (reverse side) | — |

### `payslip`

*Prisma model:* `Payslip` · *Retention:* **KEEP 7y**

> [MODIFIED] Carried over from `payslip`. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `role` | Role |  | enum `Role`. |
| `net_pay` | Decimal |  |  |
| `status` | PayslipStatus | default `UNPAID` | enum `PayslipStatus`. |
| `paid_at` | DateTime | nullable |  |
| `reference` | String | unique, nullable |  |
| `generated_at` | DateTime | nullable |  |
| `generated_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `period_id` | String | `@db.Uuid` |  |
| `gross_pay` | Decimal |  |  |
| `employer_cost` | Decimal |  |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `generatedBy` | `User` | `generatedById` | `SetNull` (Prisma default) |
| `period` | `Period` | `periodId` | `Restrict` |
| `payslipLines` | `PayslipLine`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@unique([userId, periodId])`
- `@@index([generatedById])`
- `@@index([periodId])`

### `payslip_line`

*Prisma model:* `PayslipLine` · *Retention:* **KEEP**

> [NEW] One component of one payslip. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `payslip_id` | String | `@db.Uuid` |  |
| `component_id` | String | `@db.Uuid` |  |
| `amount` | Decimal |  |  |
| `note` | String | nullable |  |
| `sort_order` | Int | default `0` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `payslip` | `Payslip` | `payslipId` | `Cascade` |
| `component` | `PayrollComponent` | `componentId` | `Restrict` |

**Table constraints and indexes**

- `@@unique([payslipId, componentId])`
- `@@index([componentId])`

### `period`

*Prisma model:* `Period` · *Retention:* **KEEP**

> [NEW] The time dimension every financial and academic fact is measured against. Replaces 4 free-text period strings. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `kind` | PeriodKind |  | enum `PeriodKind`. |
| `label` | String |  |  |
| `parent_period_id` | String | nullable, `@db.Uuid` |  |
| `starts_on` | DateTime |  |  |
| `ends_on` | DateTime |  |  |
| `is_closed` | Boolean | default `false` |  |
| `closed_at` | DateTime | nullable |  |
| `closed_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `parentPeriod` | `Period` | `parentPeriodId` | `SetNull` (Prisma default) |
| `closedBy` | `User` | `closedById` | `SetNull` (Prisma default) |
| `periodParentPeriods` | `Period`[] | — (reverse side) | — |
| `enrolments` | `Enrolment`[] | — (reverse side) | — |
| `staffAttendances` | `StaffAttendance`[] | — (reverse side) | — |
| `expenseClaimDetailAppliedPeriods` | `ExpenseClaimDetail`[] | — (reverse side) | — |
| `invoices` | `Invoice`[] | — (reverse side) | — |
| `invoiceScheduleLastBilledPeriods` | `InvoiceSchedule`[] | — (reverse side) | — |
| `payslips` | `Payslip`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@unique([kind, startsOn])`
- `@@index([closedById])`
- `@@index([parentPeriodId])`

### `person_medical_profile`

*Prisma model:* `PersonMedicalProfile` · *Retention:* **KEEP**

> [NEW] Medical and insurance information for any user. Replaces the same 4 columns duplicated on 4 profile tables. · Retention: KEEP (sensitive)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `medical_notes` | String | nullable |  |
| `allergies` | String | nullable |  |
| `blood_type` | String | nullable |  |
| `insurance_company_name` | String | nullable |  |
| `insurance_policy_number` | String | nullable |  |
| `hospital_phone` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |

### `pickup_drop_log`

*Prisma model:* `PickupDropLog` · *Retention:* **PURGE**

> [KEPT] Unchanged from the current schema. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `reservation_id` | String | `@db.Uuid` |  |
| `type` | PickupDropType |  | enum `PickupDropType`. |
| `occurred_at` | DateTime | default `now()` |  |
| `note` | String | nullable |  |
| `marked_by_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `reservation` | `TransportReservation` | `reservationId` | `Cascade` |
| `markedBy` | `User` | `markedById` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([reservationId, timestamp])`
- `@@index([markedById])`

### `pin`

*Prisma model:* `Pin` · *Retention:* **KEEP**

> [NEW] A per-user pin on anything. Replaces class_announcement_pin and message_pin. · Retention: PURGE (2y)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `owner_type` | PinOwner |  | enum `PinOwner`. |
| `owner_id` | String | `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `pinned_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([ownerType, ownerId, userId])`
- `@@index([userId, pinnedAt(sort: Desc)])`

### `quiz`

*Prisma model:* `Quiz` · *Retention:* **KEEP (library)**

> [KEPT] Unchanged from the current schema. · Retention: KEEP (library)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `course_offering_id` | String | `@db.Uuid` |  |
| `title` | String |  |  |
| `instructions` | String | nullable |  |
| `questions` | Json |  |  |
| `due_date` | DateTime | nullable |  |
| `duration_minutes` | Int | nullable |  |
| `post_at` | DateTime | nullable |  |
| `closes_at` | DateTime | nullable |  |
| `show_results_to_student` | Boolean | default `true` |  |
| `show_ranking_to_student` | Boolean | default `false` |  |
| `allow_retake` | Boolean | default `false` |  |
| `randomize_questions` | Boolean | default `false` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `courseOffering` | `CourseOffering` | `courseOfferingId` | `Cascade` |
| `submissions` | `QuizSubmission`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([courseOfferingId])`

### `quiz_submission`

*Prisma model:* `QuizSubmission` · *Retention:* **PURGE**

> [MODIFIED] Carried over from `quiz_submission`. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `quiz_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `answers` | Json |  |  |
| `question_timings` | Json | nullable |  |
| `score` | Int | nullable |  |
| `max_score` | Int |  |  |
| `feedback` | String | nullable |  |
| `submitted_at` | DateTime | default `now()` |  |
| `graded_at` | DateTime | nullable |  |
| `max_score_snapshot` | Int |  |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `quiz` | `Quiz` | `quizId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |

**Table constraints and indexes**

- `@@index([quizId])`
- `@@index([studentId])`

### `reaction`

*Prisma model:* `Reaction` · *Retention:* **KEEP**

> [NEW] One emoji reaction on anything. Replaces class_announcement_reaction and class_announcement_comment_reaction. · Retention: PURGE (2y)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `owner_type` | ReactionOwner |  | enum `ReactionOwner`. |
| `owner_id` | String | `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `emoji` | String |  |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([ownerType, ownerId, userId, emoji])`
- `@@index([ownerType, ownerId])`
- `@@index([userId])`

### `relationship_type`

*Prisma model:* `RelationshipType` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `emergencyContacts` | `EmergencyContact`[] | — (reverse side) | — |
| `guardianLinks` | `ParentStudentLink`[] | — (reverse side) | — |

### `replacement_class_detail`

*Prisma model:* `ReplacementClassDetail` · *Retention:* **KEEP**

> [NEW] Tutor proposing a replacement session (was replacement_class_request). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `original_session_id` | String | `@db.Uuid` |  |
| `proposed_date` | DateTime |  |  |
| `proposed_start_time` | Int |  |  |
| `proposed_end_time` | Int |  |  |
| `proposed_room_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `originalSession` | `ClassSession` | `originalSessionId` | `Restrict` (Prisma default) |
| `proposedRoom` | `Room` | `proposedRoomId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([originalSessionId])`
- `@@index([proposedRoomId])`

### `room`

*Prisma model:* `Room` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `room`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `name` | String | unique |  |
| `capacity` | Int |  |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `code` | String | unique, nullable |  |
| `building` | String | nullable |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `courseOfferings` | `CourseOffering`[] | — (reverse side) | — |
| `classSessions` | `ClassSession`[] | — (reverse side) | — |
| `replacementClassDetailProposedRooms` | `ReplacementClassDetail`[] | — (reverse side) | — |

### `route_change_detail`

*Prisma model:* `RouteChangeDetail` · *Retention:* **KEEP**

> [NEW] Driver requesting a route change (was route_change_request). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `driver_id` | String | `@db.Uuid` |  |
| `current_route_id` | String | nullable, `@db.Uuid` |  |
| `requested_route_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `driver` | `DriverProfile` | `driverId` | `Restrict` (Prisma default) |
| `currentRoute` | `TransportRoute` | `currentRouteId` | `SetNull` (Prisma default) |
| `requestedRoute` | `TransportRoute` | `requestedRouteId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([currentRouteId])`
- `@@index([driverId])`
- `@@index([requestedRouteId])`

### `session_replacement_detail`

*Prisma model:* `SessionReplacementDetail` · *Retention:* **KEEP**

> [NEW] Student swapping one session for another (was session_replacement_request). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `original_session_id` | String | `@db.Uuid` |  |
| `substitute_session_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Restrict` (Prisma default) |
| `originalSession` | `ClassSession` | `originalSessionId` | `Restrict` (Prisma default) |
| `substituteSession` | `ClassSession` | `substituteSessionId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([originalSessionId])`
- `@@index([studentId])`
- `@@index([substituteSessionId])`

### `sql_terminal_query`

*Prisma model:* `SqlTerminalQuery` · *Retention:* **PURGE**

> [CARRIED] Kept from the old schema — the redesign has no replacement for it. Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `user_email` | String |  |  |
| `query` | String |  |  |
| `success` | Boolean |  |  |
| `error` | String | nullable |  |
| `row_count` | Int | nullable |  |
| `duration_ms` | Int |  |  |
| `created_at` | DateTime | default `now()` |  |

**Table constraints and indexes**

- `@@index([createdAt])`

### `staff_attendance`

*Prisma model:* `StaffAttendance` · *Retention:* **KEEP 7y**

> [MODIFIED] Carried over from `staff_attendance`. · Retention: KEEP 7y

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `date` | DateTime |  |  |
| `clock_in_at` | DateTime | nullable |  |
| `clock_out_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `period_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `period` | `Period` | `periodId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@unique([userId, date])`
- `@@index([periodId])`

### `student_profile`

*Prisma model:* `StudentProfile` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `student_profile`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `grade_level_id` | String | `@db.Uuid` |  |
| `school` | String | nullable |  |
| `previous_school` | String | nullable |  |
| `enrolled_on` | DateTime | default `now()` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `gradeLevel` | `GradeLevel` | `gradeLevelId` | `Restrict` (Prisma default) |
| `guardians` | `ParentStudentLink`[] | — (reverse side) | — |
| `enrolments` | `Enrolment`[] | — (reverse side) | — |
| `attendance` | `Attendance`[] | — (reverse side) | — |
| `testResults` | `TestResult`[] | — (reverse side) | — |
| `tutorNotes` | `TutorStudentNote`[] | — (reverse side) | — |
| `homework` | `HomeworkSubmission`[] | — (reverse side) | — |
| `homeworkUnsubmitLogs` | `HomeworkUnsubmitLog`[] | — (reverse side) | — |
| `submissions` | `QuizSubmission`[] | — (reverse side) | — |
| `liveQuizParticipants` | `LiveQuizParticipant`[] | — (reverse side) | — |
| `conversationStudentContexts` | `Conversation`[] | — (reverse side) | — |
| `commentStudentContexts` | `Comment`[] | — (reverse side) | — |
| `leaveRequestDetailOnBehalfOfStudents` | `LeaveRequestDetail`[] | — (reverse side) | — |
| `classChangeDetailStudents` | `ClassChangeDetail`[] | — (reverse side) | — |
| `sessionReplacementDetailStudents` | `SessionReplacementDetail`[] | — (reverse side) | — |
| `invoices` | `Invoice`[] | — (reverse side) | — |
| `invoiceSchedule` | `InvoiceSchedule` | — | — |
| `reservations` | `TransportReservation`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([gradeLevelId])`

### `subject`

*Prisma model:* `Subject` · *Retention:* **KEEP (library)**

> [MODIFIED] Carried over from `subject`. · Retention: KEEP (library)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `name` | String |  |  |
| `grade_level_id` | String | `@db.Uuid` |  |
| `description` | String | nullable |  |
| `fee_per_term` | Decimal | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `gradeLevel` | `GradeLevel` | `gradeLevelId` | `Restrict` (Prisma default) |
| `syllabusTopics` | `SyllabusTopic`[] | — (reverse side) | — |
| `offerings` | `CourseOffering`[] | — (reverse side) | — |
| `testResults` | `TestResult`[] | — (reverse side) | — |
| `tutors` | `TutorSubject`[] | — (reverse side) | — |
| `subjectTeachingDetails` | `SubjectTeachingDetail`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([gradeLevelId])`

### `subject_teaching_detail`

*Prisma model:* `SubjectTeachingDetail` · *Retention:* **KEEP**

> [NEW] Tutor asking to teach a subject (was subject_teaching_request). · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `approval_request_id` | String | **PK**, `@db.Uuid` |  |
| `tutor_id` | String | `@db.Uuid` |  |
| `subject_id` | String | `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `Cascade` |
| `tutor` | `TutorProfile` | `tutorId` | `Restrict` (Prisma default) |
| `subject` | `Subject` | `subjectId` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@unique([tutorId, subjectId])`
- `@@index([subjectId])`

### `syllabus_topic`

*Prisma model:* `SyllabusTopic` · *Retention:* **KEEP**

> [NEW] One teachable topic within a subject. Replaces subject.syllabus String[]. · Retention: KEEP (library)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `subject_id` | String | `@db.Uuid` |  |
| `code` | String | nullable |  |
| `title` | String |  |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `subject` | `Subject` | `subjectId` | `Cascade` |
| `classSessions` | `ClassSession`[] | — (reverse side) | — |
| `homeworks` | `Homework`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@unique([subjectId, code])`
- `@@index([subjectId, sortOrder])`

### `system_setting`

*Prisma model:* `SystemSetting` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `system_setting`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `key` | String | **PK** |  |
| `value` | String |  |  |
| `label` | String | nullable |  |
| `updated_at` | DateTime | auto-updated |  |
| `value_type` | SettingValueType |  | enum `SettingValueType`. |
| `updated_by_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `updatedBy` | `User` | `updatedById` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([updatedById])`

### `system_setting_audit`

*Prisma model:* `SystemSettingAudit` · *Retention:* **KEEP**

> [NEW] Every change to a system setting, with attribution. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `setting_key` | String |  |  |
| `old_value` | String | nullable |  |
| `new_value` | String | nullable |  |
| `changed_by_id` | String | `@db.Uuid` |  |
| `changed_at` | DateTime | default `now()` |  |
| `reason` | String | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `changedBy` | `User` | `changedById` | `Restrict` (Prisma default) |

**Table constraints and indexes**

- `@@index([settingKey, changedAt(sort: Desc)])`
- `@@index([changedById])`

### `test_result`

*Prisma model:* `TestResult` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `test_result`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `subject_id` | String | `@db.Uuid` |  |
| `test_name` | String |  |  |
| `score` | Int |  |  |
| `max_score` | Int |  |  |
| `remarks` | String | nullable |  |
| `test_date` | DateTime |  |  |
| `source` | TestResultSource | default `CENTER` | enum `TestResultSource`. |
| `recorded_by_id` | String | nullable, `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |
| `approval_request_id` | String | nullable, `@db.Uuid` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `subject` | `Subject` | `subjectId` | `Restrict` (Prisma default) |
| `recordedBy` | `User` | `recordedById` | `SetNull` (Prisma default) |
| `approvalRequest` | `ApprovalRequest` | `approvalRequestId` | `SetNull` (Prisma default) |

**Table constraints and indexes**

- `@@index([studentId, date])`
- `@@index([approvalRequestId])`
- `@@index([recordedById])`
- `@@index([subjectId])`

### `tone`

*Prisma model:* `Tone` · *Retention:* **KEEP**

> [NEW] Lookup, merges the duplicate AnnounceTone and ContentBlockTone enums. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `code` | String | unique |  |
| `label` | String |  |  |
| `css_class` | String | nullable |  |
| `sort_order` | Int | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `announcements` | `Announcement`[] | — (reverse side) | — |
| `pageBlocks` | `PageBlock`[] | — (reverse side) | — |

### `transport_reservation`

*Prisma model:* `TransportReservation` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `route_id` | String | `@db.Uuid` |  |
| `pickup_address` | String |  |  |
| `pickup_time` | Int |  |  |
| `dropoff_address` | String | nullable |  |
| `notes` | String | nullable |  |
| `status` | ReservationStatus | default `ACTIVE` | enum `ReservationStatus`. |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `student` | `StudentProfile` | `studentId` | `Cascade` |
| `route` | `TransportRoute` | `routeId` | `Cascade` |
| `logs` | `PickupDropLog`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([routeId, status])`
- `@@index([studentId])`

### `transport_route`

*Prisma model:* `TransportRoute` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `transport_route`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `driver_id` | String | nullable, `@db.Uuid` |  |
| `name` | String | unique |  |
| `code` | String | unique, nullable |  |
| `areas_served` | String |  |  |
| `monthly_fee` | Decimal | default `0` |  |
| `is_active` | Boolean | default `true` |  |
| `pickup_window_start` | Int | nullable |  |
| `pickup_window_end` | Int | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `driver` | `DriverProfile` | `driverId` | `SetNull` (Prisma default) |
| `routeChangeDetailCurrentRoutes` | `RouteChangeDetail`[] | — (reverse side) | — |
| `routeChangeDetailRequestedRoutes` | `RouteChangeDetail`[] | — (reverse side) | — |
| `reservations` | `TransportReservation`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([driverId])`

### `tutor_profile`

*Prisma model:* `TutorProfile` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `tutor_profile`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `bio` | String | nullable |  |
| `specialty` | String | nullable |  |
| `qualification` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |
| `offerings` | `CourseOffering`[] | — (reverse side) | — |
| `subjects` | `TutorSubject`[] | — (reverse side) | — |
| `studentNotes` | `TutorStudentNote`[] | — (reverse side) | — |
| `subjectTeachingDetailTutors` | `SubjectTeachingDetail`[] | — (reverse side) | — |
| `mcCoverBidDetailTutors` | `McCoverBidDetail`[] | — (reverse side) | — |
| `covering` | `MCCover`[] | — (reverse side) | — |

### `tutor_student_note`

*Prisma model:* `TutorStudentNote` · *Retention:* **KEEP**

> [KEPT] Unchanged from the current schema. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `tutor_id` | String | `@db.Uuid` |  |
| `student_id` | String | `@db.Uuid` |  |
| `note_for_student` | String | nullable |  |
| `note_for_parent` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `tutor` | `TutorProfile` | `tutorId` | `Cascade` |
| `student` | `StudentProfile` | `studentId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([tutorId, studentId])`
- `@@index([studentId])`

### `tutor_subject`

*Prisma model:* `TutorSubject` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `tutor_subject`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `tutor_id` | String | `@db.Uuid` |  |
| `subject_id` | String | `@db.Uuid` |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `tutor` | `TutorProfile` | `tutorId` | `Cascade` |
| `subject` | `Subject` | `subjectId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([tutorId, subjectId])`
- `@@index([subjectId])`

### `user`

*Prisma model:* `User` · *Retention:* **KEEP**

> [MODIFIED] Carried over from `user`. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `email` | String | unique |  |
| `password_hash` | String |  |  |
| `role` | Role |  | enum `Role`. |
| `name` | String |  |  |
| `phone` | String | nullable |  |
| `ic_number` | String | unique, nullable |  |
| `date_of_birth` | DateTime | nullable |  |
| `gender_id` | String | nullable, `@db.Uuid` |  |
| `address_line1` | String | nullable |  |
| `address_line2` | String | nullable |  |
| `city` | String | nullable |  |
| `state` | String | nullable |  |
| `postcode` | String | nullable |  |
| `country` | String | nullable |  |
| `avatar_url` | String | nullable |  |
| `status` | UserStatus | default `PENDING` | enum `UserStatus`. |
| `email_verified_at` | DateTime | nullable |  |
| `last_login_at` | DateTime | nullable |  |
| `must_change_password` | Boolean | default `false` |  |
| `totp_secret` | String | nullable |  |
| `totp_enabled_at` | DateTime | nullable |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `gender` | `Gender` | `genderId` | `SetNull` (Prisma default) |
| `userPreference` | `UserPreference` | — | — |
| `userRecoveryCodes` | `UserRecoveryCode`[] | — (reverse side) | — |
| `personMedicalProfile` | `PersonMedicalProfile` | — | — |
| `employmentProfile` | `EmploymentProfile` | — | — |
| `emergencyContacts` | `EmergencyContact`[] | — (reverse side) | — |
| `studentProfile` | `StudentProfile` | — | — |
| `tutorProfile` | `TutorProfile` | — | — |
| `parentProfile` | `ParentProfile` | — | — |
| `driverProfile` | `DriverProfile` | — | — |
| `periodClosedBys` | `Period`[] | — (reverse side) | — |
| `systemSettingUpdatedBys` | `SystemSetting`[] | — (reverse side) | — |
| `systemSettingAuditChangedBys` | `SystemSettingAudit`[] | — (reverse side) | — |
| `offeringsCreated` | `CourseOffering`[] | — (reverse side) | — |
| `attendanceMarked` | `Attendance`[] | — (reverse side) | — |
| `staffAttendance` | `StaffAttendance`[] | — (reverse side) | — |
| `testResultsRecorded` | `TestResult`[] | — (reverse side) | — |
| `liveQuizSessionsHosted` | `LiveQuizSession`[] | — (reverse side) | — |
| `conversationCreatedBys` | `Conversation`[] | — (reverse side) | — |
| `conversationParticipants` | `ConversationParticipant`[] | — (reverse side) | — |
| `messagesSent` | `Message`[] | — (reverse side) | — |
| `messageDeletedBys` | `Message`[] | — (reverse side) | — |
| `announcementsPosted` | `Announcement`[] | — (reverse side) | — |
| `announcementsRead` | `AnnouncementRead`[] | — (reverse side) | — |
| `classPostsAuthored` | `ClassPost`[] | — (reverse side) | — |
| `commentAuthors` | `Comment`[] | — (reverse side) | — |
| `commentDeletedBys` | `Comment`[] | — (reverse side) | — |
| `reactions` | `Reaction`[] | — (reverse side) | — |
| `pins` | `Pin`[] | — (reverse side) | — |
| `approvalRequestRequesters` | `ApprovalRequest`[] | — (reverse side) | — |
| `approvalRequestOnBehalfOfUsers` | `ApprovalRequest`[] | — (reverse side) | — |
| `approvalRequestReviewedBys` | `ApprovalRequest`[] | — (reverse side) | — |
| `mCCoverAssignedBys` | `MCCover`[] | — (reverse side) | — |
| `invoicesCreated` | `Invoice`[] | — (reverse side) | — |
| `invoiceRemindersLogged` | `InvoiceReminderLog`[] | — (reverse side) | — |
| `invoiceSchedulesCreated` | `InvoiceSchedule`[] | — (reverse side) | — |
| `paymentsRecorded` | `Payment`[] | — (reverse side) | — |
| `payslips` | `Payslip`[] | — (reverse side) | — |
| `payslipsGenerated` | `Payslip`[] | — (reverse side) | — |
| `leaveBalances` | `LeaveBalance`[] | — (reverse side) | — |
| `pickupDropsMarked` | `PickupDropLog`[] | — (reverse side) | — |
| `attachmentUploadedBys` | `Attachment`[] | — (reverse side) | — |
| `pageUpdatedBys` | `Page`[] | — (reverse side) | — |
| `pageBlockCreatedBys` | `PageBlock`[] | — (reverse side) | — |
| `appReports` | `AppReport`[] | — (reverse side) | — |
| `auditLogActors` | `AuditLog`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([genderId])`

### `user_preference`

*Prisma model:* `UserPreference` · *Retention:* **KEEP**

> [NEW] UI and notification preferences, out of the identity table. · Retention: PURGE

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | unique, `@db.Uuid` |  |
| `sidebar_order` | String[] | default `[]` |  |
| `locale` | String | nullable |  |
| `timezone` | String | default `"Asia/Kuala_Lumpur"` |  |
| `theme` | String | nullable |  |
| `notification_prefs` | Json | nullable |  |
| `updated_at` | DateTime | auto-updated |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |

### `user_recovery_code`

*Prisma model:* `UserRecoveryCode` · *Retention:* **KEEP**

> [NEW] One MFA recovery code, hashed, with individual consumption state. · Retention: KEEP (security)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `user_id` | String | `@db.Uuid` |  |
| `code_hash` | String |  |  |
| `used_at` | DateTime | nullable |  |
| `used_ip` | String | nullable |  |
| `created_at` | DateTime | default `now()` |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `user` | `User` | `userId` | `Cascade` |

**Table constraints and indexes**

- `@@unique([userId, codeHash])`

### `vehicle`

*Prisma model:* `Vehicle` · *Retention:* **KEEP**

> [NEW] A vehicle as an asset in its own right, with its own compliance dates. · Retention: KEEP

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | String | **PK**, default `uuid(7)`, `@db.Uuid` |  |
| `plate` | String | unique |  |
| `make` | String | nullable |  |
| `model` | String | nullable |  |
| `seats` | Int | default `12` |  |
| `year` | Int | nullable |  |
| `road_tax_expiry` | DateTime | nullable |  |
| `insurance_expiry` | DateTime | nullable |  |
| `inspection_due` | DateTime | nullable |  |
| `is_active` | Boolean | default `true` |  |
| `created_at` | DateTime | default `now()` |  |
| `updated_at` | DateTime | auto-updated |  |
| `deleted_at` | DateTime | nullable |  |

**Relations**

| Field | Target | Foreign key | On delete |
|---|---|---|---|
| `driverVehicleAssignments` | `DriverVehicleAssignment`[] | — (reverse side) | — |

**Table constraints and indexes**

- `@@index([roadTaxExpiry])`
- `@@index([insuranceExpiry])`

---

## Enums

The application branches on these, which is why they are enums rather
than lookup tables — adding a value requires a migration and a deploy.

### `ApprovalKind`

| Value | Notes |
|---|---|
| `CLASS_CHANGE` |  |
| `EXPENSE_CLAIM` |  |
| `LEAVE` |  |
| `MC_COVER_BID` |  |
| `REPLACEMENT_CLASS` |  |
| `ROUTE_CHANGE` |  |
| `SESSION_REPLACEMENT` |  |
| `SUBJECT_TEACHING` |  |
| `TEST_RESULT_REVIEW` |  |

### `AttachmentOwner`

| Value | Notes |
|---|---|
| `APPROVAL_REQUEST` |  |
| `APP_REPORT` |  |
| `CLASS_POST` |  |
| `COMMENT` |  |
| `COURSE_OFFERING` |  |
| `HOMEWORK` |  |
| `HOMEWORK_SUBMISSION` |  |
| `MESSAGE` |  |
| `TEST_RESULT` |  |

### `AttendanceStatus`

| Value | Notes |
|---|---|
| `ABSENT` |  |
| `EXCUSED` |  |
| `LATE` |  |
| `PRESENT` |  |

### `CommentOwner`

| Value | Notes |
|---|---|
| `CLASS_POST` |  |
| `HOMEWORK` |  |
| `HOMEWORK_SUBMISSION` |  |
| `QUIZ_SUBMISSION` |  |
| `TEST_RESULT` |  |

### `ConversationKind`

| Value | Notes |
|---|---|
| `ADMIN_SUPPORT` |  |
| `CLASS_GROUP` |  |
| `CUSTOM` |  |
| `PARENT_TUTOR` |  |
| `TUTOR_TUTOR` |  |

### `ConversationRole`

| Value | Notes |
|---|---|
| `ADMIN` |  |
| `DRIVER` |  |
| `PARENT` |  |
| `STUDENT` |  |
| `TUTOR` |  |

### `DayPart`

| Value | Notes |
|---|---|
| `AM` |  |
| `FULL` |  |
| `PM` |  |

### `EnrolmentStatus`

| Value | Notes |
|---|---|
| `ACTIVE` |  |
| `DROPPED` |  |
| `INVITED` |  |

### `InvoiceStatus`

| Value | Notes |
|---|---|
| `CANCELLED` |  |
| `OVERDUE` |  |
| `PAID` |  |
| `PARTIAL` |  |
| `UNPAID` |  |

### `LiveQuizSessionStatus`

| Value | Notes |
|---|---|
| `ENDED` |  |
| `LEADERBOARD` |  |
| `LOBBY` |  |
| `QUESTION` |  |
| `REVEAL` |  |
| `TRANSITION` |  |

### `MessageRefKind`

| Value | Notes |
|---|---|
| `APPROVAL_REQUEST` |  |
| `CLASS_SESSION` |  |
| `HOMEWORK` |  |
| `INVOICE` |  |

### `NotifyLevel`

| Value | Notes |
|---|---|
| `ALL` |  |
| `MENTIONS` |  |
| `NONE` |  |

### `PayrollComponentKind`

| Value | Notes |
|---|---|
| `DEDUCTION` |  |
| `EARNING` |  |
| `REIMBURSEMENT` |  |
| `STATUTORY` |  |

### `PayslipStatus`

| Value | Notes |
|---|---|
| `PAID` |  |
| `UNPAID` |  |

### `PeriodKind`

| Value | Notes |
|---|---|
| `ACADEMIC_YEAR` |  |
| `MONTH` |  |
| `TERM` |  |

### `PickupDropType`

| Value | Notes |
|---|---|
| `DROP` |  |
| `NO_SHOW` |  |
| `PICKUP` |  |

### `PinOwner`

| Value | Notes |
|---|---|
| `ANNOUNCEMENT` |  |
| `CLASS_POST` |  |
| `MESSAGE` |  |

### `ReactionOwner`

| Value | Notes |
|---|---|
| `CLASS_POST` |  |
| `COMMENT` |  |
| `MESSAGE` |  |

### `ReportStatus`

| Value | Notes |
|---|---|
| `OPEN` |  |
| `RESOLVED` |  |
| `TRIAGED` |  |
| `WONTFIX` |  |

### `RequestStatus`

| Value | Notes |
|---|---|
| `APPROVED` |  |
| `PENDING` |  |
| `REJECTED` |  |

### `ReservationStatus`

| Value | Notes |
|---|---|
| `ACTIVE` |  |
| `CANCELLED` |  |

### `Role`

| Value | Notes |
|---|---|
| `ADMIN` |  |
| `DRIVER` |  |
| `PARENT` |  |
| `STUDENT` |  |
| `SYSTEM_ADMIN` |  |
| `TUTOR` |  |

### `SessionStatus`

| Value | Notes |
|---|---|
| `CANCELLED` |  |
| `COMPLETED` |  |
| `SCHEDULED` |  |

### `SettingValueType`

| Value | Notes |
|---|---|
| `BOOLEAN` |  |
| `DECIMAL` |  |
| `INT` |  |
| `JSON` |  |
| `STRING` |  |

### `SubmissionStatus`

| Value | Notes |
|---|---|
| `DRAFT` |  |
| `SUBMITTED` |  |

### `TestResultSource`

| Value | Notes |
|---|---|
| `CENTER` |  |
| `SCHOOL` |  |

### `UserStatus`

| Value | Notes |
|---|---|
| `ACTIVE` |  |
| `PENDING` |  |
| `SUSPENDED` |  |


## Retention Policy

### Current state

**There is no retention or purge logic anywhere in this codebase.** Nothing is
ever deleted on a schedule. `runYearEndRollover` (`lib/rollover.ts`) ends
enrolments, bumps grade levels, soft-deletes graduating students and
auto-rejects stale MC applications — it removes no rows and no files.

Every uploaded file ever submitted is still in the bucket, and every chat
message ever sent is still in the database.

### Two corrections to the obvious design

**1. Teaching materials are not the student's — they belong to the centre.**
`course_offering` has no academic-year column. A Form 2 class is not "the
2026 Form 2 class"; it is a standing class that continues next year with a
new cohort. `course_material`, `homework_material`, `homework` and `quiz`
hang off that offering, so deleting them when a student moves up would
destroy the tutor's own library for the students still in Form 2 next year.

What actually needs to end is the *student's access*, and that already
happens: rollover sets their enrolment to `DROPPED`, which is what the
queries filter on.

**2. Financial and employment records cannot be auto-deleted.** Under the
Income Tax Act 1967 s.82, business records must be kept **7 years**.
Employment records (payslips, EPF/SOCSO/EIS contributions) are subject to
their own statutory minimums. `invoice`, `invoice_line`, `payment`,
`payslip`, `claim` and `staff_attendance` are marked `KEEP 7y` above and
must be excluded from every purge job.

### What a purge job should actually cover

Per-student activity, aged from its own timestamp, not from rollover:

| Data | Suggested age | Tables |
|---|---|---|
| Chat threads and attachments | 2 years | `message*`, `admin_message*`, `*_thread` |
| Homework/quiz submissions and their files | 2 years after the academic year ends | `homework_submission*`, `homework_comment`, `quiz_submission*` |
| Class stream posts, comments, reactions | 2 years | `class_announcement*` |
| Live quiz run data | 1 year | `live_quiz_session`, `live_quiz_participant`, `live_quiz_answer` |
| Driver GPS pings | 90 days | `driver_location_ping` |
| Pickup logs | 1 year | `pickup_drop_log` |
| Login attempts | already self-pruning (15 min) | `login_attempt` |
| Error log, SQL terminal audit | 1 year | `error_log`, `sql_terminal_query` |
| Problem reports and their screenshots | 1 year after resolution | `app_report` |

A purge must delete the S3 object *and* the row, in that order, or the
bucket accumulates orphans no row points at any more. `deleteObject` in
`lib/storage` is the single call for that; the file-bearing columns are
`claim_attachment.url`, `app_report.attachment_url`, `homework.attachment_url`,
`homework_material.url`, `homework_submission_attachment.url`,
`homework_comment.attachment_url`, `class_announcement.attachment_url`,
`class_announcement_attachment.url`,
`class_announcement_comment.attachment_url`,
`quiz_submission_comment.attachment_url`, `course_material.file_url`,
`test_result_attachment.url`, `mc_application.attachment_url`,
`message_attachment.url`, `admin_message_attachment.url` and
`user.avatar_url`.

### Why to do it — and why not

Do it for **privacy**, not for cost or speed. Malaysia's PDPA requires that
personal data not be kept longer than necessary for its purpose, and the
smaller the store, the less a breach exposes.

It will **not** meaningfully cut the bill. Rows here are text and numbers;
RDS gp3 storage runs about **USD 0.115/GB-month**, and a centre of a few
hundred students generates on the order of hundreds of megabytes of rows a
year — cents. The files are the bulk, and they are in S3 at about **USD
0.025/GB-month**: 100 GB of accumulated attachments costs roughly **USD
2.50/month**. Deleting a year of them saves a couple of dollars.

It will **not** meaningfully speed anything up either. Postgres index
lookups are logarithmic and every hot query here is already scoped by
student, class or period and indexed. Going from 100,000 rows to 1,000,000
changes a B-tree lookup by roughly one extra level.

**Cheaper than deleting:** an S3 lifecycle rule that transitions objects
older than a year to Glacier Instant Retrieval (about **USD
0.005/GB-month**, a 5x cut) keeps everything recoverable. Configure it on
the bucket — no application code at all.
