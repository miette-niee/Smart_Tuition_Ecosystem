# Tuition Management System — Complete Test Plan

**Repository:** `BotInCoding/Tuition-Centre-Management` · **Generated:** 2026-08-14

This document is an exhaustive, step-by-step test plan covering every workflow in the system, derived directly from reading the actual source code (server actions, Prisma schema, validation rules) rather than assumed behavior. Each test case lists a precondition, exact steps, concrete input data, the expected outcome, edge cases/validation rules found in code, and any genuine gap or not-yet-built piece of functionality.

## Table of Contents

1. [Authentication & Account Lifecycle](#section-1-authentication--account-lifecycle)
2. [Admin Module](#section-2-admin-module)
3. [Tutor Module](#section-3-tutor-module)
4. [Student Module](#section-4-student-module)
5. [Parent Module](#section-5-parent-module)
6. [Driver Module](#section-6-driver-module)
7. [Appendices — Known Gaps & Future Work](#appendices)

> **How to use this document:** Work through the test cases in order within each section — later cases in a workflow often depend on state created by earlier ones (e.g. a class must exist before attendance can be marked for it). Every "Improvement / Not Yet Built" note is grounded in code actually read; where nothing was found, it says so explicitly rather than inventing a gap.

---

# Section 1: Authentication & Account Lifecycle

## Workflow overview

The system supports two distinct ways an account is created, and they land in different states.

**Path A — Self-registration (public, non-admin roles only):** A visitor opens `/register` (`app/(auth)/register/RegisterForm.tsx`), picks a role from Student / Parent-guardian / Tutor / Driver (Admin is not offered), and submits `registerAction` (`lib/actions/auth.ts`). The workflow is:

`User submits Register form (role=STUDENT, etc.) > registerSchema validated > email uniqueness checked > User row created with status="PENDING" + matching profile row (StudentProfile/TutorProfile/ParentProfile/DriverProfile) > user CANNOT sign in yet > Admin opens Users (/admin/users) > Pending tab / "Awaiting Approval" stat > clicks Approve (setUserStatus → status="ACTIVE") > user can now sign in`

A PENDING (or SUSPENDED) account attempting `signInAction` is rejected with a deliberately vague message — the `authorize()` callback in `lib/auth/auth.ts` returns `null` whenever `user.status !== "ACTIVE"`, before password is even checked, and `signInAction` in `lib/actions/auth.ts` shows: *"That email and password combination did not match an active account. If you registered recently, an admin still needs to approve it."* The same message is shown for a wrong password and for a non-existent email — the app deliberately never reveals which case occurred.

**Path B — Admin-direct creation (`/admin/users/new` → `createUser` in `lib/actions/user-admin.ts`):** An admin fills out the Create User form themselves. Because the center is vouching for the person, the account is created with `status: "ACTIVE"` immediately — no approval step. The admin sets an initial password the user is expected to change later (there is no forced password-change flow found in code — see Appendix). For a STUDENT being created this way, the same form supports adding "New Guardian" rows inline — each row either creates a brand-new PARENT account (status ACTIVE, sharing the student's temporary password) or links to an existing PARENT account found by email, via `ParentStudentLink`. Role-specific sub-records are created in the same DB transaction: StudentProfile (+ optional new guardians + links), TutorProfile, ParentProfile (+ optional links to existing students via `linkedStudentIds`), DriverProfile, or AdminProfile — all-or-nothing (single `prisma.$transaction`).

**Account status lifecycle after creation** (`setUserStatus` in `lib/actions/admin.ts`, driven from the Users table `ActionButton`s): `PENDING → ACTIVE` ("Approve"), `ACTIVE → SUSPENDED` ("Suspend"), `SUSPENDED → ACTIVE` ("Reactivate"). Note the UI never exposes a distinct "Reject" — for a PENDING row both the Approve and Suspend buttons are shown (status is anything `!== "ACTIVE"` for Approve, anything `!== "SUSPENDED"` for Suspend), so rejecting a pending applicant is done by clicking **Suspend**, which sets `status="SUSPENDED"` and shows the message "Account suspended." An admin can never change their own status (`setUserStatus` explicitly blocks `parsed.data.userId === admin.id`).

Separately, `assignRole` (`lib/actions/admin.ts`) lets an admin change a user's Role outright (e.g. Student → Tutor); it creates the matching profile row if missing (defaulting a new Student to the lowest active grade level) and leaves the old profile row in place so historical data survives. This action is not surfaced in the User Detail page UI that was read, but exists and is reachable from a form posting to it.

Session/role guards live in `lib/auth/guards.ts`: `requireUser()` redirects to `/login` if not signed in; `requireRole(...)` redirects to the caller's own home page (`HOME_FOR_ROLE`) if their role isn't allowed — e.g. a STUDENT hitting `/admin/*` is bounced to `/student`, not to a 403 page; `requireRoleForAction(...)` (used inside Server Actions) throws an `AuthorizationError` instead of redirecting, since a redirect can't propagate out of a Server Action the same way.

## Test Cases

### TC-AUTH-001: Self-register as a Student — happy path
- **Precondition**: No existing account uses the test email. At least one active Grade Level exists in Settings.
- **Role**: Anonymous (public)
- **Steps**:
  1. Navigate to `/register`.
  2. Select "I Am A" = Student.
  3. Fill in Full Name, Email, Phone, Standard (gradeLevelId), Password, Confirm Password.
  4. Submit.
- **Input Data**: Name="Test Student One", Email="test.student1@example.com", Phone="0123456789", Standard=any active grade level, Password="Passw0rd!23", Confirm Password="Passw0rd!23"
- **Expected Outcome**: Success panel "Account Created" with message "Account created. An admin needs to approve it before you can sign in." A `User` row is created with `status="PENDING"`, role STUDENT, and a linked `StudentProfile` with the chosen `gradeLevelId`.
- **Notes / Edge Cases**: Password requires min 8 chars (`registerSchema`, `lib/validation/auth.ts`). Phone requires min 7 chars. Name requires min 2 chars. Standard is required only for role=STUDENT (`.refine` in `registerSchema`).
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-002: Self-register as Parent/Guardian, Tutor, Driver — happy path
- **Precondition**: No existing account uses the test email.
- **Role**: Anonymous
- **Steps**: Same as TC-AUTH-001 but with role = PARENT / TUTOR / DRIVER. Standard field is not shown/required for these roles.
- **Input Data**: e.g. Name="Test Tutor One", Email="test.tutor1@example.com", Phone="0123456780", Password="Passw0rd!23", Confirm Password="Passw0rd!23", role=TUTOR
- **Expected Outcome**: `User` row created `status="PENDING"`, plus matching `TutorProfile` / `ParentProfile` / `DriverProfile` row (empty/default fields). Same "admin needs to approve" message.
- **Notes / Edge Cases**: None of these roles require a gradeLevelId.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-003: Self-register attempting role=ADMIN is blocked
- **Precondition**: None.
- **Role**: Anonymous
- **Steps**: The Register form's role `<Select>` only offers Student/Parent/Tutor/Driver — ADMIN is not a UI option. To test the guard directly, submit the form action with `role=ADMIN` via a crafted request (e.g. dev tools/API call).
- **Input Data**: role="ADMIN", other fields valid
- **Expected Outcome**: `registerAction` returns `fail("Admin accounts are created by the center, not self-registered.")`. No user row created.
- **Notes / Edge Cases**: This check happens server-side after Zod validation passes (`Role.nativeEnum` accepts ADMIN), confirming it's enforced in code, not just hidden in the UI.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-004: Register — duplicate email rejected
- **Precondition**: An account (any status) already exists with a given email.
- **Role**: Anonymous
- **Steps**: Fill the Register form using an email already in use, submit.
- **Input Data**: Email = an existing user's email (case-insensitive — form lowercases it)
- **Expected Outcome**: `fail("An account already uses that email. Try signing in instead.", { email: "This email is already registered." })`. No new row created.
- **Notes / Edge Cases**: Lookup is case-insensitive since email is lowercased before comparison.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-005: Register — validation errors
- **Precondition**: None.
- **Role**: Anonymous
- **Steps**: Submit the Register form with each of the following bad values one at a time and observe the field error.
- **Input Data / Expected field error**:
  | Field | Bad value | Expected message |
  |---|---|---|
  | name | "A" (1 char) | "Enter your full name." |
  | email | "not-an-email" | "Enter a valid email address." |
  | phone | "12345" (5 chars) | "Enter a contact number so the center can reach you." |
  | password | "short1" (7 chars) | "Use at least 8 characters." |
  | confirmPassword | mismatched from password | "Both passwords must match." (shown on confirmPassword field) |
  | gradeLevelId (role=STUDENT only) | left blank | "Select the student's current form/level." |
- **Expected Outcome**: Form re-renders with `state.fieldErrors` populated per field; no user is created.
- **Notes / Edge Cases**: All rules are enforced by `registerSchema` in `lib/validation/auth.ts`.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-006: Admin approves a Pending account
- **Precondition**: At least one User with `status="PENDING"` exists (e.g. from TC-AUTH-001).
- **Role**: ADMIN
- **Steps**:
  1. Sign in as an admin.
  2. Go to `/admin/users`, click the "Awaiting Approval" stat card or filter Status=Pending.
  3. Locate the pending user's row, click "Approve".
- **Input Data**: userId = the pending user's id, status="ACTIVE" (sent by the ActionButton)
- **Expected Outcome**: `setUserStatus` sets `status="ACTIVE"`. Toast/result: "Account approved — they can sign in now." The row moves out of the Pending filter and the "Active" stat increments.
- **Notes / Edge Cases**: An admin cannot approve/suspend their own row — the Actions column returns `null` when `row.id === currentUserId`.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-007: Admin rejects a Pending account (Suspend from Pending)
- **Precondition**: A PENDING user exists.
- **Role**: ADMIN
- **Steps**: On `/admin/users`, find the pending row, click "Suspend" (confirmation dialog: "Suspend {name}? They will not be able to sign in.").
- **Input Data**: userId = pending user's id, status="SUSPENDED"
- **Expected Outcome**: `status` becomes `SUSPENDED`. Message: "Account suspended." User still cannot sign in (was already blocked as PENDING, remains blocked as SUSPENDED).
- **Notes / Edge Cases**: There is no distinct REJECTED user status in the schema (`UserStatus` enum = PENDING/ACTIVE/SUSPENDED) — this is the closest the app has to a "reject."
- **Improvement / Not Yet Built**: None identified — this is a deliberate design choice, not a gap.

### TC-AUTH-008: Admin suspends an Active account
- **Precondition**: A user with `status="ACTIVE"` exists (not the signed-in admin).
- **Role**: ADMIN
- **Steps**: On `/admin/users`, find the active row, click "Suspend", confirm.
- **Input Data**: status="SUSPENDED"
- **Expected Outcome**: Message "Account suspended." User can no longer sign in (`authorize()` rejects any status !== ACTIVE).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-009: Admin reactivates a Suspended account
- **Precondition**: A user with `status="SUSPENDED"` exists.
- **Role**: ADMIN
- **Steps**: On `/admin/users`, find the suspended row, click "Reactivate".
- **Input Data**: status="ACTIVE"
- **Expected Outcome**: Message "Account approved — they can sign in now." (Same code path/message as Approve, since both go through `status → ACTIVE`.) User can sign in again with their existing password.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-010: Admin cannot change their own status
- **Precondition**: Signed in as ADMIN.
- **Role**: ADMIN
- **Steps**: Attempt to call `setUserStatus` with `userId` equal to your own admin id (the UI hides the buttons for your own row, so this requires a direct action call).
- **Input Data**: userId = own id, status="SUSPENDED"
- **Expected Outcome**: `fail("You cannot change the status of your own account.")`. No change made.
- **Notes / Edge Cases**: UI-level protection: Actions column renders `null` for `row.id === currentUserId`. Server-level protection is the explicit check in `setUserStatus`.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-011: Admin creates a user directly (Student, no guardians) — happy path
- **Precondition**: Signed in as ADMIN. At least one active Grade Level exists.
- **Role**: ADMIN
- **Steps**:
  1. Go to `/admin/users/new`.
  2. Choose role=Student.
  3. Fill shared fields: Name, Email, Phone, NRIC (optional), Password.
  4. Fill student-specific: Grade Level (required), School, Previous School, Medical Notes, Allergies (all optional).
  5. Submit.
- **Input Data**: Name="Direct Student", Email="direct.student@example.com", Phone="0129999999", Password="Init1al!Pass", gradeLevelId=any valid id
- **Expected Outcome**: Redirects to `/admin/users`. Message "Direct Student can sign in now." User row created with `status="ACTIVE"` immediately — no approval needed. StudentProfile created with the given gradeLevelId.
- **Notes / Edge Cases**: Validation in `createUser` (`lib/actions/user-admin.ts`): name ≥2 chars, email must match `/^\S+@\S+\.\S+$/`, phone must match `/^[0-9+\-\s()]{7,20}$/`, password ≥8 chars, icNumber if given must be exactly 12 digits (`/^\d{12}$/`, non-digits stripped first). gradeLevelId is required for role=STUDENT.
- **Improvement / Not Yet Built**: No forced password-change-on-first-login flow found in code.

### TC-AUTH-012: Admin creates a Student with an inline "Add New Guardian" — new guardian account
- **Precondition**: ADMIN signed in. At least one active Relationship Type exists in Settings.
- **Role**: ADMIN
- **Steps**:
  1. `/admin/users/new`, role=Student, fill required student fields.
  2. Click "Add New Guardian", fill Name, Email (not used by any existing account), Phone, IC Number (optional), Relationship Type, Address fields (optional).
  3. Submit.
- **Input Data**: Guardian: Name="New Guardian", Email="new.guardian@example.com", Phone="0134445555", Relationship=e.g. "Mother"
- **Expected Outcome**: In one transaction: Student's User+StudentProfile created (ACTIVE); a brand-new PARENT User (ACTIVE, same temp password as the student) + ParentProfile created; a `ParentStudentLink` row created with `isEmergencyContact: true` and the chosen relationship. Message "{studentName} can sign in now."
- **Notes / Edge Cases**: A blank guardian row (no name/email/phone/relationship filled) is silently dropped, not an error (`parseNewGuardianRows` filters rows where none of name/email/phone/relationshipTypeId is set).
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-013: Admin creates a Student, guardian row uses an email that already belongs to an existing Parent
- **Precondition**: An existing ACTIVE PARENT account exists with a `ParentProfile`.
- **Role**: ADMIN
- **Steps**: On the Create User form (role=Student), add a guardian row using that existing parent's email; submit.
- **Input Data**: newGuardianEmail = existing parent's email
- **Expected Outcome**: No duplicate account created — the existing `ParentProfile.id` is reused, and a new `ParentStudentLink` (upsert) is created (or updated) linking that parent to the new student.
- **Notes / Edge Cases**: If the matched email belongs to an account that is NOT a Parent (or a Parent without a ParentProfile), the submission fails with `{ [newGuardianEmail-<id>]: "That email belongs to an existing account that isn't a guardian." }`.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-014: Admin creates a user — duplicate email or NRIC clash
- **Precondition**: An account already exists with a given email or 12-digit NRIC.
- **Role**: ADMIN
- **Steps**: Fill the Create User form reusing an existing account's email (or NRIC), submit.
- **Input Data**: email = existing user's email; OR icNumber = existing user's icNumber
- **Expected Outcome**: `fail(..., { email: "An account already uses that email." })` or `{ icNumber: "An account already uses that NRIC." }`, whichever field actually clashed (checked via a single `OR` query so the correct field is called out, not a generic DB error).
- **Notes / Edge Cases**: A second-tier NRIC clash check also runs per new-guardian row (against `icNumber`) when creating a Student with new guardians.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-015: Admin creates a user — validation errors on Create User form
- **Role**: ADMIN
- **Steps**: Submit the Create User form with each bad value below.
- **Input Data / Expected error**:
  | Field | Bad value | Message |
  |---|---|---|
  | name | "A" | "Enter the person's full name." |
  | email | "bad-email" | "Enter a valid email." |
  | phone | "123" | "Enter a contact number." |
  | icNumber | "12345" (not 12 digits) | "An NRIC is 12 digits, no dashes." |
  | password | "short1" | "At least 8 characters." |
  | role=STUDENT, gradeLevelId | blank | "Choose the year group." |
  | role=PARENT, linkedStudentIds ticked but parentRelationshipTypeId blank | — | "Choose how this guardian is related to the children ticked." |
  | new guardian row: name | "A" | "Enter their full name." |
  | new guardian row: email | invalid, or duplicate of primary email, or duplicate of another guardian row in the same submit | "Enter a valid email." / "That email is already used elsewhere in this form." |
  | new guardian row: relationshipTypeId | blank | "Choose how they're related." |
- **Expected Outcome**: Form does not submit; each bad field shows its specific error; no partial data is written (validation happens before the transaction).
- **Notes / Edge Cases**: All field-level checks happen in `createUser` before the `prisma.$transaction` call — nothing is half-created on a validation failure.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-016: Admin creates a Tutor / Parent / Driver / Admin (staff) directly
- **Role**: ADMIN
- **Steps**: Repeat TC-AUTH-011 for role=TUTOR (fields: specialty, qualification, bio, hourlyRate — all optional), role=PARENT (occupation, employer optional; may tick existing students via `linkedStudentIds` + `parentRelationshipTypeId`), role=DRIVER (licenseNumber, licenseExpiry, vehiclePlate, vehicleModel optional; vehicleSeats defaults to 12 if not a valid positive number), role=ADMIN (title, department optional).
- **Input Data**: See above per role.
- **Expected Outcome**: User created `status="ACTIVE"` with the matching profile row (TutorProfile/ParentProfile/DriverProfile/AdminProfile) and role-specific fields saved.
- **Notes / Edge Cases**: For DRIVER, `vehicleSeats` silently falls back to 12 if the submitted value isn't a finite number > 0 — not a validation error.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-017: Login — Pending account cannot sign in
- **Precondition**: A PENDING user exists with a known password.
- **Role**: Anonymous
- **Steps**: Go to `/login`, enter the pending account's email + correct password, submit.
- **Input Data**: email/password of a PENDING account
- **Expected Outcome**: `fail("That email and password combination did not match an active account. If you registered recently, an admin still needs to approve it.")`. Not signed in.
- **Notes / Edge Cases**: `authorize()` in `lib/auth/auth.ts` returns `null` as soon as `user.status !== "ACTIVE"`, before even comparing the password.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-018: Login — Suspended account cannot sign in
- **Precondition**: A SUSPENDED user exists.
- **Role**: Anonymous
- **Steps**: Same as TC-AUTH-017 with a suspended account's credentials.
- **Expected Outcome**: Same vague failure message as TC-AUTH-017 (status check is identical for PENDING and SUSPENDED — both are `!== ACTIVE`).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-019: Login — Active account, correct credentials
- **Precondition**: An ACTIVE user exists with a known password.
- **Role**: Anonymous
- **Steps**: Go to `/login`, enter correct email + password, submit.
- **Expected Outcome**: Signed in, redirected to `/` (then to the role's home page, e.g. `/admin`, `/student`, `/tutor`, `/parent`, `/driver` per `HOME_FOR_ROLE`).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-020: Login — wrong password
- **Precondition**: An ACTIVE user exists.
- **Role**: Anonymous
- **Steps**: Enter a valid ACTIVE account's email with an incorrect password.
- **Expected Outcome**: Same vague failure message as TC-AUTH-017/018 — the app deliberately does not distinguish "wrong password" from "unknown email" or "not active".
- **Notes / Edge Cases**: Confirms the comment in `signInAction`: "Deliberately vague: don't reveal whether the email exists."
- **Improvement / Not Yet Built**: No rate-limiting or lockout on repeated failed login attempts was found in the auth code reviewed (`lib/actions/auth.ts`, `lib/auth/auth.ts`, `lib/auth/config.ts` were the files inspected for this).

### TC-AUTH-021: Login — unknown email
- **Precondition**: None.
- **Role**: Anonymous
- **Steps**: Enter an email that has never been registered.
- **Expected Outcome**: Same vague failure message.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-022: Login — empty fields
- **Role**: Anonymous
- **Steps**: Submit the login form with email or password blank.
- **Input Data**: email="" or password=""
- **Expected Outcome**: `credentialsSchema` fails client/server-side: "Enter a valid email address." / "Enter your password." Field-level errors shown, no sign-in attempt made.
- **Notes / Edge Cases**: `password: z.string().min(1, ...)` — any password with at least 1 character passes this schema layer; the "8 characters" rule only applies at registration/creation time, not at login (login only checks against the stored hash).
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-023: Logout
- **Precondition**: Signed in as any role.
- **Role**: Any
- **Steps**: Trigger `signOutAction` (typically a Sign Out button in the nav).
- **Expected Outcome**: Session cleared, redirected to `/login`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-024: Unauthenticated user hits a protected route → redirected to /login
- **Precondition**: Not signed in.
- **Role**: Anonymous
- **Steps**: Navigate directly to any protected route, e.g. `/admin`, `/student`, `/tutor/timetable`.
- **Expected Outcome**: `requireUser()` (via `requireRole`) redirects to `/login`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-025: Role-based redirect — a non-admin cannot reach /admin/* pages
- **Precondition**: Signed in as STUDENT (or TUTOR/PARENT/DRIVER).
- **Role**: STUDENT (repeat for TUTOR, PARENT, DRIVER)
- **Steps**: While signed in as a Student, navigate directly to `/admin/users` (or any `/admin/*` page).
- **Expected Outcome**: `requireRole(Role.ADMIN)` redirects to the caller's own home (`/student` for a Student, per `HOME_FOR_ROLE`), not to an error page.
- **Notes / Edge Cases**: Every admin page file reviewed calls `await requireRole(Role.ADMIN)` as its first line — this is enforced per-page, not just via a shared layout.
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-026: Server Action authorization — calling an admin-only action as a non-admin
- **Precondition**: Signed in as a non-admin role (e.g. STUDENT).
- **Role**: STUDENT
- **Steps**: Attempt to invoke an admin-only Server Action directly (e.g. `setUserStatus`, `createUser`, `reviewMCApplication`) while signed in as a non-admin — e.g. via a forged form submit or dev tools.
- **Expected Outcome**: `requireRoleForAction(Role.ADMIN)` throws `AuthorizationError` ("You do not have permission to do that.") rather than redirecting (a redirect can't propagate cleanly out of a Server Action).
- **Notes / Edge Cases**: This is the pattern behind "Section 6.2.7 — every Server Action and page checks role and resource ownership; the UI hiding a button is never the protection" (comment in `lib/auth/guards.ts`).
- **Improvement / Not Yet Built**: None identified.

### TC-AUTH-027: Password reset / forgot-password flow
- **Role**: Anonymous
- **Steps**: Look for a "Forgot password?" link on `/login`, or a `resetPassword`/`forgotPassword` action anywhere in `lib/actions/`.
- **Expected Outcome**: N/A
- **Notes / Edge Cases**: None found. No forgot-password link exists on `LoginForm.tsx`; no reset-password Server Action exists in `lib/actions/`. A user who forgets their password today has no self-service recovery — only an admin editing/creating a fresh account can help (no explicit "reset this user's password" admin action was found either — an admin can only create a *new* user with a new password, not overwrite an existing one's password from `/admin/users`).
- **Improvement / Not Yet Built**: No forgot-password / reset-password flow exists anywhere in the codebase reviewed (`lib/actions/auth.ts`, `lib/actions/user-admin.ts`, `lib/actions/admin.ts`, `app/(auth)/*`). No admin-side "reset this user's password" action exists either.

### TC-AUTH-028: Login as a Parent linked to a self-service-added guardian (PENDING) cannot sign in until approved
- **Precondition**: A Student has used "Add Guardian" (self-service, `addGuardian` in `lib/actions/user-admin.ts`) to add a new guardian by email, creating a PENDING Parent account.
- **Role**: The new guardian
- **Steps**: The new guardian tries to sign in with the email they gave the student and (since they don't yet know a password — it was randomly generated) any password, or waits for the admin to approve then use a password reset path.
- **Expected Outcome**: Sign-in is rejected while status is PENDING, same vague message. Only after an admin sets status to ACTIVE could the account be usable — but see TC-AUTH-027: there is no way for this guardian to ever learn/set a working password, since `addGuardian` generates a random password server-side (`bcrypt.hash(randomBytes(16).toString("hex"), 10)`) that is never surfaced to anyone.
- **Notes / Edge Cases**: This is a genuine practical gap worth flagging.
- **Improvement / Not Yet Built**: A guardian created via a student's self-service "Add Guardian" flow (`addGuardian`) gets a random, never-disclosed password and no password-reset flow exists — so even after admin approval this account has no known way to sign in. Confirm with the product owner whether this is intended to be paired with an out-of-band/manual password assignment by an admin.

---

# Section 2: Admin Module

## 2.1 Dashboard

### Workflow overview
`/admin` (`app/(admin)/admin/page.tsx`) is the landing page after an admin signs in — a read-only summary view. No test cases beyond confirming it loads and enforces `requireRole(Role.ADMIN)` were derived from dedicated action files, since the dashboard itself has no Server Actions of its own found in `lib/actions/`.

### Test Cases

#### TC-DASH-001: Admin dashboard loads and is admin-only
- **Precondition**: None.
- **Role**: ADMIN
- **Steps**: Sign in as admin, land on `/admin`.
- **Expected Outcome**: Dashboard renders without error.
- **Notes / Edge Cases**: Same role guard pattern as every other admin page — repeat TC-AUTH-025 against `/admin` itself for a non-admin role.
- **Improvement / Not Yet Built**: None identified.

## 2.2 Users

### Workflow overview
See Section 1's workflow overview — self-registration → PENDING → admin Approve/Suspend, and admin-direct Create User → ACTIVE immediately. All TC-AUTH-006 through TC-AUTH-016 above are the exhaustive test cases for this page; they are not repeated here to avoid duplication. Additionally, the Users list (`/admin/users`) supports filtering by Role (Students/Parents/Tutors/Drivers/Staff) and Status (Pending/Active/Suspended), and free-text search across name, email, phone.

### Test Cases

#### TC-USERS-001: Filter Users list by Role and Status
- **Precondition**: Users exist in multiple roles/statuses.
- **Role**: ADMIN
- **Steps**: On `/admin/users`, apply Role filter (e.g. Students) and/or Status filter (e.g. Pending); also try the "Awaiting Approval" / "Active" / "Suspended" `StatCard` shortcuts which link to `?status=X`.
- **Expected Outcome**: Table shows only rows matching the selected filter(s).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-USERS-002: Search Users by name, email, or phone
- **Role**: ADMIN
- **Steps**: Type a partial name/email/phone into the search box.
- **Expected Outcome**: Table narrows to matching rows.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-USERS-003: View a Tutor's User Detail page
- **Precondition**: A Tutor user exists with at least one class taught, one pending Teaching Request.
- **Role**: ADMIN
- **Steps**: From `/admin/users`, click into a Tutor row → `/admin/users/[userId]`.
- **Expected Outcome**: Shows Classes Taught, Students Enrolled, Hourly Rate stat cards; list of classes; pending Teaching Requests with a review form; Subjects Taught card; bio and qualification.
- **Notes / Edge Cases**: Approving a Teaching Request adds the subject to "Subjects Taught" immediately (per the card's own description text).
- **Improvement / Not Yet Built**: None identified.

#### TC-USERS-004: View a Parent's User Detail page
- **Role**: ADMIN
- **Steps**: Click into a Parent row.
- **Expected Outcome**: Shows Children Linked and Occupation stat cards, list of linked children with relationship and Emergency Contact badge where applicable, and employer if set.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-USERS-005: View a Driver's User Detail page
- **Role**: ADMIN
- **Steps**: Click into a Driver row.
- **Expected Outcome**: Shows On Duty/Off Duty badge, Routes Assigned, Students Reserved, Vehicle Seats stats; routes list; licence/vehicle details.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-USERS-006: View a Student's User Detail — redirects to Student Detail page
- **Role**: ADMIN
- **Steps**: Click into a Student row from `/admin/users`.
- **Expected Outcome**: `UserDetailPage` looks up the `StudentProfile.id` and redirects to `/admin/students/{studentProfileId}?from=users`, rather than rendering inline (students have their own dedicated detail page, keyed by StudentProfile id, not User id).
- **Notes / Edge Cases**: If somehow the StudentProfile record is missing for a STUDENT-role user, `notFound()` is thrown.
- **Improvement / Not Yet Built**: None identified.

## 2.3 Fees

### Workflow overview
`Admin picks students on /admin/fees/new > creates a monthly invoice (createInvoice) — amount is computed server-side from each student's actual active enrolments + transport, never typed in > invoice appears in "Invoices" as UNPAID > admin (or a scheduled sweep triggered by visiting the page / clicking Refresh Overdue) moves anything past its due date to OVERDUE via refreshOverdueInvoices > admin edits/marks an invoice PAID via updateInvoice, which recomputes subtotal/discount/tax/total from the submitted figures and settings' tax rate, and stamps paidAt > admin can log a payment reminder (sendPaymentReminder) which increments reminderCount and stamps lastRemindedAt — there is no email/SMS gateway in v1, this is a manual-call log only`.

### Test Cases

#### TC-FEES-001: Raise invoices for a batch of students — happy path
- **Precondition**: One or more students have active enrolments (and/or a transport reservation) with nonzero fees; none of them have an invoice yet for the target period.
- **Role**: ADMIN
- **Steps**:
  1. Go to `/admin/fees/new`.
  2. Tick one or more students.
  3. Choose a billing month (period) that is open — this month or one of the two before it (`isCreatablePeriod`).
  4. Choose (or accept default) due date — 30th of the billing month or later.
  5. Optionally set a flat discount amount and a note.
  6. Submit.
- **Input Data**: studentIds=[...], period="2026-08", dueDate="2026-08-30" (or later), discountAmount=0, note=""
- **Expected Outcome**: One `Invoice` per billable student created, numbered `INV-YYYYMM-0001` sequentially within the period; each invoice's lines are itemized per subject/transport charge; `createdById` = the admin. Message e.g. "3 invoices raised for 2026-08."
- **Notes / Edge Cases**: Invoice numbers are allocated in a loop (not `Promise.all`) specifically to avoid two invoices in the same batch getting the same number.
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-002: Raise invoices — no students selected
- **Role**: ADMIN
- **Steps**: On `/admin/fees/new`, submit with zero students ticked.
- **Expected Outcome**: `fail("Tick at least one student.", { studentIds: "Nobody selected." })`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-003: Raise invoices — invalid or closed billing period
- **Role**: ADMIN
- **Steps**: Submit with `period` missing/malformed (not `YYYY-MM`), or a period further back than 2 months prior to the current month.
- **Expected Outcome**: `fail("Choose a billing month.", ...)` for a malformed period, or `fail("That billing month is not open for new invoices.", { period: "Pick this month or one of the two before it." })` for one outside the creatable window (`isCreatablePeriod`).
- **Notes / Edge Cases**: The window is exactly "current month or one of the two before it" per the code comment/message.
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-004: Raise invoices — due date earlier than the 30th of the billing month
- **Role**: ADMIN
- **Steps**: Submit with a `dueDate` before `defaultDueDateForPeriod(period)` (the 30th of that month).
- **Expected Outcome**: `fail(..., { dueDate: "Cannot be earlier than the 30th of the billing month." })`.
- **Notes / Edge Cases**: The form only ever offers extending the due date further out — a shorter one arriving is treated as a stale/tampered submission.
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-005: Raise invoices — student already billed that period is skipped, not failed
- **Precondition**: One of the selected students already has an invoice for the chosen period.
- **Role**: ADMIN
- **Steps**: Select a mix of already-billed and not-yet-billed students for the same period, submit.
- **Expected Outcome**: Already-billed students are skipped (no duplicate invoice) and named in the result message, e.g. "2 invoices raised for 2026-08. Also skipped 1 already billed for 2026-08 — Jane Tan." Batch does not fail outright unless ALL selected students are skipped or have nothing to bill.
- **Notes / Edge Cases**: If every student picked is skipped, the whole action fails with "Every student picked already has an invoice for {period}. Edit those instead of raising a second one."
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-006: Raise invoices — student has nothing to bill
- **Precondition**: A selected student has no active enrolment and no transport reservation (subtotal would be 0 or negative).
- **Role**: ADMIN
- **Steps**: Select that student (alone, or mixed with billable students), submit.
- **Expected Outcome**: If alone: `fail("None of those students have anything to bill — no active enrolment and no transport booked.")`. If mixed with billable students: batch proceeds for the billable ones, and the zero-charge student is named in the result notes ("1 had nothing to bill — {name}").
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-007: Edit / mark an invoice Paid
- **Precondition**: An UNPAID (or PARTIAL/OVERDUE) invoice exists.
- **Role**: ADMIN
- **Steps**: Go to `/admin/fees/[invoiceId]`, change status to PAID (optionally editing amount/discount/note first), submit `updateInvoice`.
- **Input Data**: id=invoiceId, status="PAID", amount=(optional new subtotal), discountAmount=(optional), note=(optional)
- **Expected Outcome**: Whole bill is recomputed from the submitted amount/discount and the current service tax rate (from Settings, not the form) via `computeTotals`; `paidAt` is stamped `new Date()` if it wasn't already paid, and cleared to `null` if status is changed away from PAID.
- **Notes / Edge Cases**: Editing the amount alone recomputes tax on the new figure too — this specifically guards against a stale tax line after a manual amount correction (per the code comment).
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-008: Edit invoice — amount resulting in zero/negative subtotal is rejected
- **Role**: ADMIN
- **Steps**: Submit an amount/discount combination that makes `totals.subtotal <= 0`.
- **Expected Outcome**: `fail("Check the fields below.", { amount: "Enter the amount to bill." })`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-FEES-009: Send a payment reminder
- **Precondition**: An UNPAID/PARTIAL/OVERDUE invoice exists.
- **Role**: ADMIN
- **Steps**: On the invoice detail page, click the reminder button (`sendPaymentReminder`).
- **Expected Outcome**: `reminderCount` increments, `lastRemindedAt` is stamped. Message: "Reminder logged (N so far). Call or message the guardian using the number above." No email/SMS is actually sent — this is a manual-contact log only.
- **Notes / Edge Cases**: Reminding a PAID or CANCELLED invoice fails with "That invoice is settled — nothing to chase."
- **Improvement / Not Yet Built**: v1 deliberately has no live payment gateway or automated email/SMS reminder sender — confirmed by the code comment "Section 8: no live payment gateway in v1."

#### TC-FEES-010: Refresh Overdue Invoices
- **Precondition**: At least one UNPAID invoice has a `dueDate` in the past.
- **Role**: ADMIN
- **Steps**: On `/admin/fees`, click "Refresh Overdue" (`RefreshOverdueButton` → `refreshOverdueInvoices`).
- **Expected Outcome**: Every UNPAID invoice with `dueDate < now` becomes OVERDUE. Message "N invoices marked overdue." or "No invoices needed updating."
- **Notes / Edge Cases**: There is no scheduler in v1 — this sweep only runs when an admin manually triggers it, per the code comment.
- **Improvement / Not Yet Built**: No automatic/scheduled overdue sweep exists — it is manual-trigger only in v1.

#### TC-FEES-011: "Not Yet Billed" list and quick-bill shortcut
- **Role**: ADMIN
- **Steps**: On `/admin/fees`, change the "Not Yet Billed" period/Standard filter; observe the list of students with unbilled charges for that period; click "Bill Them Now".
- **Expected Outcome**: List shows every student with `subtotal > 0` and no invoice yet for the selected period (optionally filtered to one Standard/grade level); "Bill Them Now" links to `/admin/fees/new`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

## 2.4 MC Approvals

### Workflow overview
`Any of Student/Tutor/Driver/Parent(on behalf of a linked child)/Admin submits an MC application (submitMCApplication) with dateFrom/dateTo/reason (+dayPart FULL/AM/PM, +leaveTypeId for staff roles, +optional attachment) > status=PENDING > appears on /admin/mc Pending tab, oldest first > Admin reviewApplication (reviewMCApplication): APPROVED or REJECTED (+reviewNote, required ≥5 chars if REJECTED) > if APPROVED: overlapping ClassSessions for the applicant/child are auto-marked EXCUSED (excuseOverlappingSessions), staff leave balance is decremented (if within entitlement), and if the applicant is a TUTOR, MCCover rows are created for every affected session so an admin can assign a stand-in (createCoverForTutor) — approving a Tutor's leave is BLOCKED if any affected session has no replacement arranged yet, unless the admin explicitly ticks "approve anyway" (allowUncovered) > Admin can reopenMCApplication to put a decided one back to PENDING, reversing the leave-balance deduction and auto-excused attendance rows (but never touching attendance rows a human explicitly marked) > any PENDING application whose dateFrom has already passed is auto-rejected (autoRejectStaleRequests) whenever the /admin/mc page loads, since there is no scheduler in v1`.

Cover assignment is a secondary flow: `Admin assigns a cover tutor to an MCCover slot directly (assignCover), OR a Tutor volunteers via applyToCover (creates/updates an MCCoverRequest) > Admin reviewCoverRequest APPROVED assigns that tutor to the MCCover slot and auto-rejects every other pending volunteer for the same slot; REJECTED just declines that one volunteer`.

Leave entitlement is set separately: `Admin setLeaveEntitlement / setLeaveEntitlements sets a person's per-leave-type entitled days for the current year — cannot be set below days already used/approved`.

### Test Cases

#### TC-MC-001: Submit an MC application as a Student — happy path
- **Precondition**: Signed in as STUDENT.
- **Role**: STUDENT
- **Steps**: Fill dateFrom, dateTo (≥ dateFrom), reason (≥10 chars), optional attachment, submit.
- **Input Data**: dateFrom="2026-08-20", dateTo="2026-08-21", reason="Down with flu, doctor's note attached", dayPart="FULL"
- **Expected Outcome**: `MCApplication` created with `status="PENDING"`, `applicantRole="STUDENT"`. Message: "MC submitted. You'll see the decision here once an admin reviews it."
- **Notes / Edge Cases**: `mcApplicationSchema` requires `dateTo >= dateFrom` and `reason` min 10 chars. `leaveTypeId` is NOT required/used for students (only for TUTOR/DRIVER/ADMIN — "isStaff").
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-002: Submit an MC on behalf of a child as a Parent
- **Precondition**: Parent is linked to at least one child via `ParentStudentLink`.
- **Role**: PARENT
- **Steps**: Fill the form, select `onBehalfOfStudentId` = a linked child, submit.
- **Expected Outcome**: Created successfully; `assertCanAccessStudent` verifies the link exists.
- **Notes / Edge Cases**: A Parent submitting with NO `onBehalfOfStudentId` fails: "Choose which child this MC is for." A Parent selecting a student they are NOT linked to fails via `AuthorizationError` from `assertCanAccessStudent`.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-003: Submit an MC as staff (Tutor/Driver/Admin) — leave type required
- **Role**: TUTOR (repeat for DRIVER, ADMIN)
- **Steps**: Fill the form without selecting a Leave Type, submit; then again with a Leave Type.
- **Expected Outcome**: Without leaveTypeId: `fail("Choose which leave this comes out of.", { leaveTypeId: "Pick a leave type." })`. With a valid, active leaveTypeId: succeeds. With an inactive/unknown leaveTypeId: `fail("That leave type is not available.", { leaveTypeId: "Pick one from the list." })`.
- **Notes / Edge Cases**: Leave type is validated against `LeaveType.isActive`.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-004: Submit MC — validation errors
- **Role**: Any allowed role
- **Steps**: Submit with dateTo < dateFrom, or reason under 10 chars.
- **Expected Outcome**: `dateTo < dateFrom` → "The end date cannot be before the start date." (on dateTo field). Short reason → "Give at least a short reason — the admin needs it to decide."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-005: Submit MC with an attachment — invalid file rejected
- **Role**: Any allowed role
- **Steps**: Attach a file that fails `checkMCUpload` (e.g. wrong type or too large — exact limits live in `lib/uploads.ts`, not reviewed in this pass).
- **Expected Outcome**: `fail("Check the fields below.", { attachment: <upload error message> })`.
- **Notes / Edge Cases**: Uploading is optional — omitting a file entirely is valid.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-006: Admin approves a Student/Parent-filed MC — attendance auto-excused
- **Precondition**: A PENDING MC application from/for a Student exists, overlapping at least one ClassSession the student is actively enrolled in.
- **Role**: ADMIN
- **Steps**: On `/admin/mc` Pending tab, open the application, choose Approve (optionally add reviewNote), submit `reviewMCApplication`.
- **Expected Outcome**: `status="APPROVED"`, `reviewedById`/`reviewedAt` stamped. Every overlapping ClassSession's Attendance row for that student is upserted to `EXCUSED` with note "Auto-excused by approved MC." — UNLESS a human already marked that same session/student (any row with a non-null `markedById` is left untouched). Message: "Approved. Overlapping classes are now marked excused."
- **Notes / Edge Cases**: Fees are NEVER prorated/adjusted by an MC approval (explicit business rule, "6.2.2" per comment).
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-007: Admin rejects an MC — reviewNote required
- **Role**: ADMIN
- **Steps**: Choose Reject with no reviewNote (or one under 5 chars), submit; then again with a valid note.
- **Expected Outcome**: Without a sufficient note: `fail("Say why this is being rejected.", { reviewNote: "The applicant sees this — give them a reason." })`. With ≥5 chars: `status="REJECTED"`, message "Rejected."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-008: Admin approves a Tutor's leave — blocked by uncovered classes
- **Precondition**: A PENDING MC application from a TUTOR overlaps at least one ClassSession that has no non-rejected `ReplacementClassRequest` raised against it.
- **Role**: ADMIN
- **Steps**: Attempt Approve without ticking "approve anyway" (allowUncovered).
- **Expected Outcome**: `fail("N class(es) in that window have no replacement arranged. Ask the tutor to raise one, or tick 'approve anyway' and assign cover yourself.", { allowUncovered: ... })`. No approval happens.
- **Notes / Edge Cases**: A replacement request that is PENDING or APPROVED counts as "arranged"; only REJECTED (or none at all) counts as uncovered.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-009: Admin approves a Tutor's leave with "approve anyway" ticked
- **Precondition**: Same setup as TC-MC-008.
- **Role**: ADMIN
- **Steps**: Approve with `allowUncovered=on`.
- **Expected Outcome**: Approval proceeds despite uncovered sessions; `MCCover` rows are created (unassigned) for every affected session (`createCoverForTutor`), visible for cover assignment.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-010: Admin approves staff leave — leave balance deducted, insufficient balance blocked
- **Precondition**: Staff applicant has (or lacks) a `LeaveBalance` row for the relevant leave type/year.
- **Role**: ADMIN
- **Steps**: Approve an MC tied to a `leaveTypeId`.
- **Expected Outcome**: If `hasEnoughLeave` check passes (balance sufficient, or leave type allows it with no balance row per business rule in `lib/leave/rules.ts`), `LeaveBalance.used` is incremented by the working days consumed (half-days included per `dayPart`). If insufficient, `fail(check.reason!)` and nothing is written.
- **Notes / Edge Cases**: The exact entitlement math lives in `lib/leave/rules.ts` (`hasEnoughLeave`, `workingDaysBetween`) — not reviewed line-by-line in this pass; test against real leave type configs.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-011: Admin reopens a decided MC application
- **Precondition**: An APPROVED or REJECTED MC application exists.
- **Role**: ADMIN
- **Steps**: Click "Reopen" on a decided application.
- **Expected Outcome**: `status` reset to PENDING; any leave-balance deduction from the approval is reversed (`used` decremented); auto-excused attendance rows (`note = "Auto-excused by approved MC."`, `markedById: null`) within the leave window are deleted (human-marked rows untouched); associated `MCCover` rows are deleted; `autoRejected` reset to false.
- **Notes / Edge Cases**: Reopening a PENDING application fails: "That application is already pending."
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-012: Auto-reject stale pending MC applications
- **Precondition**: A PENDING application's `dateFrom` is in the past (stale per `isStale`).
- **Role**: ADMIN (triggered automatically by visiting `/admin/mc`)
- **Steps**: Load `/admin/mc`.
- **Expected Outcome**: Any qualifying stale application is auto-set to `status="REJECTED"`, `autoRejected=true`, `reviewNote="Automatically rejected: the requested date passed before this was reviewed."` A banner shows "N request(s) were closed automatically" and directs the admin to the Rejected tab, where it can still be reopened.
- **Notes / Edge Cases**: There is no background scheduler — this only runs on page load, per explicit code comment.
- **Improvement / Not Yet Built**: This is a page-load-triggered sweep, not a true scheduled job — an application filed and left completely unvisited would not auto-reject until an admin next opens the MC page.

#### TC-MC-013: Admin assigns cover directly to a tutor
- **Precondition**: An `MCCover` slot exists (unassigned) from an approved tutor leave.
- **Role**: ADMIN
- **Steps**: On `/admin/mc/cover`, pick a cover tutor for a slot, submit `assignCover`.
- **Expected Outcome**: `coverTutorId`, `assignedById`, `assignedAt` set. Message: "Cover assigned. The class has somebody in front of it."
- **Notes / Edge Cases**: Assigning the same tutor who is away fails: "That is the tutor who is away." A tutor already teaching a clashing class at that day/time fails: "They already teach {subject} at that time. Pick somebody else." Submitting a blank `coverTutorId` CLEARS the assignment instead of erroring: "Cover cleared. The class still needs somebody."
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-014: Tutor volunteers to cover a class
- **Precondition**: An unassigned `MCCover` slot exists, not for the volunteering tutor's own leave.
- **Role**: TUTOR
- **Steps**: On the tutor's Cover screen, apply to a listed open slot with an optional note.
- **Expected Outcome**: `MCCoverRequest` upserted with `status="PENDING"`. Message: "Applied. An admin will confirm before the class."
- **Notes / Edge Cases**: Already-assigned slot: "Somebody has already been assigned to that class." Own leave: "That is your own leave — you cannot cover it." Own schedule clash at that day/time: "You already teach a class at that time. Check your own timetable first." Re-applying after previously withdrawing is allowed (upsert resets status to PENDING).
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-015: Tutor withdraws their own cover request
- **Role**: TUTOR
- **Steps**: Withdraw a still-PENDING `MCCoverRequest` of your own.
- **Expected Outcome**: Deleted. Message: "Application withdrawn."
- **Notes / Edge Cases**: A request that's already been decided (not PENDING), or belongs to someone else, cannot be withdrawn — `deleteMany` scoped by `id + status:PENDING + tutor:{userId}` returns count 0 → "That application has already been decided."
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-016: Admin reviews a cover volunteer request — approve
- **Precondition**: A PENDING `MCCoverRequest` exists; multiple tutors may have volunteered for the same slot.
- **Role**: ADMIN
- **Steps**: Approve one volunteer for a slot.
- **Expected Outcome**: That request → APPROVED, and the `MCCover` slot's `coverTutorId` is set to that tutor. In the SAME transaction, every OTHER still-PENDING request for the same `coverId` is auto-REJECTED with `reviewNote: "Another tutor was assigned to this class."` Message: "{name} is covering that class."
- **Notes / Edge Cases**: If the slot was already filled by the time of approval (race condition), fails: "Somebody is already covering that class."
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-017: Admin reviews a cover volunteer request — reject
- **Role**: ADMIN
- **Steps**: Reject a PENDING `MCCoverRequest` (optional reviewNote).
- **Expected Outcome**: That request → REJECTED. Message: "{name} was not assigned."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-018: Admin sets leave entitlement for one leave type
- **Role**: ADMIN
- **Steps**: On `/admin/mc/leave`, set a person's entitled days for a leave type for the current year.
- **Input Data**: entitled=14 (must be 0–365)
- **Expected Outcome**: `LeaveBalance` upserted for `(userId, leaveTypeId, currentYear)`.
- **Notes / Edge Cases**: Out-of-range (e.g. -1 or 400) → "Enter a number of days between 0 and 365." Setting below the days already `used` → "N days are already approved, so the entitlement cannot go below that."
- **Improvement / Not Yet Built**: None identified.

#### TC-MC-019: Admin sets ALL leave-type entitlements for one person in one submit
- **Role**: ADMIN
- **Steps**: Use `setLeaveEntitlements` to save every leave type row for a person at once (`EntitlementRow.tsx`).
- **Expected Outcome**: Transaction upserts all rows together. Same 0–365 and "cannot go below used" rules apply per leave type; a single bad row fails the whole submit (no partial save).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

## 2.5 Classes

### Workflow overview
Classes (`CourseOffering`) are actually created/edited from the Tutor's own timetable screen or by an Admin acting on a tutor's behalf (`saveCourseOffering` in `lib/actions/timetable.ts`, role TUTOR or ADMIN) — `/admin/classes` itself is a read-only oversight dashboard (stat cards + charts + a card grid linking into each class's roster), matching the code comment "Tutors create classes from their own timetable." Admin-side class-related actions covered here are the ones actually initiated from admin screens: viewing a roster, archiving/deleting from admin context if reachable, and the class-level Generate Sessions batch job.

`Tutor/Admin fills subject, day, start/end time, capacity, room, fee > saveCourseOffering validates: center hours 08:00–22:00, not Sunday, end>start, no tutor double-booking (same day/time overlap), no room double-booking (same day/time), and (for a Tutor) they must be pre-approved to teach that subject > CourseOffering created/updated > generateSessionsForWeek later materializes dated ClassSession rows for N weeks ahead, idempotently`.

### Test Cases

#### TC-CLASSES-001: Admin views Classes oversight dashboard
- **Role**: ADMIN
- **Steps**: Load `/admin/classes`.
- **Expected Outcome**: Stat cards (Classes count, Largest Class, Busiest Day, Busiest Time), Student Places by Day/Start Time charts, Seat Utilisation bar, and a grid of class cards linking to `/admin/classes/[id]` (roster).
- **Notes / Edge Cases**: With zero classes, all stats show "—"/0 and an EmptyState is shown for the card grid.
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-002: Admin (or Tutor) creates a class — happy path
- **Precondition**: A subject exists, the acting tutor is approved to teach it (or acting user is ADMIN, who must additionally pick which tutor it belongs to).
- **Role**: ADMIN or TUTOR
- **Steps**: Fill subjectId, dayOfWeek (1–6, not Sunday=0), startTime ≥ "08:00", endTime ≤ "22:00" and > startTime, capacity (1–100), room (optional), feePerTerm (≥0); if ADMIN, also select tutorId. Submit `saveCourseOffering`.
- **Input Data**: subjectId=<id>, dayOfWeek=2 (Tuesday), startTime="14:00", endTime="15:30", capacity=20, room="Room A", feePerTerm=350
- **Expected Outcome**: `CourseOffering` created. Message: "Class created."
- **Notes / Edge Cases**: `courseOfferingSchema` (`lib/validation/schemas.ts`) enforces all the numeric/time bounds listed above, plus `dayOfWeek !== 0` ("The center is closed on Sundays.").
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-003: Create class — Sunday rejected
- **Steps**: Submit with `dayOfWeek=0`.
- **Expected Outcome**: "The center is closed on Sundays." (field: dayOfWeek)
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-004: Create class — outside center hours rejected
- **Steps**: Submit with `startTime="07:30"` or `endTime="22:30"`.
- **Expected Outcome**: "The center opens at 8:00AM." / "The center closes at 10:00PM."
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-005: Create class — end time not after start time
- **Steps**: Submit with `endTime <= startTime`.
- **Expected Outcome**: "The class must end after it starts."
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-006: Create class — tutor double-booked (time clash)
- **Precondition**: The target tutor already has a class on the same day overlapping the requested time.
- **Steps**: Submit an overlapping slot for the same tutor.
- **Expected Outcome**: `fail("That slot clashes with {subject} ({gradeLevel}), which is already scheduled at the same time. Pick a different day or time.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-007: Create class — room double-booked
- **Precondition**: Another (non-archived) class uses the same room on an overlapping day/time.
- **Steps**: Submit with that room selected.
- **Expected Outcome**: `fail("{room} is already booked for {subject} ({tutorName}) at that time. Pick a different room or time.")`.
- **Notes / Edge Cases**: Room clash check excludes archived offerings (`archivedAt: null`).
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-008: Tutor creates a class for a subject they are not approved to teach
- **Role**: TUTOR
- **Steps**: Submit a subject the tutor has no `TutorSubject` approval for.
- **Expected Outcome**: `fail("You are not approved to teach that subject yet.")`.
- **Notes / Edge Cases**: Editing an EXISTING class without changing its subject is exempt from this re-check ("a later revoke should not lock a tutor out of editing the room or time on an existing class").
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-009: Admin creates a class without selecting a tutor
- **Role**: ADMIN
- **Steps**: Submit a new class with no `tutorId`.
- **Expected Outcome**: `fail("Choose which tutor teaches this class.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-010: Delete a class with active enrolments blocked
- **Precondition**: A class has ≥1 ACTIVE enrolment.
- **Role**: ADMIN or the owning TUTOR
- **Steps**: Attempt `deleteCourseOffering`.
- **Expected Outcome**: `fail("N student(s) are still enrolled. Drop them first, or ask an admin to move them.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-011: Archive / unarchive a class
- **Role**: ADMIN or owning TUTOR
- **Steps**: Archive a class no longer taught; then unarchive it.
- **Expected Outcome**: `archivedAt` set/cleared respectively. Archived classes drop off the live timetable/room-clash checks but keep history.
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-012: Generate class sessions for the week(s) ahead
- **Role**: ADMIN or TUTOR
- **Steps**: Trigger `generateSessionsForWeek` with a `weeks` count (e.g. via `GenerateSessionsForm.tsx` on `/admin`).
- **Expected Outcome**: A `ClassSession` row is created per `(offering, date)` for each offering across the requested number of weeks, skipping any date that already has a session (idempotent — the unique constraint on `(courseOfferingId, date)` absorbs re-runs). Message reports how many were actually created, or "All sessions for that window already exist."
- **Notes / Edge Cases**: This iterates over EVERY offering in the system, not a filtered subset.
- **Improvement / Not Yet Built**: None identified.

#### TC-CLASSES-013: View a class roster
- **Role**: ADMIN
- **Steps**: Open `/admin/classes/[id]`.
- **Expected Outcome**: Roster table of enrolled students for that offering renders (`RosterTable.tsx`).
- **Improvement / Not Yet Built**: None identified.

## 2.6 Enrolments

### Workflow overview
`/admin/enrolments` is drill-down oversight: Admin picks a Standard (Grade Level) tab > a Subject > a Class Time (offering) > sees the enrolled students for that exact slot, or for the whole Standard if no subject/time chosen yet. Actual moves are done via `adminSetEnrolment` (single student in/out of one class — capacity NOT enforced, since an admin is usually resolving a problem the automatic checks caused) or the batch flow at `/admin/enrolments/new` (`adminEnrolStudents` — puts a whole group of students into one class at once; capacity is reported in the result message, not blocked; every student MUST belong to that class's year group or the whole batch is refused).

### Test Cases

#### TC-ENROL-001: Browse enrolments by Standard / Subject / Class Time
- **Role**: ADMIN
- **Steps**: On `/admin/enrolments`, switch the Standard tab, then pick a Subject, then a Class Time.
- **Expected Outcome**: Stat cards (Active Enrolments, Students, Seats Free) and the Enrolled Students table update to match the drilled-down scope.
- **Improvement / Not Yet Built**: None identified.

#### TC-ENROL-002: Admin moves a single student into a class
- **Role**: ADMIN
- **Steps**: Use `adminSetEnrolment` with `action` other than "DROP" for a given studentId/courseOfferingId.
- **Expected Outcome**: `Enrolment` upserted to `status="ACTIVE"`. Message: "Student added to the class."
- **Notes / Edge Cases**: No capacity check here — an admin can knowingly over-fill a class this way.
- **Improvement / Not Yet Built**: None identified.

#### TC-ENROL-003: Admin drops a single student from a class
- **Role**: ADMIN
- **Steps**: Use `adminSetEnrolment` with `action="DROP"`.
- **Expected Outcome**: Matching `Enrolment` rows updated to `status="DROPPED"`. Message: "Student removed from the class."
- **Improvement / Not Yet Built**: None identified.

#### TC-ENROL-004: Admin batch-enrols multiple students into one class — happy path
- **Precondition**: Students selected are all in the class's own year group (Grade Level).
- **Role**: ADMIN
- **Steps**: On `/admin/enrolments/new`, pick a class time, tick several eligible students, submit `adminEnrolStudents`.
- **Expected Outcome**: Every eligible ticked student's `Enrolment` is upserted ACTIVE (re-adding someone who previously dropped reactivates their same row, preserving attendance/homework history rather than creating a new one). Message reports count added, and flags if the class is now over capacity, e.g. "5 added to Chemistry F4. The class is now 2 over its capacity of 20."
- **Notes / Edge Cases**: Capacity is informational only — never blocks the batch.
- **Improvement / Not Yet Built**: None identified.

#### TC-ENROL-005: Batch enrol — no class or no students selected
- **Role**: ADMIN
- **Steps**: Submit with `courseOfferingId` blank, or with zero `studentIds`.
- **Expected Outcome**: "Choose a class time first." / `fail("Tick at least one student.", { studentIds: "Nobody selected." })`.
- **Improvement / Not Yet Built**: None identified.

#### TC-ENROL-006: Batch enrol — student outside the class's year group rejected
- **Precondition**: At least one ticked student's `gradeLevelId` does not match the target offering's subject's `gradeLevelId`.
- **Role**: ADMIN
- **Steps**: Submit a mixed selection including an ineligible student.
- **Expected Outcome**: Whole batch refused: "Some of those students are not in this year group. Reload the page and try again." No enrolments written (fails before the transaction).
- **Notes / Edge Cases**: This re-validates server-side even though the picker UI is expected to only offer eligible students — guards against a stale tab/tampered submission.
- **Improvement / Not Yet Built**: None identified.

## 2.7 Class Changes

### Workflow overview
`Student requests a move to a different SLOT of the SAME subject they're already enrolled in (requestClassChange) — reason required, target must be same subjectId, must have a free seat, no duplicate pending request already open for that same "from" class > status=PENDING > appears on /admin/class-changes Pending tab (filterable by Standard/Subject) > Admin reviewClassChange APPROVED re-checks capacity and the student's timetable for clashes at approval time (both could have changed since filing) — if clear, the old enrolment is DROPPED and the new one is made/kept ACTIVE, in one transaction > REJECTED simply marks the request rejected, nothing moves`. A decision can never be changed after the fact — the student must file a new request.

### Test Cases

#### TC-CHANGE-001: Student requests a class change — happy path
- **Precondition**: Student is ACTIVELY enrolled in `fromCourseOfferingId`; `toCourseOfferingId` is a DIFFERENT offering of the SAME subject with a free seat; no existing PENDING request for the same `from` class.
- **Role**: STUDENT
- **Steps**: Fill from-class, to-class, reason, submit `requestClassChange`.
- **Input Data**: reason="Prefer the 4pm slot due to a schedule clash with tuition elsewhere."
- **Expected Outcome**: `ClassChangeRequest` created, `status="PENDING"`. Message: "Change requested. An admin reviews it against your timetable before anything moves."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-002: Request class change — not currently enrolled in "from" class
- **Steps**: Submit with a `fromCourseOfferingId` the student is not actively enrolled in.
- **Expected Outcome**: "You are not currently enrolled in that class."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-003: Request class change — different subject rejected
- **Steps**: Submit a `toCourseOfferingId` of a different subject than the "from" class.
- **Expected Outcome**: "Change Class only moves you within the same subject."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-004: Request class change — same class picked as target
- **Steps**: Submit with `toCourseOfferingId === fromCourseOfferingId`.
- **Expected Outcome**: "That is the class you are already in."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-005: Request class change — target full
- **Precondition**: `toCourseOffering` active enrolment count ≥ capacity.
- **Expected Outcome**: "{subject} is full at that time."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-006: Request class change — duplicate pending request blocked
- **Precondition**: A PENDING `ClassChangeRequest` already exists for the same student + same `fromCourseOfferingId`.
- **Expected Outcome**: "You already have a change request awaiting review for this class."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-007: Request class change — reason required
- **Steps**: Submit blank reason.
- **Expected Outcome**: "Say why you'd like to change." (field: reason)
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-008: Admin approves a class change
- **Precondition**: A PENDING `ClassChangeRequest` exists; the target offering still has room and doesn't clash with the student's current timetable.
- **Role**: ADMIN
- **Steps**: On `/admin/class-changes` Pending tab, Approve the request.
- **Expected Outcome**: In one transaction: original enrolment → `status="DROPPED"` with `dropReason` set to "Changed to {subject} at the approved new time."; target enrolment upserted to ACTIVE; request → `status="APPROVED"`. Message: "Approved. The student's enrolment has moved to the new slot."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-009: Admin approves a class change — target became full since filing
- **Precondition**: Target offering filled up after the request was filed but before review.
- **Role**: ADMIN
- **Expected Outcome**: `fail("{subject} is now full at that time. Ask the student to pick another slot.")` — re-checked at approval time, not trusted from when the request was filed.
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-010: Admin approves a class change — new timetable clash discovered at approval
- **Precondition**: Student picked up another active enrolment overlapping the target slot's time after filing this request.
- **Role**: ADMIN
- **Expected Outcome**: `fail("That slot now clashes with {subject}, already on the student's timetable.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-011: Admin rejects a class change
- **Role**: ADMIN
- **Steps**: Reject a PENDING request.
- **Expected Outcome**: `status="REJECTED"`. Message: "Request rejected." Nothing moves.
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-012: Reviewing an already-decided request is blocked
- **Role**: ADMIN
- **Steps**: Attempt to review a request that is already APPROVED/REJECTED.
- **Expected Outcome**: "That request has already been reviewed."
- **Improvement / Not Yet Built**: None identified.

#### TC-CHANGE-013: Filter Class Changes by Standard / Subject / tab
- **Role**: ADMIN
- **Steps**: Use the Pending/Approved/Rejected tabs and the Standard/Subject filters on `/admin/class-changes`.
- **Expected Outcome**: List and stat-card counts update per filter.
- **Improvement / Not Yet Built**: None identified.

## 2.8 Replacements

### Workflow overview
`Tutor (for their own class), Student (enrolled in the class), or Admin requests a replacement for a whole ClassSession — proposed date must be a working day (not Sunday, not a Holiday), proposed end>start; only ONE pending request allowed per original session > status=PENDING > Admin reviewReplacementRequest: REJECTED just declines it; APPROVED re-validates the date is still a working day/non-holiday, checks no session already exists for that offering on that date, checks the tutor isn't double-booked and the room isn't double-booked at that time across ALL classes (not just this one) — if clear, the original ClassSession is CANCELLED and a new ClassSession is created linked via replacementForSessionId, in one transaction; any OTHER still-pending replacement request wanting the same tutor/room at an overlapping time on the same date is auto-rejected in the same transaction`.

### Test Cases

#### TC-REPL-001: Tutor requests a replacement for their own class — happy path
- **Precondition**: Tutor owns the `originalSessionId`'s offering; no other PENDING replacement already exists for that session; proposed date is not a Sunday and not a Holiday.
- **Role**: TUTOR
- **Steps**: Fill originalSessionId, proposedDate, proposedStartTime, proposedEndTime, optional proposedRoom/reason, submit `requestReplacement`.
- **Expected Outcome**: `ReplacementClassRequest` created, `status="PENDING"`. Message: "Replacement requested. An admin will review it."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-002: Student requests a replacement for a class they're enrolled in
- **Precondition**: Student actively enrolled in the session's offering.
- **Role**: STUDENT
- **Expected Outcome**: Succeeds, same as TC-REPL-001.
- **Notes / Edge Cases**: A student requesting for a class NOT on their timetable fails: "That class is not on your timetable."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-003: Request replacement — proposed date is Sunday or a Holiday
- **Steps**: Submit `proposedDate` falling on a Sunday, or a date matching a `Holiday` row.
- **Expected Outcome**: "The center is closed on Sundays. Pick a different date." / "The center is closed for {holiday label} that day. Pick a different date." (field: proposedDate)
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-004: Request replacement — end time not after start time
- **Expected Outcome**: "The replacement must end after it starts."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-005: Request replacement — duplicate pending request for same session blocked
- **Precondition**: A PENDING request already exists for that `originalSessionId`.
- **Expected Outcome**: "A replacement request for that class is already awaiting approval."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-006: Tutor requests replacement for a class they don't own
- **Role**: TUTOR
- **Steps**: Submit an `originalSessionId` belonging to another tutor's offering.
- **Expected Outcome**: `assertOwnsOffering` throws `AuthorizationError`.
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-007: Admin approves a replacement — happy path
- **Precondition**: PENDING request; proposed date/time free of clashes for that tutor and room; no session already exists for that offering on that date.
- **Role**: ADMIN
- **Steps**: On `/admin/replacements` Pending tab, Approve.
- **Expected Outcome**: Original session → `status="CANCELLED"`; a new `ClassSession` created with `replacementForSessionId` set, room = proposed room or falls back to the offering's usual room. Message: "Approved. The replacement class is on the timetable and enrolled students will see it." (or the variant mentioning auto-rejected competitors — see TC-REPL-012.)
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-008: Admin approves — date became a holiday/Sunday since filing
- **Expected Outcome**: "The center is closed on Sundays. Ask for a different date." / "The center is closed for {holiday}. Ask for a different date." Re-validated at approval time.
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-009: Admin approves — offering already has a session on that date
- **Precondition**: A `ClassSession` for the same offering + that exact date already exists.
- **Expected Outcome**: "That class already has a session on the proposed date. Ask for a different date."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-010: Admin approves — tutor double-booked at proposed time
- **Precondition**: The tutor teaches another (non-cancelled) session overlapping the proposed date/time.
- **Expected Outcome**: "{tutorName} already teaches {subject} at that time on the proposed date. Pick a different time."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-011: Admin approves — room double-booked at proposed time
- **Precondition**: The chosen room (proposed room or the offering's usual room) is already booked by another class at an overlapping time on that date.
- **Expected Outcome**: "{room} is already booked for {subject} at that time on the proposed date. Pick a different room or time."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-012: Admin approves — competing pending requests auto-rejected
- **Precondition**: Two or more PENDING replacement requests want the same tutor or room at an overlapping time/date; admin approves one of them first.
- **Role**: ADMIN
- **Expected Outcome**: The approved request proceeds as normal; every OTHER PENDING request matching that tutor/room + overlapping time + same date is auto-set to REJECTED with `reviewNote: "Auto-rejected: the tutor or room was booked by another approved replacement for that time."` Message mentions "N competing request(s) ... were auto-rejected."
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-013: Admin rejects a replacement request
- **Role**: ADMIN
- **Steps**: Reject a PENDING request.
- **Expected Outcome**: `status="REJECTED"`. Message: "Request rejected." Original session untouched.
- **Improvement / Not Yet Built**: None identified.

#### TC-REPL-014: Filter Replacements by Standard / Tutor / tab
- **Role**: ADMIN
- **Steps**: Use tabs and filters on `/admin/replacements`.
- **Expected Outcome**: List and counts update accordingly.
- **Improvement / Not Yet Built**: None identified.

## 2.9 Reschedule Requests (Session Replacements)

### Workflow overview
Distinct from "Replacements" above — this is a one-time makeup for a SINGLE student attending a DIFFERENT already-scheduled session, not a structural move of the whole class. `Student requests to attend a substitute session instead of their own scheduled one (requestSessionReplacement) — the candidate substitute list is server-derived (same subject/tutor preference, makeup window, clash/seat filtering) via getReschedulableSession, and the chosen substitute must be one of those exact candidates > status=PENDING > Admin reviewSessionReplacement APPROVED/REJECTED — approving books the seat but does NOT move or cancel either session; the missed original class stays "Absent" in the register unless the student is later actually marked present at the substitute session (handled elsewhere, in attendance marking)`.

### Test Cases

#### TC-RESCHED-001: Student requests a session replacement (reschedule) — happy path
- **Precondition**: Student has a class on their timetable they'll miss; a valid substitute session exists per `getReschedulableSession`.
- **Role**: STUDENT
- **Steps**: Pick original session, pick substitute (from the server-approved candidate list), give a reason, submit `requestSessionReplacement`.
- **Expected Outcome**: `SessionReplacementRequest` created, `status="PENDING"`. Message: "Replacement requested. An admin reviews it before it's confirmed."
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-002: Request session replacement — original session not on student's timetable
- **Expected Outcome**: "That class is not on your timetable." (`getReschedulableSession` returns null)
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-003: Request session replacement — substitute equals original
- **Expected Outcome**: "Pick a different session from your own."
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-004: Request session replacement — substitute not a valid candidate (stale/tampered)
- **Steps**: Submit a `substituteSessionId` not present in the server-recomputed candidate list.
- **Expected Outcome**: "That session is no longer available."
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-005: Request session replacement — reason required
- **Expected Outcome**: "Say why you need a replacement." (field: reason)
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-006: Request session replacement — duplicate pending request blocked
- **Precondition**: A PENDING request already exists for the same student + `originalSessionId`.
- **Expected Outcome**: "A replacement request for that class is already awaiting approval."
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-007: Admin approves a session replacement
- **Role**: ADMIN
- **Steps**: On `/admin/session-replacements` Pending tab, Approve.
- **Expected Outcome**: `status="APPROVED"`. Message: "Replacement approved." Neither session is modified structurally — attendance credit only happens when the student is actually marked present at the substitute session elsewhere in the system.
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-008: Admin rejects a session replacement
- **Role**: ADMIN
- **Steps**: Reject.
- **Expected Outcome**: `status="REJECTED"`. Message: "Replacement rejected."
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-009: Reviewing an already-decided reschedule request is blocked
- **Expected Outcome**: "That request has already been reviewed."
- **Improvement / Not Yet Built**: None identified.

#### TC-RESCHED-010: Filter Reschedule Requests by Standard / Tutor / tab
- **Role**: ADMIN
- **Steps**: Use tabs and filters on `/admin/session-replacements`.
- **Expected Outcome**: List and counts update accordingly.
- **Improvement / Not Yet Built**: None identified.

## 2.10 Transport

### Workflow overview
`Student/Parent/Admin books a route reservation (createReservation) — pickup time must fall within the route's driver pickup window (if set); a student can only be ACTIVE on ONE route at a time; seat capacity is enforced with a row lock (SELECT...FOR UPDATE) to prevent a race on the last seat > Admin can reassignReservationRoute (move a student to a different route, e.g. driver emergency) or updatePickupTime (student/parent self-service, locked within REARRANGE_LOCK_MINUTES of pickup unless admin) or cancelReservation (locked the same way for non-admins) > Admin manages Routes (saveRoute/deleteRoom-analog) and reviews driver-submitted requestRouteChange via reviewRouteChange (approve moves the driver onto the new route, taking them off their old one in the same transaction) > Drivers separately manage their own setDriverAvailability, setDutyStatus (on/off duty, clears location on going off duty), pingDriverLocation (foreground-only, 24h TTL), and markPickupDrop (one pickup/drop/no-show per student per day, mutually exclusive with each other for the same day)`.

### Test Cases

#### TC-TRANSPORT-001: Create a transport reservation — happy path
- **Precondition**: A route exists with an assigned driver and seats available; requested pickup time (if the route has a pickup window) falls inside it; student has no other ACTIVE reservation.
- **Role**: STUDENT / PARENT / ADMIN
- **Steps**: Choose route, pickup address (≥6 chars), pickup time, submit `createReservation`.
- **Expected Outcome**: `TransportReservation` upserted `status="ACTIVE"`. Message: "Transport reserved on {route}."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-002: Create reservation — pickup time outside the route's pickup window
- **Precondition**: Route has `pickupWindowStart`/`pickupWindowEnd` set.
- **Expected Outcome**: `fail(...outside the driver's pickup window..., { pickupTime: "Outside the driver's pickup window for this route." })`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-003: Create reservation — student already booked elsewhere
- **Precondition**: Student has an ACTIVE reservation on a different route.
- **Expected Outcome**: "Already booked on {other route}. Cancel that reservation first."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-004: Create reservation — route full
- **Precondition**: Active reservation count on the route ≥ the driver's `vehicleSeats`.
- **Expected Outcome**: "{route} filled up just now ({seats} seats). Ask the center about another route."
- **Notes / Edge Cases**: Enforced with a `SELECT ... FOR UPDATE` row lock inside a transaction — worth a concurrency test (two simultaneous bookings for the last seat) if feasible.
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-005: Cancel a reservation — self-service lock window
- **Precondition**: Reservation's pickup is less than `REARRANGE_LOCK_MINUTES` away.
- **Role**: STUDENT or PARENT (not ADMIN)
- **Expected Outcome**: `fail("Too close to pickup to change now — it's in N minute(s). Call the center if this is urgent.")`.
- **Notes / Edge Cases**: This lock does NOT apply to ADMIN cancelling — an admin can cancel at any time, e.g. for a driver emergency.
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-006: Admin cancels a reservation regardless of lock window
- **Role**: ADMIN
- **Expected Outcome**: Cancellation succeeds even inside the lock window.
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-007: Admin reassigns a reservation to a different route
- **Precondition**: Target route has an assigned driver, has seats free, pickup time fits its window (if set), and the student isn't already on that route.
- **Role**: ADMIN
- **Steps**: Use `reassignReservationRoute`.
- **Expected Outcome**: Reservation's `routeId` updated, `status="ACTIVE"`. Message: "Moved to {route}, under {driver}."
- **Notes / Edge Cases**: Target route with no driver: "{route} has no driver assigned right now." Already on that route: "This student already has a reservation on {route}." Target full: "{route} is already full (N seats)."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-008: Student/Parent updates pickup time/address
- **Role**: STUDENT / PARENT
- **Steps**: Use `updatePickupTime`, respecting the lock window and the route's pickup window.
- **Expected Outcome**: Updated successfully outside the lock window and inside the pickup window; same failure messages as TC-TRANSPORT-002/005 otherwise.
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-009: Admin creates/edits a Route
- **Role**: ADMIN
- **Steps**: `/admin/transport/routes/new`, fill name (≥3 chars), areasServed (≥3 chars), monthlyFee (≥0), optional driverId, optional pickup window (both start+end, or neither).
- **Expected Outcome**: `TransportRoute` created/updated. Message: "Route created." / "Route updated."
- **Notes / Edge Cases**: Duplicate route name: "A route with that name already exists." Only one of pickupWindowStart/End set: "Set both times, or leave both blank." End ≤ start: "Must be after the window's start time."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-010: Driver requests a route change
- **Precondition**: Driver has no other PENDING route-change request open.
- **Role**: DRIVER
- **Steps**: Submit reason (≥10 chars) and optionally a `requestedRouteId` (blank = "take me off this route").
- **Expected Outcome**: `RouteChangeRequest` created, `status="PENDING"`. Message: "Request sent. The center will come back to you."
- **Notes / Edge Cases**: An already-open PENDING request blocks a new one: "You already have a request waiting. Withdraw it before raising another." A named target route must be active: "That route is not available." otherwise.
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-011: Driver withdraws their own route-change request
- **Role**: DRIVER
- **Expected Outcome**: Deleted if PENDING and owned by the caller; otherwise "That request has already been decided."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-012: Admin approves a route-change request
- **Role**: ADMIN
- **Steps**: On `/admin/transport`, review a pending `RouteChangeRequest`.
- **Expected Outcome**: In one transaction: request → APPROVED; driver removed from their `currentRouteId` (if any); driver assigned to `requestedRouteId` (if any — a blank target means "take me off," which just clears the old route). Message: "{driver} moved to the new route." or "{driver} taken off their route."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-013: Admin rejects a route-change request
- **Expected Outcome**: `status="REJECTED"`, optional reviewNote saved. Message: "{driver} stays on their current route."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-014: Driver sets weekly availability
- **Role**: DRIVER
- **Steps**: `setDriverAvailability` with dayOfWeek, startTime, endTime (end>start).
- **Expected Outcome**: Created, unless it overlaps a slot already set for the same day: "That overlaps a slot you already set for the same day."
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-015: Driver goes on/off duty
- **Role**: DRIVER
- **Steps**: Toggle `setDutyStatus`.
- **Expected Outcome**: `DriverProfile.onDuty` flips. Going OFF duty deletes all `DriverLocationPing` rows for that driver (location no longer shared).
- **Improvement / Not Yet Built**: None identified.

#### TC-TRANSPORT-016: Driver location ping — off duty blocked
- **Precondition**: Driver is off duty.
- **Expected Outcome**: `pingDriverLocation` returns `{ ok: false, error: "You are off duty — location is not shared." }`.
- **Notes / Edge Cases**: Pings older than 24h are purged on every successful ping write.
- **Improvement / Not Yet Built**: Location sharing is explicitly foreground-tab-only (per code comment) — not real background tracking; this is a deliberate v1 constraint, not a bug.

#### TC-TRANSPORT-017: Driver/Admin marks pickup / drop / no-show
- **Role**: DRIVER or ADMIN (must own the route, via `assertOwnsRoute`)
- **Steps**: `markPickupDrop` with `type` = PICKUP / DROP / NO_SHOW for a reservation.
- **Expected Outcome**: `PickupDropLog` row created. Message per type.
- **Notes / Edge Cases**: Only one of each type per student per day: re-marking the same type same day fails "Already marked as {type} today." A NO_SHOW already logged blocks any further mark that day: "Already marked as no-show for today." Marking NO_SHOW after a PICKUP was already logged that day: "Already picked up today."
- **Improvement / Not Yet Built**: None identified.

## 2.11 Staff Attendance

### Workflow overview
Purely self-service clock-in/out — `/admin/staff-attendance` (admin) is a read-only timesheet view (`listStaffAttendance`). Admin, Tutor and Driver users each `staffClockIn` / `staffClockOut` for themselves from their own dashboard, geofenced via `checkOnSite(coords)`. No admin-side action to manually add/edit/override a staff attendance record was found in `lib/actions/staffAttendance.ts`.

### Test Cases

#### TC-STAFFATT-001: Staff clocks in — happy path
- **Precondition**: Coordinates pass `checkOnSite` (i.e. within the configured geofence radius of the center); user hasn't already clocked in today.
- **Role**: ADMIN / TUTOR / DRIVER
- **Steps**: Trigger `staffClockIn` with `lat`/`lng`.
- **Expected Outcome**: `StaffAttendance` row upserted for `(userId, today)` with `clockInAt` set. Message: "Clocked in."
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-002: Clock in — outside geofence
- **Precondition**: Coordinates fail `checkOnSite`.
- **Expected Outcome**: `fail(<on-site error message from checkOnSite>)` — exact wording lives in `lib/settings.ts`, not reviewed in this pass; verify the message during testing.
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-003: Clock in — already clocked in today
- **Expected Outcome**: "You're already clocked in today."
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-004: Clock in — invalid/missing coordinates
- **Steps**: Submit without a readable lat/lng (e.g. location permission denied).
- **Expected Outcome**: "Could not read your location. Try again."
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-005: Staff clocks out — happy path
- **Precondition**: Already clocked in today, not yet clocked out.
- **Expected Outcome**: `clockOutAt` set. Message: "Clocked out."
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-006: Clock out — haven't clocked in yet
- **Expected Outcome**: "You haven't clocked in today."
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-007: Clock out — already clocked out today
- **Expected Outcome**: "You're already clocked out today."
- **Improvement / Not Yet Built**: None identified.

#### TC-STAFFATT-008: Admin views the Staff Attendance timesheet
- **Role**: ADMIN
- **Steps**: Load `/admin/staff-attendance`, filter by role if a filter is present.
- **Expected Outcome**: Paginated table of clock-in/out records across admin, tutor and driver accounts.
- **Notes / Edge Cases**: This page is view-only — no admin action to manually add/correct a clock event was found in the reviewed code.
- **Improvement / Not Yet Built**: An admin cannot manually correct or backfill a staff attendance record (e.g. a driver who forgot to clock out) from anything found in `lib/actions/staffAttendance.ts` — worth confirming with the team whether this is intentionally out of scope for v1.

## 2.12 Reports

### Workflow overview
`/admin/reports` is entirely read-only — `getReports(grade)` (queries only, no Server Actions) computes a 4-week attendance trend, revenue-by-status breakdown, and an "at-risk" student list (below 75% attendance OR below 50% test average), optionally filtered to one Standard/Grade Level via `GradeLevelFilter`.

### Test Cases

#### TC-REPORTS-001: View Reports dashboard — unfiltered
- **Role**: ADMIN
- **Steps**: Load `/admin/reports`.
- **Expected Outcome**: Stat cards (Average Attendance, Billed, Collected, At Risk count); Attendance Trend bar chart (4 weeks, green ≥85%, amber ≥70%, red below); Revenue by Status stacked bar + Collection Rate; At-Risk Students table (name, attendance %, test average %, flagged reasons) linking to each student's detail page.
- **Improvement / Not Yet Built**: None identified.

#### TC-REPORTS-002: Filter Reports by Standard/Grade Level
- **Role**: ADMIN
- **Steps**: Select a Standard in `GradeLevelFilter`.
- **Expected Outcome**: All figures/lists scope to that Standard only; the At-Risk table's Standard column is hidden (since the whole list is already one Standard) and the description text updates to "Showing {Standard} only. ...".
- **Improvement / Not Yet Built**: None identified.

#### TC-REPORTS-003: At-Risk list caps display at AT_RISK_SHOWN with a note
- **Precondition**: More than `AT_RISK_SHOWN` students qualify as at-risk.
- **Expected Outcome**: Only the `AT_RISK_SHOWN` students with the lowest attendance are shown; header text states the true total and that only the worst subset is displayed.
- **Improvement / Not Yet Built**: None identified.

#### TC-REPORTS-004: Reports page with zero attendance data
- **Precondition**: No `Attendance` rows exist yet.
- **Expected Outcome**: Attendance Trend shows an EmptyState ("No attendance marked yet"); Average Attendance stat shows "—".
- **Improvement / Not Yet Built**: None identified.

## 2.13 Page Content

### Workflow overview
Two independent jobs share this page via tabs: **Notices** (center-wide announcements, `lib/actions/announcements.ts`) — `Admin posts a notice (title, body, tone INFO/WARNING/URGENT, target audience roles, optional pin, optional expiry date) > appears immediately on the notice board / bell of every targeted role's dashboard > admin can Take Down (soft-delete via deletedAt) a notice at any time`; and **Page Wording** (`lib/actions/content.ts`) — `Admin edits the title/subtitle text (and optional extra "content blocks") for predefined editable slots in the app (registry-driven, SLOT_BY_KEY) > changes are live immediately, no publish step > clearing a field reverts to the built-in default wording, never leaves it blank`.

### Test Cases

#### TC-CONTENT-001: Post an announcement — happy path
- **Role**: ADMIN
- **Steps**: On `/admin/content?tab=notices`, fill title (≥3 chars), body (≥10 chars), tick at least one audience, choose tone, optionally pin and/or set an expiry date, submit `postAnnouncement`.
- **Input Data**: title="Center Closed Friday", body="The center will be closed this Friday for a public holiday.", audiences=["ALL"], tone="WARNING"
- **Expected Outcome**: `Announcement` created. Message: "Notice posted." Appears on the board/bell of every targeted role.
- **Notes / Edge Cases**: Ticking "ALL" together with specific roles collapses to just `["ALL"]` in storage — "targeting everybody and a specific role at once is the same thing as targeting everybody" (code comment) — so the audience-reach count is not double-diluted.
- **Improvement / Not Yet Built**: None identified.

#### TC-CONTENT-002: Post an announcement — validation errors
- **Steps**: Submit with title <3 chars, or body <10 chars, or zero audiences ticked.
- **Expected Outcome**: "Give the notice a title." / "Say what has happened, in a sentence." / "Choose who should see it." respectively.
- **Improvement / Not Yet Built**: None identified.

#### TC-CONTENT-003: Take down a notice
- **Role**: ADMIN
- **Steps**: Click "Take Down" on an existing notice (confirm dialog).
- **Expected Outcome**: `deletedAt` stamped (soft delete — the record survives). Message: "Notice taken down." Notice disappears from every dashboard.
- **Improvement / Not Yet Built**: None identified.

#### TC-CONTENT-004: Edit Page Wording for a slot
- **Role**: ADMIN
- **Steps**: On `/admin/content?tab=wording`, edit a slot's Title/Subtitle, submit `savePageContent`.
- **Input Data**: title="Welcome Back!" (≤120 chars), subtitle="Here's what's new this term." (≤300 chars)
- **Expected Outcome**: `PageContent` upserted for that `key`. Message: "Saved. The wording is live now." Change is visible immediately wherever that slot renders (placeholders like `{gradeLevel}` are substituted per student).
- **Notes / Edge Cases**: Title >120 chars / subtitle >300 chars are rejected with length-specific messages. An unknown/tampered `key` not in the registry fails: "That is not an editable part of the app."
- **Improvement / Not Yet Built**: None identified.

#### TC-CONTENT-005: Clear Page Wording back to default
- **Role**: ADMIN
- **Steps**: Clear both Title and Subtitle for a slot and save.
- **Expected Outcome**: Message: "Cleared — the built-in wording is showing again." The page reverts to its hardcoded default copy, never shows a blank heading.
- **Improvement / Not Yet Built**: None identified.

#### TC-CONTENT-006: Add / edit / delete / hide / reorder a content block
- **Precondition**: The target slot's `acceptsBlocks` is true.
- **Role**: ADMIN
- **Steps**: Add a block (heading and/or body, tone INFO/WARNING/SUCCESS); edit an existing one; delete one; toggle its visibility; move it up/down.
- **Expected Outcome**: `saveContentBlock` (create/update), `deleteContentBlock`, `toggleContentBlock` (flips `isPublished`, message "Box hidden."/"Box is visible again."), `moveContentBlock` (swaps `sortOrder` with its neighbour in one transaction) all behave as named; new blocks append to the end (`sortOrder = last + 1`).
- **Notes / Edge Cases**: A block with neither heading nor body: "Give the box a heading, some text, or both." Heading >120 chars / body >2000 chars rejected. Adding a block to a slot with `acceptsBlocks: false`: "Extra boxes cannot be added to that part of the app." Moving the first block "up" (or last "down") — no neighbour found — returns `ok("Already at the end.")`, a no-op rather than an error.
- **Improvement / Not Yet Built**: None identified.

## 2.14 Settings

### Workflow overview
One page, several independent Cards: **Center Settings** (`updateCenterSettings` — one batched save for term dates, center name, coordinates ("lat, lng" text split into two setting keys), service tax rate, check-in radius, leave-days warning threshold, late-fee-per-day, chronic-late threshold); **Subjects** (`createSubject` — one subject name/code created simultaneously across every ticked Grade Level, each with its own fee and derived per-level code like `ACC-F4`; `updateSubject`; `deleteSubject` — blocked if any class still uses it); **Rooms** (`saveRoom`/`deleteRoom` — delete blocked if any class still uses the room); **Academic Year** (`runYearEndRolloverAction` — manual fallback for a process that otherwise runs automatically on 31 Dec); **Holidays** (`createHoliday`/`deleteHoliday` — closed dates that block Replacement proposals); **Dropdown Options / Lookup Tables** (`saveLookupOption` — one generic action for Gender, Grade Level, Relationship Type, Payment Method, MC Category rows, each with a unique `code`).

### Test Cases

#### TC-SETTINGS-001: Save Center Settings — happy path
- **Role**: ADMIN
- **Steps**: Edit one or more of term_start, term_end, center_name, service tax rate, checkin_radius_m, leave_days_warning_threshold, late_fee_per_day, chronic_late_threshold, center_coordinates ("lat, lng"), submit `updateCenterSettings`.
- **Input Data**: center_coordinates="3.1390, 101.6869"
- **Expected Outcome**: Each provided key upserted into `SystemSetting`; coordinates split into `center_lat`/`center_lng` rows. Message: "Settings saved."
- **Notes / Edge Cases**: Malformed coordinates (not matching `lat, lng` numeric pattern) → `fail(..., { center_coordinates: 'Use "latitude, longitude", e.g. 3.1390, 101.6869.' })`. Submitting nothing at all → "Nothing to save."
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-002: Create a Subject across multiple Grade Levels
- **Role**: ADMIN
- **Steps**: Fill baseCode (letters/numbers/hyphens, ≥2 chars), name (≥2 chars), tick multiple Grade Levels, set a fee per level, submit `createSubject`.
- **Input Data**: baseCode="ACC", name="Accounting", gradeLevelIds=[Form4, Form5], fee_Form4=300, fee_Form5=350
- **Expected Outcome**: One `Subject` row per ticked level, coded `{BASECODE}-{levelSuffix}` (e.g. `ACC-F4`, `ACC-F5`), each with its own `feePerTerm`. Message names which levels succeeded, e.g. "Accounting added for Form 4, Form 5"
- **Notes / Edge Cases**: A level where the code OR the (name, gradeLevelId) pair already clashes is SKIPPED (not a full failure) and named separately, e.g. "...Already existed for Form 4, so those were left as they were." If EVERY ticked level clashes, the whole action fails: "{name} already exists for {levels}. Choose a different name, code or level." Fee defaults to 0 if not a positive finite number.
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-003: Create Subject — validation errors
- **Steps**: baseCode <2 chars or containing invalid characters (not letters/numbers/hyphens); name <2 chars; zero grade levels ticked.
- **Expected Outcome**: "Give the subject a short code, e.g. MATH." / "Letters, numbers and hyphens only." / "Name the subject." / "Tick at least one level."
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-004: Update a Subject's name/description/syllabus
- **Role**: ADMIN
- **Steps**: Edit name (≥2 chars), description (≤400 chars), syllabus (newline-separated topics, ≤40 lines), submit `updateSubject`.
- **Expected Outcome**: Subject updated. Message: "{name} updated."
- **Notes / Edge Cases**: Renaming onto a name that already exists for the SAME grade level: "Another subject in that year group already has this name." >40 syllabus lines: "Forty topics is the most a syllabus can list."
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-005: Delete a Subject still in use — blocked
- **Precondition**: ≥1 `CourseOffering` uses this subject.
- **Expected Outcome**: `fail("N class(es) still use this subject. Remove them first.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-006: Delete an unused Subject
- **Precondition**: 0 offerings use this subject.
- **Expected Outcome**: Deleted. Message: "Subject removed."
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-007: Add / edit a Room
- **Role**: ADMIN
- **Steps**: Name (≥1 char), capacity (1–200), submit `saveRoom`.
- **Expected Outcome**: `Room` created/updated. Message: "Room added." / "Room updated."
- **Notes / Edge Cases**: Duplicate name (excluding self on edit): "A room with that name already exists." A shrinking capacity does NOT retroactively affect any class already sized against the old number.
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-008: Delete a Room still in use — blocked
- **Precondition**: ≥1 non-archived `CourseOffering.room` matches this room's name.
- **Expected Outcome**: `fail("N class(es) is/are still using this room. Move them first.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-009: Add a Holiday
- **Role**: ADMIN
- **Steps**: date (YYYY-MM-DD), label (≥2 chars), submit `createHoliday`.
- **Expected Outcome**: `Holiday` created. Message: "{label} added to the holiday calendar." Replacement class proposals are blocked on this date thereafter (see TC-REPL-003).
- **Notes / Edge Cases**: A date already marked: "Check the fields below. { date: 'Already marked as {existingLabel}.' }" Label <2 chars: "Say what the holiday is, e.g. \"Hari Raya\"."
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-010: Delete a Holiday
- **Role**: ADMIN
- **Steps**: Delete an existing Holiday row.
- **Expected Outcome**: Removed. Message: "Removed from the holiday calendar." (Failures — e.g. already deleted — are silently swallowed via `.catch(() => null)`, still reporting success.)
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-011: Manually trigger the Academic Year rollover
- **Precondition**: The current year has NOT already been rolled over.
- **Role**: ADMIN
- **Steps**: Click the rollover trigger on the Academic Year card.
- **Expected Outcome**: `runYearEndRollover()` runs: enrolments ended, students bumped up a Standard, some graduated, pending MC applications rejected — exact counts reported in the message, e.g. "2026 rolled over: 40 enrolments ended, 38 students moved up a Standard, 2 graduated, 3 pending MC applications rejected."
- **Notes / Edge Cases**: Running it again for an already-rolled-over year: `fail("{year} was already rolled over.")` — safe no-op, confirms idempotency. Detailed rollover business rules live in `lib/rollover.ts`, not reviewed line-by-line in this pass — recommend a dedicated deep-dive test pass on that file given its scope (bumping every student, ending every enrolment, rejecting every pending MC) is broad and high-impact.
- **Improvement / Not Yet Built**: None identified beyond the note above.

#### TC-SETTINGS-012: Add / edit a Lookup/Dropdown Option
- **Role**: ADMIN
- **Steps**: For each table (Gender, Grade Level/Standards, Relationship Type, Payment Method, MC Category): code (uppercase letters/numbers/underscores only, ≥2 chars), label (≥1 char), sortOrder, isActive checkbox, submit `saveLookupOption`.
- **Input Data**: table="mcCategory", code="MEDICAL", label="Medical", sortOrder=1, isActive=true
- **Expected Outcome**: Row created/updated in the matching Prisma delegate. Message: "Option added." / "Option updated."
- **Notes / Edge Cases**: Duplicate `code` within the same table (excluding self on edit): "That code is already used by another option." Invalid code format (lowercase/spaces/etc.): "Upper case letters, numbers and underscores only." Leaving the isActive checkbox unchecked but the field absent from the form defaults to `true` — note the specific logic: `formData.get("isActive") === "on" || !formData.has("isActive")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-SETTINGS-013: Retire (deactivate) a Lookup Option
- **Role**: ADMIN
- **Steps**: Edit an existing lookup row, uncheck `isActive`, save.
- **Expected Outcome**: Row's `isActive=false`; it is hidden from new-record dropdowns but any existing record referencing it is untouched.
- **Improvement / Not Yet Built**: None identified.

---

# Appendix: Known Gaps & Future Work (Admin + Auth)

A targeted search for `TODO`, `FIXME`, "not yet", "not implemented", and "future" across the auth and admin-scoped code (`app/(admin)/`, `app/(auth)/`, `lib/actions/auth.ts`, `lib/actions/user-admin.ts`, `lib/actions/admin.ts`, `lib/auth/`, `lib/validation/auth.ts`) found **no explicit TODO/FIXME comments** in this scope. The three hits it did surface ("Not yet due", "not yet in {className}", "not yet acted on anywhere") are ordinary UI copy, not developer markers of unfinished work.

The following gaps were identified by reading the actual behavior of the code (not by comment-searching), and are worth confirming with the product owner rather than assuming they're bugs:

1. **No forgot-password / reset-password flow exists anywhere** — `/login` has no "Forgot password?" link, and no `lib/actions/*.ts` file contains a password-reset action. An admin also has no "reset this user's password" action from `/admin/users` — the only way to give someone a new password is `createUser`, which only works for accounts that don't exist yet.
2. **Guardians added via a student's self-service "Add Guardian" (`addGuardian`) get a random, never-disclosed password.** Combined with gap #1, a brand-new guardian account created this way has no path to ever sign in, even after an admin approves it — unless there's an out-of-band process (e.g. the admin manually setting a password some other way) not found in the code reviewed.
3. **No rate-limiting or lockout on repeated failed login attempts** was found in `lib/actions/auth.ts`, `lib/auth/auth.ts`, or `lib/auth/config.ts`.
4. **Staff Attendance has no admin-side manual correction/backfill action** — `lib/actions/staffAttendance.ts` only contains self-service `staffClockIn`/`staffClockOut`; an admin cannot fix a missed clock-out from `/admin/staff-attendance`.
5. **The MC stale-request auto-reject and the invoice overdue sweep are both page-load-triggered, not on a real scheduler** — explicitly noted in code comments ("there is no scheduler in v1") for both `autoRejectStaleRequests` (runs when `/admin/mc` loads) and `refreshOverdueInvoices` (runs only when an admin clicks "Refresh Overdue" on `/admin/fees`). An application or invoice that nobody happens to view stays in its stale state indefinitely.
6. **No live payment gateway** — explicitly a stated v1 design decision (comment: "Section 8: no live payment gateway in v1"), not a bug. Payment reminders are a manual-contact log, not an actual email/SMS send.
7. **`assignRole` (admin changing a user's Role) exists as a Server Action in `lib/actions/admin.ts` but no admin-page UI invoking it was found** in the files reviewed (`UsersTable.tsx`, `/admin/users/[userId]/page.tsx`). It may be wired up elsewhere not covered by this pass — worth a dedicated check before assuming it's unreachable from the UI.


---

# Section 3: Tutor Module

## Workflow overview

A Tutor account starts life already provisioned by an Admin (role = TUTOR), but is not
immediately able to teach anything: a tutor may only create a class in a subject they are
already approved for (`TutorSubject`), so the very first step in the lifecycle is either an
Admin assigning a subject directly (`assignTutorSubject`) or the tutor requesting one
themselves under **Application → Teaching New Subject** (`requestToTeachSubject`), which an
Admin then approves or rejects (`reviewTeachingRequest`).

Once approved for at least one subject, the tutor sets up their own **Timetable**
(`saveCourseOffering`), which is validated against day/time double-booking for that tutor and
against room clashes across the whole center. Recurring `ClassSession` rows are then
materialised from each `CourseOffering` (`generateSessionsForWeek`) so there is something to
actually mark attendance against, week by week.

From there the day-to-day teaching loop is: view the week on **Timetable**, teach the class,
mark **Attendance** for the session (which also flips the session to `COMPLETED`), post to the
class's own **Stream**, set **Classwork** (Homework/Quizzes) and grade what comes back in
**Gradebook**, and track each student's standing on **Student Performance**. A tutor can also
be pulled sideways into two other flows: a **Cover Board** where they volunteer to teach a
class left open by someone else's approved MC, and a **Replacement Classes** flow where a
whole class session (not just one student's booking — that is the student-side
`requestSessionReplacement` flow) is moved to a new date/time, subject to Admin sign-off. Leave
of their own goes through the same **MC Application** flow used by every staff role, drawing
down a `LeaveType` balance. Everything a tutor can apply for is grouped under **Application**:
MC, Teaching New Subject, Cover Board, and Replacement Classes (a fifth entry, Parking Slot, is
a visible "Coming soon" stub with no backing action).

Two administrative surfaces round out the module: **Messages**, a reply-only channel for
threads a parent has already started with the tutor about their child, and **Settings**, where
the tutor edits their own profile and can drag-reorder their own sidebar nav.

## 3.1 Timetable

### Workflow overview
The Timetable page shows the tutor's own week of `ClassSession`s (with a week navigator) plus
a "Recurring Classes" list of `CourseOffering`s. Creating a class happens via **New Class**
(`/tutor/timetable/new`, though it is now only linked from the Classes page's "Create Class"
button per `NAV_ACTIVE_ALIASES`). Saving runs through `saveCourseOffering`, which enforces:
subject approval, a per-tutor day/time clash check (`findConflict`), and a per-room day/time
clash check across every tutor's active offerings. Archiving takes a class off the live
timetable without deleting history; the classic `/tutor/timetable/archive` route now simply
redirects to `/tutor/classes?status=archived` — archived classes live under the Classes page's
Status filter, not a separate page.

### Test Cases

#### TC-TUTOR-TT-001: Create a new class with valid data
- **Precondition**: Tutor is approved to teach at least one subject (`TutorSubject` row exists); no other class occupies the chosen day/time/room for this tutor or that room.
- **Role**: TUTOR (ADMIN can also create an offering, but must additionally supply `tutorId` in the form)
- **Steps**:
  1. Go to Application → (or Classes → "Create Class") → New Class.
  2. Choose a Standard, then a Subject scoped to that Standard.
  3. Pick Day of Week, Start Time, End Time, Capacity, Room, Fee per Term.
  4. Submit.
- **Input Data**: `subjectId` valid & approved; `dayOfWeek` 1–6; `startTime`/`endTime` within 08:00–22:00, end after start; `capacity` 1–100; `feePerTerm` ≥ 0; `room` optional.
- **Expected Outcome**: `ok("Class created.")`. New `CourseOffering` row created with `allowSelfCheckIn: false` by default. Timetable and Classes pages both refresh (`revalidatePath("/", "layout")`).
- **Notes / Edge Cases**:
  - `dayOfWeek === 0` (Sunday) is rejected: "The center is closed on Sundays."
  - `startTime < 08:00` → "The center opens at 8:00AM."; `endTime > 22:00` → "The center closes at 10:00PM."
  - `endTime <= startTime` → "The class must end after it starts."
  - `capacity < 1` or `> 100` rejected by schema.
  - Tutor picking a subject they are not approved for → "You are not approved to teach that subject yet." (only enforced when the subject is actually changed — see TC-TUTOR-TT-005).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-002: Reject a class that clashes with the tutor's own schedule
- **Precondition**: Tutor already teaches a class Monday 15:00–16:00.
- **Role**: TUTOR
- **Steps**: Attempt to create/edit another class for the same tutor on Monday, any time range overlapping 15:00–16:00 (`startA < endB && startB < endA`).
- **Input Data**: Overlapping `dayOfWeek`/`startTime`/`endTime`.
- **Expected Outcome**: `fail("That slot clashes with <Subject> (<GradeLevel>), which is already scheduled at the same time. Pick a different day or time.")`. No row written.
- **Notes / Edge Cases**: Editing the same offering being saved is excluded from the clash check via `excludeOfferingId`, so re-saving a class's own unchanged time does not self-clash.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-003: Reject a class that clashes on room, even across different tutors
- **Precondition**: Room "R1" is booked Tuesday 10:00–11:00 by a different tutor's active (non-archived) offering.
- **Role**: TUTOR or ADMIN
- **Steps**: Create/edit a class with `room = "R1"`, Tuesday, overlapping time.
- **Input Data**: `room: "R1"`, overlapping `dayOfWeek`/times.
- **Expected Outcome**: `fail("R1 is already booked for <Subject> (<Tutor Name>) at that time. Pick a different room or time.")`.
- **Notes / Edge Cases**: Only active (`archivedAt: null`) offerings are checked — an archived class in that room/slot does not block reuse of the room. Room field is optional; leaving it blank skips this check entirely.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-004: Edit an existing class's time/room
- **Precondition**: Tutor owns the `CourseOffering` being edited.
- **Role**: TUTOR (ownership enforced by `assertOwnsOffering`); ADMIN may edit any offering.
- **Steps**: Open `/tutor/timetable/[offeringId]/edit`, change fields, save.
- **Expected Outcome**: `ok("Class updated.")`. `allowSelfCheckIn` and previous value are preserved unless code changes it (no UI currently sets it).
- **Notes / Edge Cases**: A tutor attempting to edit another tutor's offering is blocked before validation even runs (`assertOwnsOffering` throws/denies).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-005: Edit a class without touching its subject does not re-check subject approval
- **Precondition**: Tutor was previously approved for Subject X, has a class in it, and that approval has since been revoked by an Admin (`removeTutorSubject` — though this itself is blocked while an active class exists, so this scenario really only applies to a soft state where the underlying `TutorSubject` row was removed out-of-band).
- **Role**: TUTOR
- **Steps**: Edit the class's room/time only, leaving `subjectId` unchanged; submit.
- **Expected Outcome**: Save succeeds — `subjectChanged` is computed by comparing the submitted `subjectId` to the existing row's, so an untouched subject on an edit is exempt from the "approved to teach" check.
- **Notes / Edge Cases**: Switching to a *different* subject on that same edit does trigger the approval check.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-006: Delete a class blocked while students are enrolled
- **Precondition**: Class has ≥1 `ACTIVE` enrolment.
- **Role**: TUTOR/ADMIN
- **Steps**: Attempt `deleteCourseOffering`.
- **Expected Outcome**: `fail("<N> student(s) is/are still enrolled. Drop them first, or ask an admin to move them.")`.
- **Notes / Edge Cases**: Message pluralizes correctly for 1 vs many. With zero active enrolments the offering is hard-deleted (`prisma.courseOffering.delete`) — irreversible, unlike Archive.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-007: Archive and restore a class
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR/ADMIN
- **Steps**: 1) `archiveCourseOffering` → confirm it disappears from the live/active Classes and Timetable views and shows under Classes → Status: Archived. 2) `unarchiveCourseOffering` → confirm it returns to Active.
- **Expected Outcome**: Archive sets `archivedAt: new Date()` → `ok("Class archived.")`. Unarchive sets `archivedAt: null` → `ok("Class restored.")`. History (past sessions, homework, quizzes, grades) stays intact either way — this is explicitly not a delete.
- **Notes / Edge Cases**: The legacy `/tutor/timetable/archive` route no longer renders its own page — it redirects straight to `/tutor/classes?status=archived`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-TT-008: Generate sessions for the coming weeks
- **Precondition**: At least one `CourseOffering` exists.
- **Role**: TUTOR or ADMIN
- **Steps**: Trigger `generateSessionsForWeek` with a `weeks` count.
- **Expected Outcome**: Creates one `ClassSession` per offering per week in the window, skipping any `(courseOfferingId, date)` pair that already exists (idempotent — the unique constraint absorbs re-runs). Returns `"Created <N> class session(s)."` or `"All sessions for that window already exist."` if nothing new was made.
- **Notes / Edge Cases**: Iterates **every** offering in the system, not just this tutor's — this action is effectively center-wide bookkeeping regardless of who triggers it.
- **Improvement / Not Yet Built**: None identified.

## 3.2 Classes (Class Streams merge page)

### Workflow overview
`/tutor/classes` is the new home for a tutor's classes — it merged the old separate Archived
list into itself via a Status filter (Active / Archived), added Standard/Subject filters, and
added a manual drag-to-reorder on top of the (now-hidden) automatic ordering. Each card links
into that class's own Stream (see Section 3.4).

### Test Cases

#### TC-TUTOR-CLS-001: View Active vs Archived classes via Status filter
- **Precondition**: Tutor has both active and archived offerings.
- **Role**: TUTOR
- **Steps**: Load `/tutor/classes` (defaults to `status=active`); switch to `status=archived`.
- **Expected Outcome**: Active view lists non-archived offerings; Archived view lists archived ones. Empty state copy differs: "No classes yet" / "Classes you teach appear here once set up in your timetable." vs "Nothing archived" / "A class you archive from Timetable shows up here."
- **Notes / Edge Cases**: Any `status` value other than exactly `"archived"` is treated as `"active"` (`rawStatus === "archived" ? "archived" : "active"`).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-CLS-002: Filter classes by Standard and Subject
- **Precondition**: Tutor teaches classes across ≥2 Standards or Subjects.
- **Role**: TUTOR
- **Steps**: Apply `standard` and/or `subject` query filters.
- **Expected Outcome**: Grid narrows to matching offerings only; filter dropdowns themselves are only shown at all when there is more than one option to choose from (`standardOptions.length > 1 || subjectOptions.length > 1`).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-CLS-003: Drag-to-reorder classes, allowed only when unfiltered + Active
- **Precondition**: Tutor is on Status=Active with no Standard/Subject filter applied.
- **Role**: TUTOR (`reorderTutorClasses` is TUTOR-only, unlike most class actions which also allow ADMIN)
- **Steps**: Drag a class card to a new position; the grid persists via `reorderTutorClasses`.
- **Expected Outcome**: `ok("Order saved.")`; `CourseOffering.position` updated per new index via a single `$transaction`.
- **Notes / Edge Cases**:
  - Reordering is **not offered** at all when `status === "archived"` or when a Standard/Subject filter is active (`reorderable = status === "active" && !standard && !subject`) — a partial/filtered view can't map cleanly onto the true full order.
  - Server re-validates the submitted id list against this tutor's own active offerings: if the count or membership doesn't match exactly, `fail("That order is out of date — refresh and try again.")` — guards against a stale list (another class archived mid-drag) or a tampered one (an id that isn't this tutor's).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-CLS-004: Create Class button routes to New Class
- **Precondition**: none.
- **Role**: TUTOR
- **Steps**: Click "Create Class" on the Classes page header.
- **Expected Outcome**: Navigates to `/tutor/timetable/new`; nav highlighting treats this as "Class Streams" active (per `NAV_ACTIVE_ALIASES`) rather than Timetable, since it's only reachable from here now.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

## 3.3 Attendance

### Workflow overview
`/tutor/attendance` lists "markable" sessions — past sessions still needing marking plus the
coming week — with Standard/Subject/Status/Day filters. Selecting a session loads its roster;
marking any subset of students and saving both records attendance and flips the session's own
status from `SCHEDULED` to `COMPLETED`. Two self-service alternates exist for students:
geofenced self check-in and a tutor-generated 6-digit code, both gated to a tight time window
around the session and to classes with `allowSelfCheckIn` on.

### Test Cases

#### TC-TUTOR-ATT-001: Mark attendance for a roster (happy path)
- **Precondition**: Tutor owns the `CourseOffering` behind the session; session status is not `CANCELLED`.
- **Role**: TUTOR/ADMIN
- **Steps**: Select a session, set a status per student, submit.
- **Input Data**: Form fields `status-<studentId>` = one of `AttendanceStatus` (`PRESENT`, `ABSENT`, `LATE`, `EXCUSED`), plus optional `asked-<studentId>` / `answered-<studentId>` participation checkboxes.
- **Expected Outcome**: `ok("Attendance saved.")`. Each entry upserted into `Attendance`; session status becomes `COMPLETED` if it was `SCHEDULED`.
- **Notes / Edge Cases**:
  - At least one student must be marked — zero entries → `fail("Mark at least one student before saving.")`.
  - Only students on the roster (active enrolments, plus anyone with an `APPROVED` makeup booking into this session) are accepted; any other studentId key is silently ignored.
  - An unrecognised `AttendanceStatus` value is silently dropped from `entries`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-002: Cannot mark attendance for a cancelled session
- **Precondition**: Session status is `CANCELLED`.
- **Role**: TUTOR/ADMIN
- **Steps**: Attempt `markAttendance`.
- **Expected Outcome**: `fail("This session was cancelled — attendance cannot be marked.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-003: MC-driven EXCUSED rows cannot be overwritten by a plain mark
- **Precondition**: A student has an `Attendance` row with `status: EXCUSED` and `note: "Auto-excused by approved MC."` for this session (set when an admin approves that student's MC — see MC module).
- **Role**: TUTOR/ADMIN
- **Steps**: Submit a different status for that same student on the same roster save.
- **Expected Outcome**: That student's row is silently left untouched (`lockedIds` skip), while any other marks in the same submit still save. Success message becomes `"Attendance saved. <N> student(s) left as excused by an approved MC."`
- **Notes / Edge Cases**: The lock is keyed on the exact note text `"Auto-excused by approved MC."`, so a manually-set EXCUSED with a different/no note is NOT locked and can be overwritten normally.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-004: Marking PRESENT/LATE for a makeup session credits the original missed session
- **Precondition**: Student has an `APPROVED` `SessionReplacementRequest` whose `substituteSessionId` is the session being marked.
- **Role**: TUTOR/ADMIN
- **Steps**: Mark that student PRESENT or LATE on the substitute session.
- **Expected Outcome**: `creditMakeupOriginalSession` upserts an `Attendance` row on the **original** session as `PRESENT`, note `"Attended via an approved replacement session."` — regardless of which session gets marked first, the original session is never silently left ABSENT/unmarked.
- **Notes / Edge Cases**: Only triggers for `PRESENT`/`LATE`, not `ABSENT`/`EXCUSED`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-005: A tutor cannot mark attendance for a class they don't teach
- **Precondition**: Session belongs to another tutor's `CourseOffering`.
- **Role**: TUTOR
- **Steps**: Attempt `markAttendance` (or any of `cancelSession`, `tutorCheckIn`, `generateAttendanceCode`) against that session's id, e.g. by tampering the form.
- **Expected Outcome**: `assertOwnsOffering` denies the action before any writes happen.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-006: Cancel a session
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR/ADMIN
- **Steps**: `cancelSession`.
- **Expected Outcome**: Session status → `CANCELLED`; `ok("Session cancelled. Request a replacement class if one is needed.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-007: Sessions list shows Marked / Unmarked / Upcoming badges and "coming week"
- **Precondition**: A mix of past-unmarked, past-marked, and future sessions exist within `getMarkableSessions`' window.
- **Role**: TUTOR
- **Steps**: Load `/tutor/attendance`, inspect the session list badges.
- **Expected Outcome**: A session with `_count.attendance > 0` shows a green **Marked** badge; a session with zero attendance rows and `date <= today` shows a red **Unmarked** badge; a session with zero attendance rows and a future date shows an amber **Upcoming** badge (the coming week is deliberately included in the list even though nothing is markable there yet).
- **Notes / Edge Cases**: The default selected session on load is the most recent one that is actually due (`date <= today`), not simply the first in the list — with the coming week now included, "newest overall" would often be a future session with nothing to mark.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-008: Filter sessions by Standard / Subject / Status / Day
- **Precondition**: Multiple sessions across different subjects/days/mark-states exist.
- **Role**: TUTOR
- **Steps**: Apply each filter individually and combined.
- **Expected Outcome**: List narrows correctly; Status filter options are exactly "Marked" / "Unmarked" (`_count.attendance === 0` vs `> 0`).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-009: Self check-in geofence — student inside radius, inside window
- **Precondition**: `CourseOffering.allowSelfCheckIn = true`; center location configured (`getCenterLocation`); session is today; current time is within `[startTime - 15min, endTime]`.
- **Role**: STUDENT (this is the student-side action `checkInAttendance`, but its gating is defined and owned by tutor-configured `allowSelfCheckIn`/location, so it's covered here as the tutor-controlled surface)
- **Steps**: Student submits their coords from within the configured radius.
- **Expected Outcome**: `Attendance` created with status `PRESENT` if `minutesLate <= 10`, else `LATE`; `checkInAt` and `minutesLate` recorded.
- **Notes / Edge Cases**:
  - Self check-in only opens 15 minutes before start (`CHECK_IN_LEAD_MINUTES`) and closes exactly at `endTime`.
  - Late threshold is a strict `> 10` minutes (`LATE_THRESHOLD_MINUTES`) past start.
  - Blocked entirely if `allowSelfCheckIn` is off: `"Self check-in is not turned on for this class."` — and per the timetable code comment, **no tutor UI currently sets this flag**, so this path is effectively dormant in the current build unless seeded directly.
  - Wrong day → `"Check-in only opens on the day of the class."` Outside window → `"Check-in is only open shortly before and during the class."` No center location configured → `"Self check-in location has not been set up yet — ask the center to configure it in Settings."` Too far → `"You're too far from the center to check in (about <N>m away)."`
  - Already marked → `"You're already marked for this session."`
- **Improvement / Not Yet Built**: The `allowSelfCheckIn` toggle has no tutor-facing (or admin-facing, per the code comment) UI to turn it on — worth flagging as a gap even though the backend logic is fully built.

#### TC-TUTOR-ATT-010: Tutor's own self check-in
- **Precondition**: Same gating as student self check-in, plus tutor owns the offering.
- **Role**: TUTOR
- **Steps**: `tutorCheckIn` with coords.
- **Expected Outcome**: `ClassSession.tutorCheckedInAt` stamped. Already-checked-in re-attempt → `fail("You're already checked in for this session.")`.
- **Improvement / Not Yet Built**: Same `allowSelfCheckIn` UI gap as TC-TUTOR-ATT-009.

#### TC-TUTOR-ATT-011: Generate a 6-digit attendance code
- **Precondition**: Session is today, not cancelled, and current time is within `[startTime, endTime]` (note: no 15-minute lead here, unlike self check-in — a code can only be generated once class has actually started).
- **Role**: TUTOR/ADMIN
- **Steps**: `generateAttendanceCode`.
- **Expected Outcome**: `ClassSession.attendanceCode` set to a random 6-digit string, `attendanceCodeGeneratedAt` stamped. `ok("Code generated — share it with the class.")`
- **Notes / Edge Cases**: Regenerating overwrites the previous code outright — an old code simply stops matching anything, there is no separate expiry timestamp beyond the session's own end time. Outside the session's own window → `"A code can only be generated once class has started, and before it ends."` Wrong day → `"A code can only be generated on the day of the class."`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-ATT-012: Student marks attendance by code
- **Precondition**: Valid 6-digit code matches a today, non-cancelled session the student is enrolled in (or is an approved makeup substitute for).
- **Role**: STUDENT
- **Steps**: Enter the code.
- **Expected Outcome**: `Attendance` created (`PRESENT` or `LATE` by the same >10-minute rule), note `"Self-marked by code."`; also runs `creditMakeupOriginalSession`.
- **Notes / Edge Cases**:
  - Code format must be exactly 6 digits: `/^\d{6}$/` else `"Enter the 6-digit code."`
  - A wrong code and a right-code-wrong-student both return the same generic `"Invalid code."` — deliberately, so a code failure can't leak which class a code belongs to.
  - Already marked → `"You've already marked attendance for this class."` Outside the session's live window → `"This class is not currently in session."`
- **Improvement / Not Yet Built**: None identified.

## 3.4 Class Streams

### Workflow overview
Each class has its own page at `/tutor/classes/[courseOfferingId]` with six tabs: **Stream**,
**Classwork**, **Materials**, **Participants**, **Attendance**, **Settings**. Stream is a
Google-Classroom-style feed of posts scoped to that one `CourseOffering` — different sections
of the same subject never share a feed.

### Test Cases

#### TC-TUTOR-STREAM-001: Post an announcement (text and/or image)
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR
- **Steps**: Compose a post with body text and/or up to several images; submit.
- **Expected Outcome**: `ClassAnnouncement` created; each valid image becomes its own `ClassAnnouncementAttachment`.
- **Notes / Edge Cases**: Neither body nor an image → `fail("Write something or attach an image.")`. Each image is checked by `checkCommentImage`; any failing file aborts the whole post before creation.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-002: Schedule a post and set auto-archive
- **Precondition**: none.
- **Role**: TUTOR
- **Steps**: Set `scheduledAt` and `autoArchiveAt`.
- **Expected Outcome**: Post created with those timestamps; if `scheduledAt > now`, response message is `"Scheduled."` instead of `"Posted."`
- **Notes / Edge Cases**: `autoArchiveAt <= scheduledAt` → `fail("Auto-archive has to be after the post time.", { autoArchiveAt: ... })`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-003: Save a post as draft, then publish it
- **Precondition**: none.
- **Role**: TUTOR
- **Steps**: 1) Post with `intent=draft` → not visible to students. 2) `publishClassAnnouncement`.
- **Expected Outcome**: Draft creation returns `"Saved as draft."`; publishing sets `isDraft: false` and **resets `createdAt` to now** so it sorts/displays as if freshly posted rather than backdated to when the draft was started.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-004: Edit a post's body, timing, and attachments
- **Precondition**: Tutor authored the post (only tutors may edit — the action is `requireRoleForAction(Role.TUTOR)` only, no ADMIN).
- **Role**: TUTOR
- **Steps**: Edit body, add new images, remove existing attachment ids (including the special `"legacy"` id for the old single `attachmentUrl` column).
- **Expected Outcome**: `ok("Post updated.")`; `editedAt` stamped. Empty body → `fail("Write something first.", { body: ... })` — unlike creation, edit requires body text even if attachments remain (no image-only edit path).
- **Improvement / Not Yet Built**: Edit requiring a non-empty body even when only touching attachments/timing is a minor inconsistency worth confirming is intentional.

#### TC-TUTOR-STREAM-005: Archive / unarchive a post, including one that auto-archived
- **Precondition**: Post has either `archivedAt` set, or a lapsed `autoArchiveAt` (in the past) with `archivedAt` still null.
- **Role**: TUTOR
- **Steps**: Toggle archive.
- **Expected Outcome**: Both manual-archive and lapsed-auto-archive states are treated as "currently archived" for the toggle's purposes (`wasArchived` checks both). Un-archiving from a lapsed auto-archive also clears `autoArchiveAt` to null — otherwise the post would silently re-archive itself on the very next read.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-006: Pin / unpin a post (tutor-wide) vs personal pin (per-student)
- **Precondition**: none.
- **Role**: TUTOR for `togglePinClassAnnouncement` (visible to everyone); STUDENT for `togglePersonalAnnouncementPin` (visible only to that student).
- **Steps**: Toggle each independently.
- **Expected Outcome**: Pinned posts sort first. The two pin mechanisms are fully independent — a tutor's global pin does not affect any student's personal pin state and vice versa.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-007: Comment on a post, with image; reply thread
- **Precondition**: Student is actively enrolled, or user is the class's own tutor.
- **Role**: STUDENT or TUTOR
- **Steps**: Comment with text and/or image.
- **Expected Outcome**: `ClassAnnouncementComment` created. Same "text or image, not neither" rule as posts.
- **Notes / Edge Cases**: A student not actively enrolled in this offering → `fail("That class is not on your timetable.")` (checked via `assertCanReachOffering`).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-008: Delete a comment — self (student) vs any (tutor)
- **Precondition**: Comment exists and is not already soft-deleted.
- **Role**: STUDENT can delete only their own comment (`fail("You can only remove your own comment.")` otherwise); TUTOR can delete any comment on their own offering (moderation for profanity/harassment).
- **Steps**: `deleteClassAnnouncementComment`.
- **Expected Outcome**: Soft delete — `deletedAt`/`deletedById` stamped, original `body` retained in the DB so the tutor can still see what was said and who removed it, even though it no longer renders normally.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-009: Delete an entire post (tutor only)
- **Precondition**: Tutor authored/owns the post's offering.
- **Role**: TUTOR
- **Steps**: `deleteClassAnnouncement`.
- **Expected Outcome**: Hard delete of the post and (via cascade) its comments. `ok("Post removed.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-010: React to a post / comment (toggle)
- **Precondition**: Reachable offering per `assertCanReachOffering`.
- **Role**: STUDENT or TUTOR
- **Steps**: Tap an emoji from `REACTION_EMOJI`; tap the same one again.
- **Expected Outcome**: First tap creates/updates the reaction; a second tap of the **same** emoji removes it entirely (one reaction per person per post/comment, toggle semantics — not a picker that needs explicit clearing). A different emoji on a second tap replaces the first.
- **Notes / Edge Cases**: An emoji not in the app's allowed set → `fail("Not a reaction this app offers.")`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-STREAM-011: Gradebook "reply-to-comment" deep link works from a class post
- **Precondition**: A student has commented on a class post and is awaiting a reply.
- **Role**: TUTOR
- **Steps**: From Gradebook → Awaiting Replies, click "Reply" on a `Class Post` source row.
- **Expected Outcome**: Navigates to `/tutor/classes/<offeringId>?tab=stream&post=<announcementId>&replyName=<encoded name>` — lands directly on the Stream tab, scrolled/focused to that thread rather than making the tutor hunt for it.
- **Improvement / Not Yet Built**: None identified.

## 3.5 Classwork (Classes → Classwork tab)

### Workflow overview
The Classwork tab is a per-class read of the Homework and Quizzes the tutor has assigned to
this particular `CourseOffering` (each is created once per offering it's shared to — see
Homework/Quizzes sections below for the create flow). Clicking a homework or quiz item loads
its full detail (`HomeworkOverviewContent` / `QuizAnalyticsContent`) inline on this same page
rather than navigating out to the standalone `/tutor/homework` or `/tutor/quizzes` pages.

### Test Cases

#### TC-TUTOR-CW-001: Open a homework item's detail from Classwork
- **Precondition**: Tutor owns the offering; homework exists for it.
- **Role**: TUTOR
- **Steps**: Classes → [class] → Classwork tab → click a homework item (sets `?tab=classwork&homeworkId=<id>`).
- **Expected Outcome**: `getHomeworkOverviewForTutor` loads; not found → `notFound()`. Same content component (`HomeworkOverviewContent`) as the standalone Homework detail page.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-CW-002: Open a quiz item's analytics from Classwork
- **Precondition**: Tutor owns the offering; quiz exists for it.
- **Role**: TUTOR
- **Steps**: Classwork tab → click a quiz item (`?tab=classwork&quizId=<id>`).
- **Expected Outcome**: `getQuizAnalytics` loads via `QuizAnalyticsContent`; not found → `notFound()`.
- **Improvement / Not Yet Built**: None identified.

## 3.6 Homework

### Workflow overview
Homework is created against one or more `CourseOffering`s at once (must all be the **same
subject**, enforced by `assertOwnsOfferingsSameSubject`). Because the data model has no
"shared across offerings" concept, picking multiple classes duplicates the homework row once
per selected offering, each with its own independent due date, submissions and grading from
that point on. Students submit (with optional file attachments and a note), a tutor grades
with a score/feedback, and either side can leave a private comment thread per submission.

### Test Cases

#### TC-TUTOR-HW-001: Create homework assigned to multiple classes
- **Precondition**: All selected `courseOfferingIds` belong to the tutor and share the same subject.
- **Role**: TUTOR/ADMIN
- **Steps**: Fill title, description, due date, optional attachment link and/or material file uploads, optional postAt/closesAt, "Allow resubmit" toggle; pick multiple classes; submit.
- **Input Data**: `title` ≥3 chars; `courseOfferingIds` ≥1; `dueDate` required (schema `dateString`); `attachmentUrl` optional and must be a full URL if given.
- **Expected Outcome**: One `Homework` row per selected offering. Success message: `"Homework posted to <N> classes."` when >1, else `"Homework posted."`
- **Notes / Edge Cases**:
  - `closesAt <= postAt` → `fail("The close time has to be after the post time.", { closesAt: ... })`.
  - Uploaded material files are validated per-file by `checkHomeworkMaterialUpload`; a bad file aborts the whole create before any DB writes.
  - Materials are duplicated (re-uploaded/attached) per offering, matching the row duplication.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-HW-002: Delete homework, ownership enforced
- **Precondition**: Tutor owns the homework's offering.
- **Role**: TUTOR/ADMIN
- **Steps**: `deleteHomework`.
- **Expected Outcome**: Row and its material files deleted (uploads cleaned up via `deleteHomeworkMaterialUpload`). `ok("Homework removed.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-HW-003: Grade a homework submission
- **Precondition**: Submission exists; tutor owns the homework's offering.
- **Role**: TUTOR/ADMIN
- **Steps**: Enter a score and optional feedback.
- **Input Data**: `score` — coerced int ≥0.
- **Expected Outcome**: `gradedAt` stamped; `ok("Grade saved.")`
- **Notes / Edge Cases**: Score above the homework's `maxScore` (when set) → `fail("The score cannot be above <maxScore>.", { score: ... })`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-HW-004: Reply to a private homework comment thread
- **Precondition**: Homework exists; commenter is either the class's tutor or a student actively enrolled in that offering.
- **Role**: TUTOR or STUDENT
- **Steps**: Post a comment with text and/or image.
- **Expected Outcome**: `HomeworkComment` created against the correct `studentId` (self for a student; explicit pick required for a tutor — `fail("Pick a student.")` if omitted).
- **Notes / Edge Cases**: Student not enrolled → `"That class is not on your timetable."` Neither text nor image → `"Write something first."`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-HW-005: Student unsubmit gated by `allowResubmit`
- **Precondition**: Homework created with the "Allow resubmit" checkbox on/off.
- **Role**: STUDENT (documented here since the tutor sets the governing flag at creation)
- **Steps**: Student attempts `unsubmitHomework` after submitting.
- **Expected Outcome**: If `allowResubmit` is off → `fail("Your tutor has locked this homework once submitted.")` If on → submission reverts to `DRAFT`, and a `HomeworkUnsubmitLog` row is written that the tutor's own notification feed reads back from.
- **Improvement / Not Yet Built**: None identified.

## 3.7 Quizzes

### Workflow overview
Quizzes share the exact same multi-class duplication model as Homework
(`assertOwnsOfferingsSameSubject`, one `Quiz` row per selected offering). Question authoring
supports five types — `SINGLE`, `MULTISELECT`, `TEXT`, `TEXTAREA`, `NUMBER` — each with its own
Zod shape via a discriminated union. Auto-grading applies wherever an answer key exists;
free-text questions with no answer key count toward `maxScore` but not the initial `score`
until a tutor reads and adjusts it. Per-quiz flags control whether students see results/ranking
and whether a retake is allowed.

### Test Cases

#### TC-TUTOR-QZ-001: Create a quiz with mixed question types, assigned to multiple classes
- **Precondition**: Selected offerings share a subject and belong to the tutor.
- **Role**: TUTOR/ADMIN
- **Steps**: Add questions of each type; set title, instructions, due date; toggle Show Results to Student, Show Ranking to Student, Allow Retake, Randomize Questions; select multiple classes; submit.
- **Input Data**: `title` ≥3 chars; ≥1 question; each question needs a `prompt` ≥3 chars.
  - `SINGLE`/`MULTISELECT`: 2–6 non-blank `options`; `SINGLE` needs `correctIndex`, `MULTISELECT` needs ≥1 `correctIndices`.
  - `TEXT`/`TEXTAREA`: optional `minLength`/`maxLength`, `TEXT` optionally an exact-match `correctAnswer`.
  - `NUMBER`: optional `correctValue`.
- **Expected Outcome**: `prisma.quiz.createMany` — one row per offering. `"Quiz created for <N> classes."` when >1.
- **Notes / Edge Cases**: Malformed `questions` JSON → `fail("The question list could not be read. Try re-adding a question.")` Schema failure falls back to a generic message: `"Every question needs a prompt, at least two options, and a marked correct answer."` when Zod gives no specific `formErrors[0]`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-QZ-002: Auto-grading on submit (SINGLE / MULTISELECT / NUMBER / TEXT exact match)
- **Precondition**: Quiz has an answer key set per question.
- **Role**: STUDENT (documented here as it is the direct counterpart to the tutor's authored answer key)
- **Steps**: Submit answers of each type.
- **Expected Outcome**:
  - `SINGLE`: correct iff `selected === correctIndex`.
  - `MULTISELECT`: correct iff the *sorted* selected set exactly equals the sorted `correctIndices` set (order-independent, size-and-membership exact).
  - `NUMBER`: correct iff `value === correctValue` (only when a `correctValue` is set — otherwise never auto-scored).
  - `TEXT`: correct iff (`correctAnswer` set) and case-insensitive trimmed match. `TEXTAREA` is never auto-graded.
  - `score` = count of auto-correct answers; `maxScore` = total question count (not just auto-gradable ones).
- **Notes / Edge Cases**: `minLength`/`maxLength` violations on TEXT/TEXTAREA fail the whole submit with a per-question message. Every `isRequired` question (default true unless `required: false`) must have an answer or `fail("Answer every required question before submitting.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-QZ-003: Retake overwrites the same submission row
- **Precondition**: `allowRetake` is true; student previously submitted.
- **Role**: STUDENT
- **Steps**: Resubmit.
- **Expected Outcome**: Upsert on `(quizId, studentId)` — same row updated, not a new one (the unique constraint enforces at most one submission per student per quiz regardless). Retaking **clears prior grading**: `gradedAt: null, feedback: null` on the new attempt, since the earlier grade no longer applies to the new answers.
- **Notes / Edge Cases**: If `allowRetake` is false and a submission already exists → `fail("You have already submitted this quiz.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-QZ-004: Manual grading of a quiz submission (including free-text)
- **Precondition**: Submission exists; tutor owns the quiz's offering.
- **Role**: TUTOR/ADMIN
- **Steps**: Enter/override the score and feedback.
- **Expected Outcome**: Score capped at `maxScore` — over that → `fail("The score cannot be above <maxScore>.", { score: ... })` Otherwise `ok("Grade saved.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-QZ-005: Reply to a quiz submission comment thread
- **Precondition**: Submission belongs to the requesting student, or tutor owns its offering.
- **Role**: STUDENT or TUTOR
- **Steps**: Post a comment (text and/or image) on `postQuizSubmissionComment`.
- **Expected Outcome**: `QuizSubmissionComment` created.
- **Notes / Edge Cases**: A student attempting to comment on someone else's submission → `fail("That submission is not yours.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-QZ-006: Delete a quiz
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR/ADMIN
- **Steps**: `deleteQuiz`.
- **Expected Outcome**: `ok("Quiz removed.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-QZ-007: Export quiz results
- **Precondition**: Quiz exists, tutor owns it.
- **Role**: TUTOR
- **Steps**: Hit `/tutor/quizzes/[quizId]/export`.
- **Expected Outcome**: Uses `getQuizExportRows(quizId, tutorId)` to produce a downloadable export (route handler) — ownership scoped by tutorId in the query itself.
- **Improvement / Not Yet Built**: Verify the export route enforces ownership the same way the other quiz actions do (it takes `tutorId` as a query parameter — confirm it's derived from the session, not a client-suppliable value).

#### TC-TUTOR-QZ-008: Quiz analytics view
- **Precondition**: Quiz has ≥1 submission.
- **Role**: TUTOR
- **Steps**: Open `/tutor/quizzes/[quizId]` (or via Classwork tab).
- **Expected Outcome**: `getQuizAnalytics` renders per-question breakdowns (correct/incorrect distribution, timing from `questionTimings` where captured) via `QuizAnalyticsContent`.
- **Notes / Edge Cases**: `questionTimings` is best-effort client-captured data — a bad or missing payload is silently ignored (`try { JSON.parse(...) } catch { }` in `submitQuiz`) rather than failing the submission, so analytics simply shows no timing for that submission.
- **Improvement / Not Yet Built**: None identified.

## 3.8 Materials

### Workflow overview
Course materials (files or links) are added to one or more classes at once, mirroring the
homework/quiz sharing pattern — one `CourseMaterial` row per selected offering. The
"Share Across" picker offers every other class the tutor teaches; classes of a **different**
subject are still shown (for visibility/context) but greyed out and unselectable, matched by
subject **name** rather than subject row id (since the same subject name exists as a separate
row per Standard, e.g. "Mathematics" Form 4 vs Form 5).

### Test Cases

#### TC-TUTOR-MAT-001: Add a material by file upload, shared across sibling classes
- **Precondition**: Tutor owns all selected `courseOfferingIds`, which share a subject.
- **Role**: TUTOR/ADMIN
- **Steps**: Upload one or more files, tick additional same-subject classes to share with, submit.
- **Expected Outcome**: One `CourseMaterial` row created per selected offering per file. With a single file and a title ≥3 chars typed, that title is used; with multiple files, each keeps its own file name (stripped of extension) as the title, since one typed title can't cover several files. Success message reflects file count and class count: `"<N> materials added across <M> classes."` / `"Material added."` etc.
- **Notes / Edge Cases**:
  - No class selected → `fail("Choose a class.")`
  - Neither a file nor a link provided → `fail("Upload a file or paste a link.", { fileUrl: ... })`
  - No file and title <3 chars → `fail("Give the material a title.", { title: "Too short." })`
  - Each file individually checked by `checkHomeworkMaterialUpload`.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-MAT-002: Add a material by pasted link
- **Precondition**: none.
- **Role**: TUTOR/ADMIN
- **Steps**: Paste a URL instead of uploading a file.
- **Input Data**: `fileUrl` must match `/^https?:\/\//`.
- **Expected Outcome**: `CourseMaterial` created with `fileUrl` set directly, no upload step.
- **Notes / Edge Cases**: A non-URL string → `fail("Enter a full link to the file.", { fileUrl: "Must start with http:// or https://" })`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-MAT-003: Cross-subject sibling classes are visible but not selectable
- **Precondition**: Tutor teaches classes in ≥2 different subjects.
- **Role**: TUTOR
- **Steps**: Open the Share Across picker on a Subject-A class.
- **Expected Outcome**: Subject-B classes are listed (for context) but rendered disabled/greyed — cannot be ticked. Matching is by subject **name**, so two same-named classes across different Standards both remain selectable together.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-MAT-004: Delete a material
- **Precondition**: Tutor owns the material's offering.
- **Role**: TUTOR/ADMIN
- **Steps**: `deleteCourseMaterial`.
- **Expected Outcome**: Row deleted; underlying upload removed via `deleteHomeworkMaterialUpload`. `ok("Material removed.")`
- **Improvement / Not Yet Built**: None identified.

## 3.9 Participants

### Workflow overview
The Participants tab is a tutor's full roster management for one class: adding students
directly (immediate, no student action), inviting them (student must accept), removing an
active student, or cancelling an unanswered invite. Every path re-runs the same capacity and
timetable-clash checks a self-enrolment would.

### Test Cases

#### TC-TUTOR-PART-001: Add students directly to a class
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR/ADMIN
- **Steps**: Select ≥1 student, submit `addStudentToClass`.
- **Expected Outcome**: Each student passing capacity+clash checks is upserted to `ACTIVE` immediately, no acceptance step. `"Added <N> student(s)."`
- **Notes / Edge Cases**:
  - No students selected → `fail("Pick at least one student to add.")`
  - Class already at `capacity` → that student is silently skipped (loop `continue`s on `denied`), not a hard failure — if **all** picked students are denied, response is `fail("Nobody could be added — check capacity and timetable clashes.")`
  - A student already booked into another class overlapping this day/time → skipped with the same "already booked into <Subject> at the same time" reasoning internally.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-PART-002: Invite students (requires acceptance)
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR/ADMIN
- **Steps**: `inviteStudentsToClass`.
- **Expected Outcome**: Enrolment upserted to `INVITED` (not `ACTIVE`) for students passing the same capacity/clash checks. `"Invited <N> student(s)."`
- **Notes / Edge Cases**: Same partial-success/all-denied behavior as Add.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-PART-003: Cancel an unanswered invite
- **Precondition**: Invite is still `INVITED` (not yet accepted/declined).
- **Role**: TUTOR/ADMIN
- **Steps**: `cancelClassInvite`.
- **Expected Outcome**: `Enrolment` row deleted (`deleteMany` scoped to `status: INVITED`). `ok("Invite withdrawn.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-PART-004: Remove an active student
- **Precondition**: Student is `ACTIVE` in the class.
- **Role**: TUTOR/ADMIN
- **Steps**: `removeStudentFromClass`.
- **Expected Outcome**: Status → `DROPPED`, `droppedAt` stamped, `dropReason: "Removed by tutor."` (soft — not deleted).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-PART-005: Student accepts / declines an invite
- **Precondition**: `INVITED` enrolment exists for this student/offering.
- **Role**: STUDENT
- **Steps**: `acceptClassInvite` or `declineClassInvite`.
- **Expected Outcome**: Accept re-runs capacity+clash checks (time may have passed since the invite was sent) — if they now fail, the invite cannot be accepted and the specific denial reason is returned. Accept → status `ACTIVE`, `enrolledAt` stamped, `"Joined <Subject>."` Decline → the `INVITED` row is deleted outright (not kept as a "declined" record), so the tutor is free to invite again later.
- **Notes / Edge Cases**: Invite no longer in `INVITED` state (already answered, withdrawn) → `fail("That invitation is no longer available.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-PART-006: Classmates visibility toggle
- **Precondition**: Tutor owns the offering.
- **Role**: TUTOR/ADMIN
- **Steps**: `setShowClassmatesToStudents` toggled on/off.
- **Expected Outcome**: Controls only the student-facing Classmates tab — the tutor's own Participants tab always shows the full roster regardless of this setting.
- **Improvement / Not Yet Built**: None identified.

## 3.10 Attendance tab (within Class Streams)

### Workflow overview
A per-class equivalent of the standalone Attendance page — same picker+roster pattern, scoped
to this one `CourseOffering`'s own sessions, defaulting to the most recent session.

### Test Cases

#### TC-TUTOR-CLSATT-001: Mark attendance from within the class page
- **Precondition**: Tutor owns the class; a session exists.
- **Role**: TUTOR
- **Steps**: Classes → [class] → Attendance tab → pick a session → mark roster.
- **Expected Outcome**: Identical behavior/validation to the standalone Attendance flow (Section 3.3) — same `markAttendance` action, same ownership re-check via `assertOwnsOffering` even though the session list is already scoped.
- **Improvement / Not Yet Built**: None identified.

## 3.11 Settings tab (within Class Streams)

### Workflow overview
Two independent per-class settings blocks: **Exam Submission** (title + on/off toggle, saved
together under one Save button) and **Archived Visibility** (a lone auto-submitting toggle,
since it has nothing else to pair a Save button with).

### Test Cases

#### TC-TUTOR-CLSSET-001: Turn on Exam Submission with a required title
- **Precondition**: Tutor owns the class.
- **Role**: TUTOR/ADMIN
- **Steps**: Check "Allow students to submit school exam results", enter a Form Title, Save.
- **Expected Outcome**: `updateExamSubmissionSettings` sets `examSubmissionEnabled: true` and `examSubmissionTitle`. **Off by default** on any class (never set by the timetable form). `ok("Settings saved.")`
- **Notes / Edge Cases**: Blank title → `fail("Give the form a title.")`, even when leaving the toggle off — the title is required by the action regardless of the enabled state.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-CLSSET-002: Archived Visibility toggle auto-submits
- **Precondition**: Tutor owns the class.
- **Role**: TUTOR/ADMIN
- **Steps**: Toggle the "Show this class to students once archived" switch.
- **Expected Outcome**: `setArchivedVisibleToStudents` fires immediately on change (no separate Save button) via `formRef.current?.requestSubmit()`. Controls only whether enrolled students can still browse to an already-archived class on their own Classes → Archived filter — has no bearing on the live timetable either way.
- **Improvement / Not Yet Built**: None identified.

## 3.12 Gradebook

### Workflow overview
Gradebook is a single, filterable worklist rather than a spreadsheet: **Awaiting Grading**
(pending quiz + homework submissions, sorted oldest-submitted-first), **School Results Awaiting
Review** (student-submitted school exam scores against a class's Exam Submission form),
and **Awaiting Replies** (private homework comments and class-post replies still waiting on
the tutor, newest-first). A `?student=` query param can pin the whole page to one student, with
a "Clear Filter" action to return to the full view.

### Test Cases

#### TC-TUTOR-GB-001: Awaiting Grading lists pending quiz and homework submissions with provisional scores
- **Precondition**: ≥1 ungraded submission of each kind exists.
- **Role**: TUTOR
- **Steps**: Load Gradebook.
- **Expected Outcome**: Quiz rows show a provisional auto-score as `"<score>/<maxScore> (auto)"` even before a tutor confirms it; homework rows show `"—"` (no auto-score concept for homework). Rows link to the matching grading page.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-GB-002: Filter Gradebook by Standard, Subject, and single Student
- **Precondition**: Tutor teaches multiple Standards/Subjects.
- **Role**: TUTOR
- **Steps**: Apply `standard`/`subject` filters (only shown if >1 option exists); or arrive via a `?student=<id>` deep link (e.g. from Student Performance).
- **Expected Outcome**: All four worklists (grading, school results, replies, stream replies) are filtered consistently; page description swaps to `"Showing <Student Name> only."` and a "Clear Filter" button appears.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-GB-003: Review a pending school exam result — approve
- **Precondition**: `TestResult` with `source: SCHOOL`, `status: PENDING` exists for a subject/student this tutor teaches.
- **Role**: TUTOR/ADMIN
- **Steps**: `reviewSchoolTestResult` with `decision: APPROVED`.
- **Expected Outcome**: `status → APPROVED`, `reviewedById`/`reviewedAt` stamped, optional `reviewNote`. `ok("Result approved.")`
- **Notes / Edge Cases**: A tutor may only review a subject they actually teach this specific student in (re-checked server-side, same pattern as `createTestResult`) → `fail("You can only review a result for a subject you teach this student.")` A result already reviewed, or not `SCHOOL`/`PENDING` → `fail("That result has already been reviewed.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-GB-004: Review a pending school exam result — reject with a note
- **Precondition**: Same as above.
- **Role**: TUTOR/ADMIN
- **Steps**: `decision: REJECTED`, optional `reviewNote`.
- **Expected Outcome**: `status → REJECTED`. `ok("Result rejected.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-GB-005: Awaiting Replies distinguishes Private Comment vs Class Post source
- **Precondition**: Both a homework private comment and a class-stream comment await reply.
- **Role**: TUTOR
- **Steps**: Load Gradebook, inspect the Awaiting Replies table.
- **Expected Outcome**: `source` column shows "Private Comment" (homework thread) or "Class Post" (stream comment); Reply link for a Class Post routes with `?tab=stream&post=<id>&replyName=<name>` (see TC-TUTOR-STREAM-011), while a Private Comment routes to `/tutor/homework/<id>/<studentId>`.
- **Improvement / Not Yet Built**: None identified.

## 3.13 Student Performance

### Workflow overview
`/tutor/students` is a paginated, searchable table of every student the tutor teaches, showing
per-student attendance rate and test average, with page-level rollup stat cards (Students You
Teach, Average Attendance, Need Attention). A tutor can record a school test result directly
from here via a dialog, and drill into an individual `/tutor/students/[studentId]` detail page.

### Test Cases

#### TC-TUTOR-SP-001: Rollup stats describe the visible page, not the whole roster
- **Precondition**: Tutor teaches more students than fit on one page.
- **Role**: TUTOR
- **Steps**: Load Student Performance, note the stat cards, then page forward.
- **Expected Outcome**: "Average Attendance" and "Need Attention" are computed only from `rows` — the current page — explicitly, and the description text under Average Attendance says "On this page" to make that scope clear. "Students You Teach" uses `total`, the true full count across all pages.
- **Notes / Edge Cases**: "Need Attention" = attendance <75% OR test average <50% (either condition alone qualifies).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-SP-002: Search and filter by Standard
- **Precondition**: none.
- **Role**: TUTOR
- **Steps**: Use `StudentsTable`'s search box and grade filter.
- **Expected Outcome**: Table narrows via `getTutorStudentsPaged` server-side pagination/filtering.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-SP-003: Record a test result from Student Performance (`createTestResult`)
- **Precondition**: Tutor teaches the chosen student in the chosen subject.
- **Role**: TUTOR/ADMIN
- **Steps**: Open the Test Result dialog, pick student + subject, enter test name/score/maxScore/remarks/date.
- **Expected Outcome**: `TestResult` created, `recordedById` stamped (audit trail — a grade has no correcting entry, so the recorder is what's tracked instead).
- **Notes / Edge Cases**:
  - `score > maxScore` → `fail("The score cannot be above the maximum.", { score: ... })`
  - Tutor filing under a subject they don't actually teach this student in → `fail("You can only record a result for a subject you teach this student.")` — prevents e.g. a Maths tutor filing a Chemistry grade that would then surface on the student's results page under Chemistry. ADMIN is exempt from this specific check.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-SP-004: Student detail page filters (subject/month/status/score/source)
- **Precondition**: Student has enrolment, attendance, and results history.
- **Role**: TUTOR
- **Steps**: Open `/tutor/students/[studentId]`, apply the various filter widgets across its sections.
- **Expected Outcome**: `getStudentDetailForTutor` scoped data narrows per filter, mirroring the filter patterns used elsewhere in the app (All Subjects / All Months / All Statuses / All Scores / Any Time / All Sources).
- **Improvement / Not Yet Built**: None identified.

## 3.14 Replacements (whole-class reschedule)

### Workflow overview
Replacement Classes moves an **entire scheduled session** — not one student's personal makeup
(that's the student-side `requestSessionReplacement` in Section 3.15, a completely separate
model, `SessionReplacementRequest`) — to a new date/time/room. The tutor (or a student, or an
admin) proposes it via `requestReplacement`; an Admin approves or rejects via
`reviewReplacementRequest`. Approval is the only step that actually mutates the timetable:
it cancels the original `ClassSession` and creates a brand new one linked back via
`replacementForSessionId`, inside a single `$transaction` alongside marking the request
`APPROVED` and auto-rejecting any now-impossible competing pending requests.

### Test Cases

#### TC-TUTOR-REPL-001: Tutor proposes a replacement date/time for a session on their own timetable
- **Precondition**: Tutor owns the session's offering (`getReschedulableSessions` scopes to `SCHEDULED` sessions with no existing `PENDING` replacement request).
- **Role**: TUTOR
- **Steps**: Pick a session, propose a new date/start/end/room, give a reason; submit `requestReplacement`.
- **Input Data**: `proposedEndTime > proposedStartTime` (schema-enforced); `reason` optional at request time.
- **Expected Outcome**: `ReplacementClassRequest` created, `PENDING`. `ok("Replacement requested. An admin will review it.")`
- **Notes / Edge Cases**:
  - A second request for the same original session while one is already `PENDING` → `fail("A replacement request for that class is already awaiting approval.")`
  - Proposed date on a Sunday → `fail(..., { proposedDate: "The center is closed on Sundays. Pick a different date." })`
  - Proposed date matches a configured `Holiday` → `fail(..., { proposedDate: "The center is closed for <Holiday> that day. Pick a different date." })`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-REPL-002: Admin approval creates the new session and cancels the old one
- **Precondition**: `PENDING` request exists; proposed date is a working day, no holiday.
- **Role**: ADMIN
- **Steps**: `reviewReplacementRequest` with `decision: APPROVED`.
- **Expected Outcome**: Transaction: original `ClassSession.status → CANCELLED`; new `ClassSession` created for the proposed date/time/room with `replacementForSessionId` pointing back; request `→ APPROVED`. `ok("Approved. The replacement class is on the timetable and enrolled students will see it.")`
- **Notes / Edge Cases**:
  - A same-class session already exists on the proposed date → `fail("That class already has a session on the proposed date. Ask for a different date.")`
  - Tutor clash: another active offering by the same tutor overlaps the proposed date/time → `fail("<Tutor> already teaches <Subject> at that time on the proposed date. Pick a different time.")`
  - Room clash (checking the effective room — a session's own `room` override if set, else its offering's usual room) → `fail("<Room> is already booked for <Subject> at that time on the proposed date. Pick a different room or time.")`
  - **Competing pending requests** for the same tutor or room at an overlapping proposed time on the same date are auto-rejected in the same transaction, with `reviewNote: "Auto-rejected: the tutor or room was booked by another approved replacement for that time."` — reflected in the success message: `"...and <N> competing request(s) for the same slot were auto-rejected."`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-REPL-003: Admin rejects a replacement request
- **Precondition**: `PENDING` request.
- **Role**: ADMIN
- **Steps**: `reviewReplacementRequest` with `decision: REJECTED`.
- **Expected Outcome**: `status → REJECTED`, no timetable mutation. `ok("Request rejected.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-REPL-004: A student can also request a replacement for their own class
- **Precondition**: Student is actively enrolled in the session's offering.
- **Role**: STUDENT
- **Steps**: Same `requestReplacement` action, different caller role.
- **Expected Outcome**: Allowed — `requireRoleForAction(Role.TUTOR, Role.STUDENT, Role.ADMIN)` permits all three. A student not enrolled → `fail("That class is not on your timetable.")`
- **Improvement / Not Yet Built**: This action is shared across three roles with a single audit trail (`requestedById`) — confirm the UI on the Admin review side clearly surfaces which role/person actually filed each request, since "Requested by <name>" is the only distinguishing field rendered on the tutor's own Replacements page.

## 3.15 Cover Board

### Workflow overview
Cover is volunteer-driven, not admin-assigned: when a tutor's MC is approved, any of their
classes left uncovered appear on every *other* tutor's Cover Board. A tutor applies
(`applyToCover`); an Admin picks a winner (`reviewCoverRequest`), which auto-rejects the other
applicants for that same slot in one transaction. It is explicitly paid work and requires an
active opt-in from the covering tutor, rather than being silently assigned.

### Test Cases

#### TC-TUTOR-COV-001: Apply to cover an open class
- **Precondition**: `MCCover` slot exists with no `coverTutorId` yet assigned; applicant is not the tutor whose own leave created the slot.
- **Role**: TUTOR
- **Steps**: `applyToCover` with an optional note.
- **Expected Outcome**: `MCCoverRequest` upserted `PENDING`. `ok("Applied. An admin will confirm before the class.")` — an upsert means changing your mind and re-applying after withdrawing is not an error.
- **Notes / Edge Cases**:
  - Slot already has a `coverTutorId` → `fail("Somebody has already been assigned to that class.")`
  - Applying to cover your own leave → `fail("That is your own leave — you cannot cover it.")`
  - A timetable clash with the tutor's own existing classes at that day/time → `fail("You already teach a class at that time. Check your own timetable first.")` — this is exactly the "Open to You" vs "clashes" split shown in the Cover Board's stat cards.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-COV-002: Withdraw a pending cover application
- **Precondition**: Own request is still `PENDING`.
- **Role**: TUTOR
- **Steps**: `withdrawCoverRequest`.
- **Expected Outcome**: Row deleted. `ok("Application withdrawn.")`
- **Notes / Edge Cases**: Scoped strictly to the caller's own request — an id for a colleague's request, or one already decided, → `fail("That application has already been decided.")` (the `deleteMany` matches zero rows).
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-COV-003: Cover Board stat cards reflect Open/Applied/Confirmed
- **Precondition**: Mix of open, applied-to, and won cover slots.
- **Role**: TUTOR
- **Steps**: Load `/tutor/cover`.
- **Expected Outcome**: "Open to You" = slots with no clash; "You Have Applied For" = own `PENDING` requests; "Confirmed" = own `APPROVED` requests (also visible on the tutor's own Timetable once won).
- **Improvement / Not Yet Built**: None identified.

## 3.16 Application (hub) & MC Application

### Workflow overview
`/tutor/application` is a launcher grid, not a form itself: MC Application, Teaching New
Subject, Cover Board, and Replacement Classes each link out to their own page/flow; a fifth
tile, **Parking Slot**, is a visibly disabled "Coming soon" card with `href: null` and no
backing action at all.

MC Application uses the same `submitMCApplication` flow shared by every staff-ish role
(TUTOR/STUDENT/DRIVER/PARENT/ADMIN). For a tutor, `dayPart` (FULL/AM/PM) and a `leaveTypeId`
drawing on that leave type's balance are both required (unlike a student, who has no
entitlement to draw from).

### Test Cases

#### TC-TUTOR-APP-001: Submit an MC application against a specific leave type
- **Precondition**: An active `LeaveType` exists.
- **Role**: TUTOR
- **Steps**: Fill dateFrom/dateTo, reason, dayPart, leaveTypeId, optional attachment; submit.
- **Expected Outcome**: `MCApplication` created with `applicantRole: TUTOR`. If filed from the full-page form with a `returnTo` path, the action redirects back there on success. `ok("MC submitted. You'll see the decision here once an admin reviews it.")`
- **Notes / Edge Cases**:
  - `leaveTypeId` missing (staff role) → `fail("Choose which leave this comes out of.", { leaveTypeId: "Pick a leave type." })`
  - `leaveTypeId` referencing an inactive/nonexistent type → `fail("That leave type is not available.", { leaveTypeId: "Pick one from the list." })`
  - Attachment fails validation → `checkMCUpload` error surfaced under the `attachment` field.
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-APP-002: Application hub shows Parking Slot as a disabled stub
- **Precondition**: none.
- **Role**: TUTOR
- **Steps**: Load `/tutor/application`.
- **Expected Outcome**: The Parking Slot card renders with reduced opacity, a "Coming soon" badge, and is not a `<Link>` (no `href`) — clicking it does nothing.
- **Improvement / Not Yet Built**: **Parking Slot is a known, intentionally-unbuilt feature** — see Appendix.

## 3.17 Teaching New Subject (Subject Application)

### Workflow overview
A tutor requests approval to teach a subject they don't currently have; an Admin
approves/rejects. Approval also grants the actual `TutorSubject` row atomically in the same
transaction as marking the request approved, so a tutor can immediately go create a class in
that subject the moment it's approved.

### Test Cases

#### TC-TUTOR-SUBJ-001: Request to teach a new subject
- **Precondition**: Tutor is not already approved for the subject, and has no existing `PENDING` request for it.
- **Role**: TUTOR
- **Steps**: `requestToTeachSubject` with subject + reason.
- **Expected Outcome**: `SubjectTeachingRequest` created `PENDING`. `ok("Request sent. You'll see the admin's decision here.")`
- **Notes / Edge Cases**:
  - Already approved for that subject → `fail("You are already approved to teach that subject.")`
  - Already has a `PENDING` request for it → `fail("You already have a pending request for that subject.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-SUBJ-002: Withdraw a pending subject request
- **Precondition**: Own request, still `PENDING`.
- **Role**: TUTOR
- **Steps**: `withdrawTeachingRequest`.
- **Expected Outcome**: Row deleted. `ok("Request unsubmitted.")`
- **Notes / Edge Cases**: Already-reviewed request → `fail("A request that has already been reviewed cannot be unsubmitted.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-SUBJ-003: Admin approves — `TutorSubject` is granted atomically
- **Precondition**: `PENDING` request.
- **Role**: ADMIN
- **Steps**: `reviewTeachingRequest` with `decision: APPROVED`.
- **Expected Outcome**: `$transaction` updates the request to `APPROVED` **and** upserts a `TutorSubject` row for that tutor/subject in the same commit — no window where the request shows approved but the tutor still can't create a class in it.
- **Improvement / Not Yet Built**: None identified.

## 3.18 Messages

### Workflow overview
Tutor messaging is deliberately one-directional in v1: **only a parent can start a new
thread** with a tutor who teaches their child; a tutor's Messages page is purely a reply
surface for threads that already exist. There is no tutor-initiated messaging and no
tutor-to-student direct messaging in this build.

### Test Cases

#### TC-TUTOR-MSG-001: Tutor replies to an existing parent thread
- **Precondition**: A `MessageThread` already exists (created by a parent).
- **Role**: TUTOR
- **Steps**: Open Messages, pick a thread, send a reply.
- **Expected Outcome**: Caller verified as an actual participant (`thread.tutor.userId === user.id` via the `OR` clause) before the message is created; `fail` (via `AuthorizationError`) if not a participant. `ok("Message sent.")`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-MSG-002: A tutor cannot start a brand-new thread
- **Precondition**: No existing thread with a given parent/student.
- **Role**: TUTOR
- **Steps**: Attempt `sendMessage` with no `threadId`.
- **Expected Outcome**: `fail("Only a parent can start a new thread in v1.")` — explicit v1 scoping in the code comment/message itself.
- **Improvement / Not Yet Built**: **Tutor-initiated messaging is an explicit, code-acknowledged v1 limitation** — see Appendix.

## 3.19 Settings (Profile + Sidebar Order)

### Workflow overview
Settings covers self-service profile editing (contact details, NRIC, sign-in email — role and
status stay admin-only and never reach this form) and a drag-and-drop sidebar reorder that
persists per-user.

### Test Cases

#### TC-TUTOR-SET-001: Update own profile info
- **Precondition**: none.
- **Role**: TUTOR (also STUDENT — same action)
- **Steps**: Edit profile fields on `/tutor/settings/profile`, save.
- **Expected Outcome**: `updateProfileInfo` validates via `profileInfoSchema`; only fields that exist on the tutor's profile record are updated. Validation failure → `fail("Check the highlighted fields.", ...)`
- **Improvement / Not Yet Built**: None identified.

#### TC-TUTOR-SET-002: Drag-reorder the sidebar nav
- **Precondition**: none.
- **Role**: TUTOR or STUDENT (`updateSidebarOrder` is scoped to these two roles only)
- **Steps**: On `/tutor/settings/sidebar-order`, drag nav items into a new order, save.
- **Expected Outcome**: `User.sidebarOrder` set to the submitted `href` array. `ok("Sidebar order saved.")`
- **Notes / Edge Cases**: The submitted order is validated against `NAV_BY_ROLE[user.role]` — every valid href for the role must be present exactly once; any mismatch in count (a stale list missing a newly-added nav item, or containing a removed one) → `fail("That order looks out of date — refresh and try again.")` This means the client cannot smuggle in an href belonging to a different role, nor drop/duplicate an item.
- **Improvement / Not Yet Built**: None identified.

---

# Appendix: Known Gaps & Future Work (Tutor Module)

- **Parking Slot** (`app/(tutor)/tutor/application/page.tsx`): listed in the `APPLICATION_TYPES`
  array with `href: null` and a "Coming soon" badge. This is a genuine, intentional UI stub
  with **no backing action or route at all** — not a bug, but not built.
- **Tutor-initiated messaging**: `sendMessage` in `lib/actions/messages.ts` explicitly returns
  `fail("Only a parent can start a new thread in v1.")` when a tutor (or anyone but a parent)
  tries to start a new thread. The code comment frames this as a deliberate v1 scope cut, not
  an oversight — worth confirming with product whether tutor-initiated messaging (to a parent,
  or a direct tutor→student channel, which does not exist anywhere in this module) is planned.
- **`allowSelfCheckIn` has no tutor-facing control**: `lib/actions/timetable.ts`'s
  `saveCourseOffering` comment states plainly that "No UI sets this anymore (Section: tutor
  screens carry no money or self-check-in controls) — preserved as-is on an edit, off by
  default on a brand new class." The geofenced self-check-in and attendance-code backend logic
  (Sections 3.3 TC-ATT-009/010/011/012) is fully built and functional, but there is currently no
  way for a tutor (or evidently an admin) to flip `allowSelfCheckIn` on for a class through the
  UI — it can only be true via direct DB seeding/legacy data. This is worth flagging as either a
  missing settings control or an intentionally deprecated feature that should be removed.
- No other explicit `TODO`/`FIXME`/"not yet implemented" markers were found in the tutor-scoped
  action files (`timetable.ts`, `attendance.ts`, `coursework.ts`, `classParticipants.ts`,
  `classStream.ts`, `sessionReplacement.ts`, `replacement.ts`, `messages.ts`, `teaching.ts`,
  `mc.ts`) or in `lib/queries/tutor.ts`. One incidental "not yet" appears in a doc comment for
  `getUngradedHomeworkSubmissions` ("Homework handed in but not yet scored") — descriptive
  prose, not a gap marker.
- All six Class Streams tabs (Stream, Classwork, Materials, Participants, Attendance, Settings)
  have real backing queries and actions — no stub tabs found.
- The `/tutor/timetable/archive` route is not a stub either; it is a deliberate redirect to the
  merged Classes page (`app/(tutor)/tutor/timetable/archive/page.tsx`), consistent with the
  Classes-page Status filter described in Section 3.2.


---

# Section 4: Student Module

## Workflow overview

The student is the primary end-user of the tuition center's day-to-day operations. A typical lifecycle: the student browses **Enrolment** to pick a class slot for a subject in their grade, enrolls (or requests a class change if already sitting a different slot of the same subject), and the class then appears on their weekly **Timetable**. Each week they attend classes, either checked in by their tutor or self-checking in (geofence or 6-digit code). On the **Classes** page (one card per active enrolment, with an Active/Archived status filter) they open a class to read its **Stream** (announcements, comments, reactions), do **Classwork** (homework submissions, quizzes), download **Materials**, see **Classmates** (if the tutor allows it), review their own **Attendance** for that class, and — if the tutor has switched it on for that class — submit a school exam score under **Exam Submission**. If a scheduled class can't be attended, the student can **Request Reschedule** for a one-time makeup session with the same subject (preferably the same tutor), subject to admin approval. Missed classes, MC leave applications, and permanent class-change requests are also available from the **Application** hub. Attendance, once marked (by tutor, self-check-in, code, or credited via an approved reschedule), rolls up into the **Attendance** page's overall percentage and by-subject breakdown, and feeds **Fees** invoicing indirectly (fees are not auto-adjusted for attendance). **Test Results** shows both center-graded (auto-approved) and school-submitted (tutor-reviewed) scores. Students who take the center's transport can reserve a seat, watch the pickup stepper progress live, and rearrange/cancel subject to a lead-time lock. **Settings** lets a student maintain their own profile (including NRIC-derived date-of-birth/gender autofill and linking a parent/guardian account) and personalize their own sidebar order.

---

## 4.1 Timetable

### Workflow overview
`app/(student)/student/timetable/page.tsx` shows a week-by-week (via `WeekNav` + `?week=` offset) list of the student's `ClassSession`s, grouped by day, sourced from `getWeekSessions`. Each session shows an attendance-derived badge (Cancelled / Attended / Unattended / Leave / none), a "Replacement" badge if `replacementForSessionId` is set, subject, tutor, time, and room. A **Request Reschedule** button (`RequestRescheduleButton.tsx`) appears on a session card only when all of the following hold (exact condition from `page.tsx` line ~134):
- `session.status === "SCHEDULED"`, and
- `session.date > today` **OR** (`session.date === today` **AND** `nowMinutes < session.startTime`) — i.e. the session is strictly in the future (a today session that has already started does not get the button here).

Clicking the whole session card row (except the button) links to that class's own page (`/student/classes/[courseOfferingId]`).

### Test Cases

#### TC-STUDENT-TIMETABLE-001: View current week's timetable
- **Precondition**: Student is enrolled in at least one active class with sessions this week.
- **Role**: STUDENT
- **Steps**: 1. Log in as student. 2. Navigate to `/student/timetable`.
- **Input Data**: None.
- **Expected Outcome**: Days with sessions (plus today, even if empty) are shown; each session shows subject, tutor, time range, room (if any). Today's card shows a "Today" badge.
- **Notes / Edge Cases**: A day with zero sessions is hidden unless it is today.
- **Improvement / Not Yet Built**: None identified.

#### TC-STUDENT-TIMETABLE-002: Navigate to a future/past week
- **Precondition**: Student has sessions scheduled beyond the current week.
- **Role**: STUDENT
- **Steps**: 1. Open Timetable. 2. Use `WeekNav` to go forward/back a week (`?week=1`, `?week=-1`, etc).
- **Input Data**: `week` query param.
- **Expected Outcome**: Sessions for the selected week's Mon–Sun range are shown, computed from `startOfWeek(weekOffset)`.
- **Notes / Edge Cases**: Non-numeric `week` values fall back to `0` (`Number(week ?? 0) || 0`).

#### TC-STUDENT-TIMETABLE-003: Attendance badge reflects the right state
- **Precondition**: A past session has been marked PRESENT/LATE/ABSENT/EXCUSED, or CANCELLED, or is untouched.
- **Role**: STUDENT
- **Steps**: View timetable for the week containing that session.
- **Input Data**: N/A.
- **Expected Outcome**: CANCELLED session shows "Cancelled" (error tone) regardless of any attendance row (cancelled beats a mark). PRESENT/LATE shows "Attended" (success). ABSENT shows "Unattended" (error). EXCUSED shows "Leave" (warning). A future/unmarked session shows no badge.
- **Notes / Edge Cases**: `attendanceLabel()` explicitly checks CANCELLED first.

#### TC-STUDENT-TIMETABLE-004: Request Reschedule button visibility — future SCHEDULED session
- **Precondition**: A SCHEDULED session dated tomorrow (or later today before its start time).
- **Role**: STUDENT
- **Steps**: View the timetable week containing this session.
- **Input Data**: N/A.
- **Expected Outcome**: "Request Reschedule" button is visible on that session's card.
- **Notes / Edge Cases**: For a today session, the button only shows if `nowMinutes < session.startTime`.

#### TC-STUDENT-TIMETABLE-005: Request Reschedule button hidden — already-started or past session
- **Precondition**: A SCHEDULED session today whose start time has already passed, or any past-dated session.
- **Role**: STUDENT
- **Steps**: View the corresponding week.
- **Input Data**: N/A.
- **Expected Outcome**: No "Request Reschedule" button on that card (even though the session may still be reschedulable via the Application > Reschedule Class entry point — see 4.2).
- **Notes / Edge Cases**: This is an intentional UI-only restriction on the Timetable page; `getReschedulableSession` itself does not require the session to be in the future, only `status === "SCHEDULED"`.

#### TC-STUDENT-TIMETABLE-006: Request Reschedule button hidden — CANCELLED session
- **Precondition**: A session with `status: "CANCELLED"`.
- **Role**: STUDENT
- **Steps**: View that session's card.
- **Expected Outcome**: No Request Reschedule button (status must be exactly "SCHEDULED").

---

## 4.2 Reschedule Flow (Timetable / Application entry points)

### Workflow overview
This is a one-time makeup for a single missed or about-to-be-missed class — distinct from a permanent class change (4.4) or an admin-driven whole-class replacement. It is reached from two places that both land on the same page, `/student/timetable/reschedule/[sessionId]`:
1. **Timetable** — the "Request Reschedule" button on a future SCHEDULED session (4.1).
2. **Application > Reschedule Class** (`/student/application/reschedule`) — lists the student's **Missed Class**es (`getMissedSessionsForStudent`: SCHEDULED-status sessions whose date/time has passed, with no PRESENT/LATE/EXCUSED attendance mark and no existing PENDING/APPROVED replacement request already covering them) plus a searchable/filterable list of **Upcoming Classes** (`getUpcomingSessionsForStudent`). Each row links to the same reschedule page for that `sessionId`.

The page calls `getReschedulableSession(studentId, sessionId)` (`lib/queries/student.ts`), which:
- Confirms the session belongs to the student (active enrolment in its `courseOffering`), is `status: "SCHEDULED"` — **no future-date requirement here**, only status. Returns `null` otherwise (page shows "That class can't be rescheduled").
- Computes `windowEnd = original session date + 29 days` and `nearTermEnd = original session date + 14 days` — **both anchored to the original missed/target session's own date, never to "today."**
- Builds the student's own busy schedule: every other SCHEDULED session (any subject) of an ACTIVE enrolment, strictly after today and before `windowEnd`.
- Calls `findMakeupCandidates` for the student's **own tutor** first: other SCHEDULED sessions of the *same subject*, *same tutor*, in a *different* `courseOffering` from the original, dated after today and before `windowEnd`, that (a) don't overlap any of the student's other active-enrolment sessions in that window (`clashesWithOwnSchedule` — same date, `busy.startTime < endTime && startTime < busy.endTime`), and (b) still have a free seat — seat math is `capacity − (ACTIVE enrolment count + already-APPROVED SessionReplacementRequest count for that candidate)`, so a still-PENDING request on someone else's behalf does not falsely reserve a seat.
- If **none** of the own-tutor candidates falls within the 14-day near-term window (`hasNearTermOwnTutorSlot`), it broadens the search to every tutor's sections of the same `Subject` row (still excluding the original offering, still clash- and seat-filtered, still within the 29-day window) and merges them in (own-tutor slots always included, deduped by `sessionId`). `crossTutorOffered` becomes true only if the merged list actually contains a non-own-tutor slot.
- Slots are sorted by date then start time and returned with `ownTutor: boolean` and `tutorName` per slot.

`RescheduleForm.tsx` renders a day-tab filter over the candidate slots, a picker grid (each slot shows day/date, time, tutor name only when not the own tutor, room, seats left), and a reason textarea, then submits via `requestSessionReplacement` (`lib/actions/sessionReplacement.ts`), which:
- Re-derives the exact same `getReschedulableSession` result server-side (so a tampered/stale `substituteSessionId` can't slip through anything the UI wouldn't have offered).
- Rejects if `substituteSessionId === originalSessionId`, or if the chosen id isn't in the freshly recomputed candidate list.
- Rejects a **duplicate**: a PENDING `SessionReplacementRequest` already exists for the same `studentId` + `originalSessionId`.
- Creates the request as `PENDING`.

An admin then reviews via `reviewSessionReplacement` (Admin > Reschedule Requests), setting `APPROVED` or `REJECTED`. Only a PENDING request can be reviewed once.

**Attendance credit** only happens when the student is actually marked present/late at the substitute session — `creditMakeupOriginalSession()` in `lib/actions/attendance.ts` runs from both `markAttendance` (tutor-marked) and `markAttendanceByCode` (self-marked by code) whenever the marked session has an APPROVED `SessionReplacementRequest` naming it as `substituteSessionId` for that student: it upserts the *original* session's `Attendance` row to `PRESENT` with note "Attended via an approved replacement session." Approval alone does not touch either session's attendance.

Also: `markAttendanceByCode`'s session lookup explicitly allows a student to enter the code for a class they are **not enrolled in** at all, via `sessionReplacementsAsSubstitute: { some: { studentId, status: "APPROVED" } }` — this is how a student attending a substitute class (of a different `courseOffering` they never joined) can self-check-in there.

### Test Cases

#### TC-STUDENT-RESCHED-001: Same-tutor-only scenario — candidates offered are from the student's own tutor
- **Precondition**: Student missed/will-miss a session of Subject X with Tutor A. Tutor A has at least one other SCHEDULED section of Subject X within 14 days of the original session's date with a free seat and no clash with the student's other active sessions.
- **Role**: STUDENT
- **Steps**: 1. Go to Timetable (or Application > Reschedule Class) and click Request Reschedule on the target session. 2. Observe the picker.
- **Input Data**: N/A.
- **Expected Outcome**: `crossTutorOffered` is false; the header reads "Other sessions of this subject with your tutor that still have a seat free."; every slot shown belongs to Tutor A (no tutor name shown per slot since `!slot.ownTutor` is false for all).
- **Notes / Edge Cases**: The candidate offering must be a *different* `courseOffering` id than the original (excludes the same section re-offered).
- **Improvement / Not Yet Built**: None identified.

#### TC-STUDENT-RESCHED-002: Cross-tutor-fallback-triggered scenario
- **Precondition**: Student's own tutor (Tutor A) has zero clash-free, non-full sections of Subject X within 14 days of the original session's date, but Tutor B teaches another section of Subject X with a free, clash-free seat within the 29-day window.
- **Role**: STUDENT
- **Steps**: 1. Open the reschedule page for the target session. 2. Observe candidates and their labels.
- **Input Data**: N/A.
- **Expected Outcome**: `crossTutorOffered` is true; header reads "Your own tutor has nothing free soon enough, so other tutors' sessions of this subject are included too."; Tutor B's slot(s) appear in the grid, each showing Tutor B's name via the `MetaItem icon={User}` (shown only when `!slot.ownTutor`); any own-tutor slots that exist beyond 14 days are still merged in.
- **Notes / Edge Cases**: The 14-day check (`hasNearTermOwnTutorSlot`) only looks at own-tutor slots' *dates*, not whether cross-tutor ones exist earlier — broadening only triggers off the own-tutor gap, not off availability elsewhere.
- **Improvement / Not Yet Built**: None identified.

#### TC-STUDENT-RESCHED-003: Clash-excluded scenario
- **Precondition**: A candidate session of the same subject/tutor exists within the window, but its date+time overlaps another ACTIVE-enrolment session already on the student's own timetable.
- **Role**: STUDENT
- **Steps**: Open the reschedule picker for the original session.
- **Input Data**: N/A.
- **Expected Outcome**: The clashing candidate does NOT appear in the slot list at all (filtered out by `clashesWithOwnSchedule`), even if it otherwise has free seats.
- **Notes / Edge Cases**: Overlap test is `busy.startTime < endTime && startTime < busy.endTime` on the same calendar date — a back-to-back session with no time overlap is not excluded.

#### TC-STUDENT-RESCHED-004: Window-exceeded scenario — no options within 29 days
- **Precondition**: No SCHEDULED session of the same subject (own tutor or otherwise) exists, clash-free with a seat, before `original date + 29 days`.
- **Role**: STUDENT
- **Steps**: Open the reschedule page.
- **Input Data**: N/A.
- **Expected Outcome**: `slots` is empty; `RescheduleForm` shows the empty state "No sessions with room in the next 4 weeks — Message the center directly to arrange something else."; the reason textarea/submit button are effectively unusable since `extraValid={Boolean(selected)}` can never become true.
- **Notes / Edge Cases**: The window is exactly 29 days from the *original session's own date*, not from today — a student who requests a reschedule long after the missed date sees a window that may already be mostly or fully in the past, yielding zero candidates even if slots exist further out.

#### TC-STUDENT-RESCHED-005: Duplicate-request-blocked scenario
- **Precondition**: Student already has a PENDING `SessionReplacementRequest` for `originalSessionId` X.
- **Role**: STUDENT
- **Steps**: 1. Return to the reschedule page for session X (e.g. via a second visit or a stale tab). 2. Pick a (possibly different) substitute slot and submit reason + Send Request.
- **Input Data**: Any valid substitute slot + reason text.
- **Expected Outcome**: `requestSessionReplacement` returns the error "A replacement request for that class is already awaiting approval." No new row is created.
- **Notes / Edge Cases**: `getMissedSessionsForStudent` also excludes a session that already has a PENDING or APPROVED request from its "Missed Class" list, so the Application entry point won't surface it a second time — but the direct URL still can be revisited and correctly blocked server-side.

#### TC-STUDENT-RESCHED-006: Admin-approve scenario, then attendance credit
- **Precondition**: A PENDING `SessionReplacementRequest` exists (original session O, substitute session S).
- **Role**: ADMIN (review) then TUTOR/STUDENT (attendance marking)
- **Steps**: 1. As Admin, open Reschedule Requests and approve the request (`reviewSessionReplacement` with `decision=APPROVED`). 2. As Tutor, mark the student PRESENT (or LATE) at session S — or as Student, self-check-in / mark-by-code at S.
- **Input Data**: `decision=APPROVED`.
- **Expected Outcome**: Step 1: request status becomes APPROVED, `reviewedById`/`reviewedAt` set; message "Replacement approved." Attendance for O is untouched at this point. Step 2: `creditMakeupOriginalSession` fires, upserting O's `Attendance` row to `PRESENT` with note "Attended via an approved replacement session."; O now shows "Attended" on the Timetable page even though the student was never physically marked present at O itself.
- **Notes / Edge Cases**: The credit only fires on PRESENT or LATE marks at S, not on any other status. If S is marked ABSENT, O remains unmarked/whatever it was.

#### TC-STUDENT-RESCHED-007: Admin-reject scenario
- **Precondition**: A PENDING `SessionReplacementRequest`.
- **Role**: ADMIN
- **Steps**: Reject via `reviewSessionReplacement` with `decision=REJECTED`.
- **Input Data**: `decision=REJECTED`.
- **Expected Outcome**: Status becomes REJECTED; message "Replacement rejected."; the seat at S is freed again for other students' candidate searches since only APPROVED requests count toward `approvedBySession` seat math; the student may submit a fresh request for the same original session (duplicate check only blocks PENDING, not REJECTED).

#### TC-STUDENT-RESCHED-008: Reviewing an already-decided request is blocked
- **Precondition**: A request already APPROVED or REJECTED.
- **Role**: ADMIN
- **Steps**: Attempt to review it again with either decision.
- **Expected Outcome**: `fail("That request has already been reviewed.")`; no change to the row.

#### TC-STUDENT-RESCHED-009: Reschedule request rejected for a session that isn't the student's own
- **Precondition**: A `sessionId` belonging to another student's enrolment, or with no active enrolment for this student.
- **Role**: STUDENT
- **Steps**: Manually navigate to `/student/timetable/reschedule/<foreign-sessionId>`.
- **Expected Outcome**: `getReschedulableSession` returns null; page shows "That class can't be rescheduled — It may already have happened, been cancelled, or belong to someone else."

#### TC-STUDENT-RESCHED-010: Reason field required
- **Precondition**: Reschedule page loaded with at least one candidate slot.
- **Role**: STUDENT
- **Steps**: Select a slot, leave Reason blank, click Send Request.
- **Expected Outcome**: Client-side `requiredFields={{ reason: "a reason" }}` blocks submit / server returns `fail("Say why you need a replacement.")` if bypassed.

#### TC-STUDENT-RESCHED-011: Application > Reschedule Class surfaces Missed Class section correctly
- **Precondition**: A SCHEDULED session in the past with no PRESENT/LATE/EXCUSED mark and no PENDING/APPROVED reschedule request already covering it.
- **Role**: STUDENT
- **Steps**: Go to `/student/application/reschedule`.
- **Expected Outcome**: Session appears under "Missed Class" with a Request Reschedule button linking to `/student/timetable/reschedule/[sessionId]` — reachable here even though the Timetable page itself would not show the button for a past session.
- **Notes / Edge Cases**: This is the deliberate secondary entry point that recovers "Timetable hides the button once class has started" (TC-STUDENT-TIMETABLE-005) for genuinely missed classes.

---

## 4.3 Classes

### Workflow overview
`/student/classes` (`app/(student)/student/classes/page.tsx`) lists every class the student is actively enrolled in via `getClassesForStudent(studentId, status)`, where `status` is `"active"` (default, `courseOffering.archivedAt: null`) or `"archived"` (`archivedAt: { not: null } AND archivedVisibleToStudents: true` — i.e. only classes the tutor chose to keep visible after archiving). The **Active/Archived toggle** is `ClassesStatusFilter`, a `<Select>` that pushes `?status=archived`; the old standalone Archived Class page at `/student/classes/archive` now just `redirect()`s to `/student/classes?status=archived`. Pending class **invitations** (`Enrolment.status === "INVITED"`) show only on the active view, with Accept/Decline buttons (`acceptClassInvite` / `declineClassInvite`). The page header carries a **Mark Attendance** button (`MarkAttendanceByCodeButton`) usable from here for any class by 6-digit code. Each class card shows subject/grade/tutor/day-time/room and classmate count, and links to `/student/classes/[courseOfferingId]`.

The class page (`[courseOfferingId]/page.tsx`) has up to 6 tabs, gated per-offering: **Stream**, **Classwork**, **Materials**, **Classmates** (hidden unless `showClassmatesToStudents`), **Attendance**, **Exam Submission** (hidden unless `examSubmissionEnabled`). Requesting a hidden tab via `?tab=` silently falls back to `stream` (`effectiveTab`).

### Test Cases

#### TC-STUDENT-CLASSES-001: Classes list defaults to Active
- **Precondition**: Student enrolled in ≥1 active and ≥1 archived-but-visible class.
- **Role**: STUDENT
- **Steps**: Navigate to `/student/classes`.
- **Expected Outcome**: Only active classes (not archived) are listed; Status filter shows "Active".

#### TC-STUDENT-CLASSES-002: Switch to Archived filter
- **Precondition**: Same as above.
- **Role**: STUDENT
- **Steps**: Change Status select to "Archived".
- **Expected Outcome**: URL becomes `?status=archived`; only classes with `archivedAt != null` AND `archivedVisibleToStudents: true` are shown, each with an "Archived" badge; a class the tutor archived but did NOT mark visible to students does not appear here at all (silently dropped, not shown as "hidden").
- **Notes / Edge Cases**: Invitations section is not fetched/shown on the archived view.

#### TC-STUDENT-CLASSES-003: Old Archived Class URL redirects
- **Precondition**: N/A.
- **Role**: STUDENT
- **Steps**: Navigate directly to `/student/classes/archive`.
- **Expected Outcome**: Redirects to `/student/classes?status=archived`.

#### TC-STUDENT-CLASSES-004: Accept a class invitation
- **Precondition**: An `Enrolment` row with `status: "INVITED"` for this student.
- **Role**: STUDENT
- **Steps**: On Active Classes, find the Invitations card, click Accept.
- **Expected Outcome**: `acceptClassInvite` runs; the class moves out of Invitations and appears as an enrolled class card.

#### TC-STUDENT-CLASSES-005: Decline a class invitation
- **Precondition**: Same as above.
- **Role**: STUDENT
- **Steps**: Click Decline, confirm the confirmation prompt.
- **Expected Outcome**: `declineClassInvite` runs; the invite disappears; no enrolment is created.

#### TC-STUDENT-CLASSES-006: Mark Attendance by Code from Classes page
- **Precondition**: A tutor has generated a live 6-digit code for a session currently in progress.
- **Role**: STUDENT
- **Steps**: Click "Mark Attendance" in the page header, enter the code, submit.
- **Input Data**: 6-digit numeric code.
- **Expected Outcome**: `markAttendanceByCode` marks PRESENT/LATE per the 10-minute late threshold (see 4.5); on success the modal closes.
- **Notes / Edge Cases**: See TC-STUDENT-ATTENDANCE-* for full validation coverage.

#### TC-STUDENT-CLASSES-007: Stream tab — view, comment, react
- **Precondition**: A class has ≥1 published announcement/post.
- **Role**: STUDENT
- **Steps**: Open a class > Stream tab. Add a comment. React to a post and to a comment.
- **Expected Outcome**: Post renders; comment posts via `commentOnClassAnnouncement`; reaction toggles via `reactToClassAnnouncement` / `reactToClassAnnouncementComment`.
- **Notes / Edge Cases**: Only PUBLISHED posts should be visible to a student (draft/scheduled posts are tutor-only — verify via `publishClassAnnouncement` gating).

#### TC-STUDENT-CLASSES-008: Classwork tab — homework submission with file + note
- **Precondition**: A homework item is assigned and not yet due.
- **Role**: STUDENT
- **Steps**: Open Classwork tab, open a homework item, attach a file and/or type a note, Submit.
- **Input Data**: File and/or note text.
- **Expected Outcome**: `submitHomework` runs; the homework list badge changes to "Turned in" (or the graded score once graded); the submit button (`extraValid={hasFile || hasNote}`) is disabled until at least one of file/note is present.
- **Notes / Edge Cases**: An overdue, unsubmitted item shows "Missing" (error tone); a due-today unsubmitted item shows "Due Today" (error).

#### TC-STUDENT-CLASSES-009: Classwork tab — take a quiz
- **Precondition**: A quiz is assigned, not yet attempted.
- **Role**: STUDENT
- **Steps**: Open Classwork > a quiz, answer SINGLE/MULTISELECT/TEXT/TEXTAREA/NUMBER questions, Submit Quiz.
- **Input Data**: Answers for each question type; required questions must be answered.
- **Expected Outcome**: `submitQuiz` runs with `questionTimings` captured per-question; the quiz list shows "Submitted" (or the score once `gradedAt` is set).
- **Notes / Edge Cases**: A due-today, unattempted quiz shows "Not attempted" in error tone; footer live-counts "N of M answered."

#### TC-STUDENT-CLASSES-010: Materials tab — view and download
- **Precondition**: Tutor has uploaded ≥1 material.
- **Role**: STUDENT
- **Steps**: Open Materials tab.
- **Expected Outcome**: Materials listed via `getClassMaterialsForStudent`, downloadable.

#### TC-STUDENT-CLASSES-011: Classmates tab hidden when tutor disables it
- **Precondition**: `courseOffering.showClassmatesToStudents = false`.
- **Role**: STUDENT
- **Steps**: Open the class page; attempt `?tab=classmates` directly.
- **Expected Outcome**: Classmates tab is not in the tab strip at all; forcing `?tab=classmates` in the URL silently falls back to Stream (`effectiveTab` logic), not an error.

#### TC-STUDENT-CLASSES-012: Classmates tab visible and lists other students
- **Precondition**: `showClassmatesToStudents = true`, ≥1 other active enrolment.
- **Role**: STUDENT
- **Steps**: Open Classmates tab.
- **Expected Outcome**: Names of other actively-enrolled classmates listed (not including self); count in the card description matches.

#### TC-STUDENT-CLASSES-013: Attendance tab — self check-in via geofence
- **Precondition**: `courseOffering.allowSelfCheckIn = true`; a session today is within the check-in window (15 minutes before start through the session's end time); student is physically within the center's configured geofence radius.
- **Role**: STUDENT
- **Steps**: Open the class's Attendance tab while today's session is open for check-in; click Check In; allow location permission.
- **Input Data**: Browser geolocation coordinates.
- **Expected Outcome**: `checkInAttendance` succeeds; status is PRESENT if `minutesLate <= 10`, else LATE (`LATE_THRESHOLD_MINUTES = 10`); toast "Checked in."
- **Notes / Edge Cases**: Fails with "Self check-in is not turned on for this class." if the toggle is off; fails with "You're already marked for this session." on a second attempt; fails with distance message if outside the radius (`distanceMeters(coords, center) > center.radiusMeters`); fails "Check-in is only open shortly before and during the class." outside the `[startTime-15, endTime]` window; fails if center location has not been configured by an admin.

#### TC-STUDENT-CLASSES-014: Exam Submission tab hidden by default
- **Precondition**: `courseOffering.examSubmissionEnabled = false` (default).
- **Role**: STUDENT
- **Steps**: Open the class page.
- **Expected Outcome**: "Exam Submission" tab absent from the tab strip; `?tab=exam` falls back to Stream.

#### TC-STUDENT-CLASSES-015: Exam Submission tab — upload tile is the first tile, multi-file attach
- **Precondition**: Tutor has enabled `examSubmissionEnabled` with a custom `examSubmissionTitle` for this class.
- **Role**: STUDENT
- **Steps**: 1. Open the Exam Submission tab. 2. Observe the Report Card row — the "+ Upload" tile must render first, before any attached files. 3. Click Upload, pick 2 files (pdf/png/jpg/jpeg/webp). 4. Click Upload again and pick a 3rd file.
- **Input Data**: Score (0–100), 3 files under the accepted types.
- **Expected Outcome**: The "+" tile stays pinned first at all times (`files.map` renders after the fixed Upload button in the JSX, and each newly picked file is appended, not replacing the array — `addFiles` does `[...files, ...Array.from(picked)]`). All 3 files appear as separate small tiles with a per-file remove (X) button. `submitClassExamResult` creates one `TestResultAttachment` child row per file (not a single URL field on the result) via `saveTestResultUpload` per file.
- **Notes / Edge Cases**: The score field must be a number between 0–100 or the action fails; card title/description are driven by the tutor's own `examSubmissionTitle`.

#### TC-STUDENT-CLASSES-016: Exam Submission — resubmission replaces the whole attachment set
- **Precondition**: A prior SCHOOL-source `TestResult` for this subject/testName is still `PENDING` (not yet reviewed), with 2 attachments already saved.
- **Role**: STUDENT
- **Steps**: 1. Re-open Exam Submission and submit a new score with 1 new file, different from the previous 2.
- **Input Data**: New score, 1 new file.
- **Expected Outcome**: `submitClassExamResult` finds the existing PENDING result (same student/subject/testName/source SCHOOL), deletes the old `TestResultAttachment` rows and their underlying uploads (`deleteTestResultUpload`), updates the existing result's score/date in place (does not create a second PENDING row), then creates exactly 1 new attachment for the new file. Result on Test Results page shows only the newest set.
- **Notes / Edge Cases**: If the previous submission was already APPROVED or REJECTED, a fresh submission creates a brand-new PENDING `TestResult` row instead of reusing the old one (the `existing` lookup filters `status: "PENDING"`).

#### TC-STUDENT-CLASSES-017: Exam Submission blocked if the toggle is off or student not enrolled
- **Precondition**: `examSubmissionEnabled = false`, or attempted via a courseOffering the student isn't actively enrolled in.
- **Role**: STUDENT
- **Steps**: Attempt to POST `submitClassExamResult` directly (bypassing the UI, e.g. stale tab after tutor disables it).
- **Expected Outcome**: `fail("Exam submission is not open for this class.")` or `fail("You are not enrolled in that class.")`.

#### TC-STUDENT-CLASSES-018: Exam Submission — score out of range rejected
- **Precondition**: Exam submission enabled.
- **Role**: STUDENT
- **Steps**: Enter a score of -5 or 150.
- **Expected Outcome**: `fail("The score must be a number between 0 and 100.")`; no result row created/updated.

---

## 4.4 Fees

### Workflow overview
`/student/fees` (`app/(student)/student/fees/page.tsx`) shows two tabs: **Current Invoice** (the first non-`PAID` invoice from `getInvoicesForStudent`, with its line-item breakdown, discount, tax, and any accrued late fee computed by `computeLateFee(dueDate, status, lateFeePerDay)`) and **Payment History** (`PaymentHistoryTable`, every other invoice). There is no online payment gateway — the page explicitly states this and directs the student to pay at the counter or by bank transfer, with an admin marking the invoice paid.

### Test Cases

#### TC-STUDENT-FEES-001: View current invoice with nothing outstanding
- **Precondition**: All issued invoices for the student are `PAID`.
- **Role**: STUDENT
- **Steps**: Open `/student/fees`.
- **Expected Outcome**: Current Invoice tab shows the "Nothing outstanding" empty state.

#### TC-STUDENT-FEES-002: View current invoice with an outstanding balance and late fee
- **Precondition**: An invoice exists with `status != PAID` and `dueDate` in the past.
- **Role**: STUDENT
- **Steps**: Open Fees > Current Invoice.
- **Expected Outcome**: Total shown = `invoice.total + lateFee.amount`; badge shows the invoice status (`humanise(status)`); breakdown lines, discount, tax, and late fee row are all visible; "How to Pay" note about no online gateway is shown.
- **Notes / Edge Cases**: `computeLateFee` logic itself belongs to a Billing section elsewhere — here just verify it is surfaced and added into the displayed total.

#### TC-STUDENT-FEES-003: Payment History lists past invoices
- **Precondition**: ≥1 invoice other than the current one.
- **Role**: STUDENT
- **Steps**: Switch to the Payment History tab.
- **Expected Outcome**: All non-current invoices listed with period, total, due date, status, paid date if any.

---

## 4.5 Enrolment

### Workflow overview
`/student/enrolment` lists every subject open for the student's grade (`getSubjectsForStudent`), each showing class-count and seats-left, with an "Enrolled" badge if already active in any slot of that subject. Drilling into a subject (`/student/enrolment/[subjectId]`) shows a weekly clash-checked grid (`WeeklyTimetableGrid`) plotting the student's existing schedule alongside every open slot for this subject (candidate slots flagged `candidate` or `clash`), plus a filterable list (Day / Tutor) of individual slots each labeled Eligible/Ineligible (full or clashing) with seats-left. Enrolling opens a confirmation modal showing subject/day-time/tutor/fee-per-term, then calls `enrolInCourse`. If the student is already enrolled in a *different* slot of the same subject, every other slot instead offers **Change Class** (`requestClassChange`, admin-reviewed) rather than a second direct enrolment.

### Test Cases

#### TC-STUDENT-ENROL-001: Browse subjects for own grade
- **Precondition**: The center has open classes for the student's grade level.
- **Role**: STUDENT
- **Steps**: Open `/student/enrolment`.
- **Expected Outcome**: Only subjects for the student's own grade are listed, each with class count and seats-left ("Full" when 0).

#### TC-STUDENT-ENROL-002: Weekly grid highlights a clashing candidate slot
- **Precondition**: Student has an existing enrolment at Mon 3–4pm; a candidate slot for the browsed subject also falls Mon 3:30–4:30pm.
- **Role**: STUDENT
- **Steps**: Open the subject page.
- **Expected Outcome**: The candidate block renders with `variant: "clash"` in the grid and is labeled "Ineligible" with "Clashes with <existing subject> in your timetable." in the list; the Enroll button is disabled (`blocked = full || clashesWith !== null`).

#### TC-STUDENT-ENROL-003: Successful enrolment into a new subject
- **Precondition**: Slot has free seats, no clash, student not already in this subject.
- **Role**: STUDENT
- **Steps**: 1. Click Enroll on an eligible slot. 2. Review the confirmation modal (subject/when/tutor/fee). 3. Confirm.
- **Input Data**: `courseOfferingId`.
- **Expected Outcome**: `enrolInCourse` creates an ACTIVE `Enrolment` (or reactivates a `DROPPED` one); success toast "Enrolled in <subject>."; class now appears on Timetable/Classes.
- **Notes / Edge Cases**: Server re-validates capacity and clash even if the client-side grid was stale — race between two students filling the last seat is handled by an `_count` check at submit time.

#### TC-STUDENT-ENROL-004: Enrolment blocked — class full
- **Precondition**: `offering._count.enrolments >= offering.capacity`.
- **Role**: STUDENT
- **Steps**: Attempt to enroll.
- **Expected Outcome**: `fail("<Subject> is full (N places). Ask the center about opening another slot.")`.

#### TC-STUDENT-ENROL-005: Enrolment blocked — timetable clash (server-side)
- **Precondition**: The chosen slot's day/time overlaps an existing ACTIVE enrolment.
- **Role**: STUDENT
- **Steps**: Submit `enrolInCourse` for a clashing slot (bypassing the disabled UI button, e.g. stale page).
- **Expected Outcome**: `fail("That clashes with <Subject>, already booked at the same time.")`.

#### TC-STUDENT-ENROL-006: Already enrolled in this exact slot
- **Precondition**: An ACTIVE enrolment already exists for this exact `courseOfferingId`.
- **Role**: STUDENT
- **Steps**: Attempt to enroll again.
- **Expected Outcome**: `fail("Already enrolled in that class.")`.

#### TC-STUDENT-ENROL-007: Class-change request for a different slot of the same subject
- **Precondition**: Student already ACTIVE in Subject X, Slot A; Slot B (Subject X, different day/tutor) has a free seat.
- **Role**: STUDENT
- **Steps**: 1. Open the Subject X page. 2. On Slot B's row, click "Change Class" (not "Enroll" — Slot A shows "Enrolled" badge instead). 3. Fill in a reason, Send Request.
- **Input Data**: `fromCourseOfferingId` = Slot A, `toCourseOfferingId` = Slot B, reason text.
- **Expected Outcome**: `requestClassChange` creates a pending class-change request for admin review; button becomes disabled showing "Request Pending" until resolved.
- **Notes / Edge Cases**: Slot B shows "Change Class" (not a plain Enroll button) specifically because `enrolledElsewhereId` is set and `!slot.enrolled`.

#### TC-STUDENT-ENROL-008: Change Class button disabled when target slot is full
- **Precondition**: Same as above but Slot B has 0 seats left.
- **Role**: STUDENT
- **Steps**: View Slot B's row.
- **Expected Outcome**: Button reads "Full" and is disabled.

---

## 4.6 Attendance

### Workflow overview
`/student/attendance` (cross-class view) shows: overall attendance rate (`getAttendanceRate`), Attended/Missed stat cards, a By Subject breakdown (bar or ring view, green ≥85%, amber ≥70%, red below — from `percentTone`), and a filterable (subject, month) attendance History table sourced from `getAttendanceForStudent`. A per-class Attendance view also exists inside each class's own page (4.3) with self-check-in and a month/status filter scoped to that one class.

### Test Cases

#### TC-STUDENT-ATTEND-001: Overall attendance rate and by-subject breakdown
- **Precondition**: Attendance has been marked for ≥2 subjects, mixed statuses.
- **Role**: STUDENT
- **Steps**: Open `/student/attendance`.
- **Expected Outcome**: "Overall Attendance" stat shows `rate%` (color-coded via `percentTone`), or "—" if `rate === null` (no marked sessions yet); Attended count = PRESENT+LATE; Missed count = ABSENT; By Subject section shows each subject's percentage, colored per the 85/70 thresholds.

#### TC-STUDENT-ATTEND-002: Toggle Bar/Ring view for By Subject
- **Precondition**: ≥1 subject with marked attendance.
- **Role**: STUDENT
- **Steps**: Click the Ring toggle, then Bar.
- **Expected Outcome**: URL reflects `?view=ring` / no `view` param for bar; visual switches accordingly, filters (subject/month) preserved in the query string.

#### TC-STUDENT-ATTEND-003: Filter History by subject and month
- **Precondition**: Multiple subjects/months of marked attendance.
- **Role**: STUDENT
- **Steps**: Use the History filters to pick a subject and a month.
- **Expected Outcome**: Table rows narrow to matching records only; row count / "marked in <Month>" copy updates.

#### TC-STUDENT-ATTEND-004: Self check-in by code from the Attendance page
- **Precondition**: Tutor has generated a fresh code for a session in progress; student is enrolled in that class OR is attending it as an approved substitute session.
- **Role**: STUDENT
- **Steps**: Click "Mark Attendance", enter the code.
- **Expected Outcome**: Success — marks PRESENT/LATE per the 10-min late threshold; if this is a substitute session for an approved reschedule, `creditMakeupOriginalSession` also fires for the original session.
- **Notes / Edge Cases**: Wrong code or right-code-wrong-student both return the generic "Invalid code." — the system deliberately does not distinguish these to avoid leaking which class a code belongs to. Entering the code outside `[startTime, endTime]` of the session fails with "This class is not currently in session." Second attempt on the same class same day fails "You've already marked attendance for this class."

#### TC-STUDENT-ATTEND-005: EXCUSED (auto-MC) rows appear correctly and are locked
- **Precondition**: An approved MC application overlaps a class session.
- **Role**: STUDENT
- **Steps**: View Attendance after the MC is approved.
- **Expected Outcome**: The corresponding session shows EXCUSED with note "Auto-excused by approved MC."; this row cannot later be overwritten by a plain tutor Present/Absent mark (tutor-side lock, verified against `attendance.ts`'s `lockedIds` logic — see Section on Tutor/MC modules for the write side).

---

## 4.7 Test Results

### Workflow overview
`/student/results` groups every `TestResult` by subject. Two sources: **CENTER** (tuition-internal test scores, entered directly and effectively pre-approved/no review workflow shown to the student) and **SCHOOL** (the student's own submission via Exam Submission, 4.3, with a review lifecycle: `PENDING` → `APPROVED`/`REJECTED` by the tutor/admin). Non-approved SCHOOL results show an extra badge ("Awaiting review" or "Rejected"); APPROVED SCHOOL results show no extra status badge, just the "School" source badge. Filters: subject, sort (date/score, asc/desc).

### Test Cases

#### TC-STUDENT-RESULTS-001: View CENTER-source results (no review badge)
- **Precondition**: A tutor/admin has entered a CENTER-source `TestResult` for this student.
- **Role**: STUDENT
- **Steps**: Open `/student/results`.
- **Expected Outcome**: Result shown with "Tuition" source badge, score/maxScore, percent badge colored per `percentTone` (≥75 success, ≥50 warning, else error); no PENDING/REJECTED badge.

#### TC-STUDENT-RESULTS-002: View SCHOOL-source PENDING result
- **Precondition**: A submission from Exam Submission (4.3) awaiting tutor review.
- **Role**: STUDENT
- **Steps**: Open Test Results.
- **Expected Outcome**: "School" source badge plus an "Awaiting review" warning badge; score visible even before approval.

#### TC-STUDENT-RESULTS-003: View SCHOOL-source REJECTED result
- **Precondition**: A tutor rejected a submitted school result.
- **Role**: STUDENT
- **Steps**: Open Test Results.
- **Expected Outcome**: "School" badge + "Rejected" error badge; `reviewNote` (if any) is not shown on this table directly (remarks column shows the TestResult's own `remarks` field, distinct from `reviewNote`) — confirm actual behavior against `Column` definition if a stakeholder expects `reviewNote` surfaced here.
- **Improvement / Not Yet Built**: The results table's Remarks column reads `row.remarks`, not `row.reviewNote` — a student who gets a SCHOOL submission rejected sees no reason for the rejection anywhere on this page. Worth flagging as a possible gap (verify against `reviewSchoolTestResult`, which does capture a `reviewNote`).

#### TC-STUDENT-RESULTS-004: Filter and sort results
- **Precondition**: Results across ≥2 subjects.
- **Role**: STUDENT
- **Steps**: Use subject filter and each of the 4 sort options (date_desc/asc, score_desc/asc).
- **Expected Outcome**: Table/group contents reorder or narrow correctly; invalid `sort`/`subject` query values silently fall back to defaults (`date_desc`, all subjects).

---

## 4.8 Transport

### Workflow overview
`/student/transport` shows either an active reservation (route, today's pickup progress stepper — Reserved → Picked Up → Dropped Off, driver's last location ping, recent pickup/drop log) or, if none, a reservation form listing available routes with seats-left and pickup window. `REARRANGE_LOCK_MINUTES = 60`: once today's scheduled pickup is under 60 minutes away, Cancel and the pickup-time/address rearrange controls (`PickupSection`) both lock, with a warning banner. A driver-on-leave-today banner shows separately if applicable.

### Test Cases

#### TC-STUDENT-TRANSPORT-001: Reserve a transport route
- **Precondition**: No existing reservation; ≥1 route with a free seat.
- **Role**: STUDENT
- **Steps**: Open Transport, pick a route, enter pickup address/time, submit `createReservation`.
- **Input Data**: `routeId`, `pickupAddress`, `pickupTime` (must fall within the route's `pickupWindowStart`/`pickupWindowEnd` if set).
- **Expected Outcome**: Reservation created; page now shows the stepper at stage 0 (Reserved), route details, driver location panel.
- **Notes / Edge Cases**: Only one route reservation at a time ("Cancel before booking a different one.").

#### TC-STUDENT-TRANSPORT-002: Pickup time outside the route's window rejected
- **Precondition**: Route has a defined pickup window.
- **Role**: STUDENT
- **Steps**: Submit a `pickupTime` outside `[pickupWindowStart, pickupWindowEnd]`.
- **Expected Outcome**: Reservation fails with a window-violation error.

#### TC-STUDENT-TRANSPORT-003: Pickup progress stepper reflects today's logs
- **Precondition**: An active reservation; driver has logged a PICKUP today.
- **Role**: STUDENT
- **Steps**: Open Transport.
- **Expected Outcome**: Stepper shows stage 1 (Picked Up); once a DROP log for today exists, stage becomes 2 (Dropped Off); with neither, stage 0.

#### TC-STUDENT-TRANSPORT-004: Cancel/rearrange locked within 60 minutes of pickup
- **Precondition**: Today's `pickupTime` is less than 60 minutes from now.
- **Role**: STUDENT
- **Steps**: Attempt to Cancel or change the pickup address/time.
- **Expected Outcome**: Cancel button disabled; a warning banner reads "Too close to pickup to rearrange or cancel — today's pickup is in N minute(s). Call the center if this is urgent."; `updatePickupTime`/`cancelReservation` also reject server-side via `rearrangeLockError`.

#### TC-STUDENT-TRANSPORT-005: Cancel/rearrange allowed outside the lock window
- **Precondition**: Pickup is 61+ minutes away, or not today.
- **Role**: STUDENT
- **Steps**: Cancel the reservation.
- **Expected Outcome**: `cancelReservation` succeeds; reservation cleared; the Reserve Transport form reappears.

#### TC-STUDENT-TRANSPORT-006: Driver-on-leave banner
- **Precondition**: The assigned driver is on approved leave today.
- **Role**: STUDENT
- **Steps**: Open Transport with an active reservation.
- **Expected Outcome**: Error-toned banner: "<Driver> is on approved leave today — <Route> will not run. The center will arrange cover if one is available."

---

## 4.9 Application (MC and Reschedule hub)

### Workflow overview
`/student/application` is a two-card hub: **MC Application** (medical/personal leave) and **Reschedule Class** (documented fully in 4.2 — this hub is simply one of its two entry points). There is no separate "subject change/add application" type beyond the Class Change request already covered under Enrolment (4.5) — `requestClassChange` is reached from the Enrolment > Subject page, not from this hub.

### Test Cases

#### TC-STUDENT-APP-001: File a new MC application
- **Precondition**: Student wants to apply for leave covering one or more class dates.
- **Role**: STUDENT
- **Steps**: 1. Application > MC Application > New. 2. Fill `dateFrom`, `dateTo`, `reason`, optional `dayPart` (FULL/AM/PM), optional attachment. 3. Submit.
- **Input Data**: Valid date range, reason text, optional file (must pass `checkMCUpload`).
- **Expected Outcome**: `submitMCApplication` creates the MC as PENDING (no `leaveTypeId` required for a STUDENT applicant — only staff roles need one); redirects back to the MC list on success; success message: "MC submitted. You'll see the decision here once an admin reviews it."
- **Notes / Edge Cases**: A STUDENT never sees/needs the leave-type selector shown to staff applicants.

#### TC-STUDENT-APP-002: MC approval auto-excuses overlapping sessions
- **Precondition**: A PENDING MC covering a date on which the student has a class.
- **Role**: ADMIN (approval) / STUDENT (verification)
- **Steps**: Admin approves the MC. Student checks Attendance / Timetable for the overlapping session.
- **Expected Outcome**: The overlapping `ClassSession`'s attendance for the student is auto-marked EXCUSED with note "Auto-excused by approved MC."; fees are NOT prorated or adjusted.

#### TC-STUDENT-APP-003: Reschedule Class hub entry — see 4.2 for full detail
- **Precondition**: N/A.
- **Role**: STUDENT
- **Steps**: Application > Reschedule Class.
- **Expected Outcome**: Lands on `/student/application/reschedule`, listing Missed Class(es) and a searchable Upcoming list, each routing into the shared reschedule picker at `/student/timetable/reschedule/[sessionId]`.
- **Notes / Edge Cases**: Cross-reference all TC-STUDENT-RESCHED-* cases from 4.2 here for full coverage; this hub is the only way to reach the picker for an already-missed class.

#### TC-STUDENT-APP-004: MC file upload validated
- **Precondition**: Attaching a file to an MC.
- **Role**: STUDENT
- **Steps**: Attempt to attach a disallowed/too-large file.
- **Expected Outcome**: `checkMCUpload` rejects it with a field-level error under `attachment`; form does not submit.

---

## 4.10 Settings

### Workflow overview
`/student/settings` is a two-card hub: **Profile Information** and **Sidebar Order**.

### Test Cases

#### TC-STUDENT-SETTINGS-001: Edit own profile fields
- **Precondition**: N/A.
- **Role**: STUDENT
- **Steps**: Settings > Profile Information; edit name, phone, address, school, previousSchool, emergency contact fields, medical notes/allergies, insurance fields; Save Changes.
- **Input Data**: Text fields as above.
- **Expected Outcome**: `updateProfileInfo` persists to `User` + `StudentProfile`; blank optional fields are stored as `null` (`blankToNull`).

#### TC-STUDENT-SETTINGS-002: NRIC entry auto-derives date of birth and gender
- **Precondition**: N/A.
- **Role**: STUDENT
- **Steps**: Enter a valid 12-digit Malaysian NRIC into the icNumber field.
- **Input Data**: A valid NRIC, e.g. `990101-01-1234` (stored digits-only).
- **Expected Outcome**: `readNric(nric)` derives date-of-birth and gender client-side for display (read-only fields, not editable directly, since a disabled input would not submit); on save, the server independently re-derives DOB/gender from the NRIC (`readNric` server-side in `updateProfileInfo`) rather than trusting whatever the client posted for those two facts — so a tampered DOB/gender in the request body is ignored in favor of the value implied by the (still-validated) NRIC.
- **Notes / Edge Cases**: An NRIC failing the 12-digit format check returns `fail(..., { icNumber: "An NRIC is 12 digits, no dashes." })`. An NRIC already used by another account returns `fail(..., { icNumber: "Another account already uses that NRIC." })`.

#### TC-STUDENT-SETTINGS-003: Link an existing parent/guardian account
- **Precondition**: A PARENT account already exists with a given email.
- **Role**: STUDENT
- **Steps**: Settings > Profile > Add Parent/Guardian; enter that email + other required fields; submit.
- **Input Data**: Existing parent's email, relationship type, name, phone.
- **Expected Outcome**: `addGuardian` finds the existing PARENT user by email and creates a `ParentStudentLink` to it rather than creating a duplicate account.
- **Notes / Edge Cases**: If the email belongs to a non-PARENT account, `fail(..., { email: "That email belongs to an existing account that isn't a guardian." })`. If already linked, `fail(..., { email: "That guardian is already linked to your account." })`.

#### TC-STUDENT-SETTINGS-004: Add a brand-new guardian account
- **Precondition**: The email entered does not match any existing user.
- **Role**: STUDENT
- **Steps**: Fill the Add Parent/Guardian form with a fresh email.
- **Expected Outcome**: A new PARENT account is created, PENDING (self-service, unlike an admin-created one which is presumably pre-approved) and linked; student is routed back to Profile Information.

#### TC-STUDENT-SETTINGS-005: Reorder the sidebar
- **Precondition**: N/A.
- **Role**: STUDENT
- **Steps**: Settings > Sidebar Order; drag an item to a new position; observe the sidebar itself.
- **Expected Outcome**: `sidebarOrder` (array of hrefs) is saved to the student's `User` row; the actual sidebar nav re-renders in the saved order on next load; only this student's own nav changes, no one else's.
- **Notes / Edge Cases**: A saved order that references an href no longer in `NAV_BY_ROLE.STUDENT` (e.g. after a nav change) is filtered out; any brand-new nav items not yet in the saved order are appended at the end.

---

# Appendix: Known Gaps & Future Work (Student Module)

A targeted search of the student-scoped route tree and its actions/queries for `TODO`, `FIXME`, "not yet", and "future" turned up very few explicit markers — the codebase is largely complete for the student-facing feature set covered above. What was found, and other gaps observed while reading the code:

1. **No online payment gateway** (`app/(student)/student/fees/page.tsx`, explicit code comment): "Section 8: no live payment gateway in v1. Rather than a 'Pay Now' button that cannot take a payment, this states how to pay and who confirms it. Wiring a gateway here is the P1 change." Students must pay at the counter or by bank transfer; an admin manually marks invoices paid.

2. **Test Results page does not surface a tutor's rejection reason.** `ResultsFilters`/the results table's Remarks column (`app/(student)/student/results/page.tsx`) renders `row.remarks`, while `reviewSchoolTestResult` (`lib/actions/coursework.ts`) captures a separate `reviewNote` when rejecting a SCHOOL submission. A student whose exam submission is REJECTED sees the "Rejected" badge but not necessarily the reviewer's note explaining why, unless `remarks` and `reviewNote` happen to be the same field (worth confirming against the Prisma schema — flagged here as a plausible UX gap rather than a confirmed bug, since this agent did not trace `reviewNote` all the way into the `TestResult` read shape).

3. **PostComposer** (`app/(student)/student/classes/[courseOfferingId]/PostComposer.tsx`) contains a forward-looking code comment about "hold the post until a future time" (scheduled posting) — this is tutor-authoring functionality, not student-facing, but is worth noting as an area with an acknowledged future need nearby in the same feature area students consume (the Stream).

4. **Fee proration is explicitly out of scope** for both MC-driven excused absences and student-initiated class drops: `dropCourse` explicitly warns "Fees already invoiced are not adjusted automatically — contact the center if an adjustment is needed," and `submitMCApplication`'s approval flow states fees are not prorated. Neither is a bug, but both are deliberate manual-process gaps a tester should not mistake for defects.

5. **Reschedule makeup window is date-of-original-session-anchored, not date-of-request-anchored** — this is documented intended behavior (see 4.2), but is worth flagging to product/QA as a possible source of confusion: a student who waits several weeks after a missed class to file a reschedule request may find the 29-day window has already mostly or entirely elapsed, yielding an empty candidate list with the somewhat generic message "Message the center directly to arrange something else." There's no in-app UI signal explaining *why* the window came up empty (i.e., that they waited too long) versus genuinely no sessions being open.

6. **No student-initiated "subject change/add application" distinct from the Enrolment page's Change Class action.** The Application hub only lists MC and Reschedule Class; adding a brand-new subject or changing sections happens directly from Enrolment (4.5), not from Application. This matches the current nav (`components/layout/nav.ts`) exactly — not a gap, just documenting for completeness that testers should not expect a third card under `/student/application`.


---

# Section 5: Parent Module

## Workflow overview

The PARENT role is a proxy actor. Every screen under `app/(parent)/parent/...` renders data for a
*linked child*, never for the parent's own account — there is no parent-owned data other than the
set of children linked to them (`ParentStudentLink`, resolved by `getChildren()` /
`resolveSelectedChild()` in `lib/queries/parent.ts`). Nearly every page therefore starts with the
same three steps: resolve the caller's session (`requireRole(Role.PARENT)`), resolve which child is
selected (`?child=<studentId>` query param, falling back to the first linked child, `notFound()` if
the id isn't actually linked), and render an `EmptyState` if the parent has no children linked at
all ("Ask the center to link your child's account to yours").

Nav items, in the authoritative order from `components/layout/nav.ts` (`NAV_BY_ROLE.PARENT`):
Dashboard (`/parent`), Progress (`/parent/progress`), Payments (`/parent/payments`), Messages
(`/parent/messages`), Enrolment (`/parent/enrolment`), MC Application (`/parent/mc`), Pickup
Settings (`/parent/pickup`). The first four are `primary` (shown in the mobile bottom tab bar); the
last three fall under "More".

Server-side ownership is enforced independently of what the UI shows: `assertCanAccessStudent()` in
`lib/auth/guards.ts` re-checks, on every Server Action, that a `studentId` passed in `FormData`
actually belongs (via `ParentStudentLink`) to the calling parent — the `child` query param on a GET
request is *never* trusted as the sole gate, and neither is a hidden form field. This is referred to
throughout the codebase's own comments as "6.2.7" — every action re-derives ownership rather than
trusting what the page happened to render.

## 5.1 Dashboard (`/parent`)

### Workflow overview
`app/(parent)/parent/page.tsx` greets the parent by first name, shows the admin notice board
(`listAnnouncementsFor`), and — once a child is resolved via `resolveSelectedChild` — renders the
`ChildSwitcher`, four `StatCard`s (Classes, Attendance, Homework Outstanding, Fees), a "Next
Classes" list (next 5 scheduled sessions, from `getChildOverview` in `lib/queries/parent.ts`), and a
"Homework Outstanding" list (next 5 items with no submission yet, ordered by due date). Everything
is computed by `getChildOverview(studentId)`, which runs five queries in parallel: active
enrolments, most recent invoice, attendance grouped by status, up to 5 outstanding homework items,
and up to 5 upcoming `SCHEDULED` sessions.

### Test Cases

#### TC-PARENT-DASH-001: Dashboard renders for a parent with exactly one linked child
- **Precondition**: PARENT user has exactly one `ParentStudentLink`.
- **Role**: PARENT
- **Steps**: 1. Sign in as the parent. 2. Navigate to `/parent`.
- **Input Data**: None (no `child` query param supplied).
- **Expected Outcome**: `resolveSelectedChild` returns `children[0]` as `selected` (first child by
  `student.user.name asc`). Header description reads "A summary for {child name}." — not the
  multi-child copy. The `ChildSwitcher` component renders nothing (`options.length <= 1` returns
  `null` per `components/feature/ChildSwitcher.tsx` line 25) — no switcher UI is visible at all.
- **Notes / Edge Cases**: This is the "hidden if only 1 child" rule the task calls out explicitly —
  confirm no switcher markup exists in the DOM, not just that it's visually collapsed.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-002: Child switcher shown and functional with multiple linked children
- **Precondition**: PARENT user has 2+ `ParentStudentLink` rows (e.g. two children).
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent`. 2. Observe the switcher pills under the header. 3. Click a
  different child's pill.
- **Input Data**: None initially; then `?child=<otherStudentId>`.
- **Expected Outcome**: Header description reads "Switch between your children below." The switcher
  renders one pill per child (name + grade level, via `GraduationCap` icon), sorted alphabetically
  by name (`orderBy: { student: { user: { name: "asc" } } }` in `getChildren`). The active pill has
  `aria-current="true"` and different styling. Clicking a pill navigates to
  `{pathname}?child={studentId}` preserving other query params via
  `new URLSearchParams(searchParams.toString())`, and the dashboard re-renders scoped to the newly
  selected child.
- **Notes / Edge Cases**: The switcher is a plain `<Link>`, not client-side state — the whole page is
  a Server Component re-render on navigation, so stats must actually change to reflect the new
  child, not just the header text.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-003: `child` query param pointing at an unlinked/foreign student is rejected
- **Precondition**: PARENT user linked to student A only. Student B exists and belongs to a
  different family.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent?child=<studentB.id>` directly (URL tampering / IDOR attempt).
- **Input Data**: `child=<studentB.id>`.
- **Expected Outcome**: `resolveSelectedChild` calls `children.find(...)`; nothing matches, so it
  calls Next.js `notFound()` — the visitor gets a 404, never student B's dashboard.
- **Notes / Edge Cases**: This is the server-side half of the ownership check (6.2.7) — critical
  security test; must not depend on client-side hiding of the switcher.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-004: No children linked to the account
- **Precondition**: PARENT user with zero `ParentStudentLink` rows.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent`.
- **Input Data**: None.
- **Expected Outcome**: `getChildren` returns `[]`, `resolveSelectedChild` returns
  `{ children: [], selected: null }`. Page renders only the header + notice board + `EmptyState`
  titled "No Children Linked to Your Account" with description "Ask the center to link your child's
  account to yours — an admin does this from user management." No stat cards, no child switcher.
- **Notes / Edge Cases**: This same empty-state pattern repeats verbatim (with page-specific wording)
  across every other parent screen — Progress, Payments, Messages, Enrolment, Pickup — all guarded by
  the identical `if (!selected)` branch.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-005: Admin announcements shown via NoticeBoard
- **Precondition**: At least one active admin announcement targeted at PARENT role (or "all") exists.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent`.
- **Input Data**: None.
- **Expected Outcome**: `listAnnouncementsFor(user.role, user.id)` returns the announcement(s); the
  `NoticeBoard` renders them above the child switcher (before the stat cards), regardless of which
  child is selected — announcements are parent-account-scoped, not child-scoped.
- **Notes / Edge Cases**: Confirm announcements aimed only at other roles (e.g. STUDENT-only) do not
  appear here.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-006: Stat cards link to the correct detail pages, scoped to the selected child
- **Precondition**: Selected child has at least one active enrolment, a marked attendance record, at
  least one outstanding homework item, and an invoice.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent?child=<studentId>`. 2. Click the "Classes" stat card. 3. Go back;
  click "Attendance". 4. Go back; click "Fees".
- **Input Data**: None beyond the `child` param already in the URL.
- **Expected Outcome**: "Classes" links to `/parent/enrolment?child=<studentId>`. "Attendance" links
  to `/parent/progress?child=<studentId>#attendance` (jumps straight to the attendance card via the
  `id="attendance"` anchor on that `<Card>`). "Fees" links to `/parent/payments?child=<studentId>`.
  "Homework Outstanding" has no `href` prop at all — it is not a clickable card (only the two list
  items beneath it, "Next Classes" and "Homework Outstanding" rows, are individually clickable).
- **Notes / Edge Cases**: The "Homework Outstanding" stat card's `tone` is `"error"` when
  `outstandingHomework.length > 0`, else `"neutral"` — a color-only warning, no `href`.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-007: Attendance stat card tone bands (percentTone)
- **Precondition**: Selected child has a computable attendance rate.
- **Role**: PARENT
- **Steps**: 1. Set up attendance so the rate is (a) 90%, (b) 75%, (c) 40%, (d) no attendance marked
  at all. 2. View `/parent` for each case.
- **Input Data**: `attendanceRate` derived as `round(attended / total * 100)` where `attended` counts
  `PRESENT` + `LATE` statuses (from `getChildOverview`).
- **Expected Outcome**: Per `percentTone` in `components/ui/Chart.tsx`: `>= 85` → `success` (green);
  `70–84` → `warning` (amber); `< 70` → `error` (red); `null` (no sessions marked, i.e. `total === 0`)
  → `neutral`, and the stat card shows `"—"` instead of a percentage.
- **Notes / Edge Cases**: `LATE` counts as "attended" for the rate calculation — verify a child marked
  `LATE` for every session still shows a high percentage, not a low one.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-008: Fees stat card shows invoice status badge and links to Payments
- **Precondition**: Selected child has an invoice (any status) vs. no invoice at all.
- **Role**: PARENT
- **Steps**: 1. View dashboard with an invoice present. 2. View dashboard for a child with no
  invoices ever issued.
- **Input Data**: `invoice.total`, `invoice.status`.
- **Expected Outcome**: With an invoice: value is `formatMoney(invoice.total)`, detail shows a
  `Badge` toned via `invoiceTone[status]` with `humanise(status)` text. Without an invoice: value is
  `"—"`, detail text reads "No invoice yet" (plain text, no badge).
- **Notes / Edge Cases**: `invoice` is `findFirst` ordered by `period desc` — always the most recent
  period's invoice, regardless of its paid/unpaid status; it is NOT filtered to "current outstanding
  only" the way the Payments page's "Current Invoice" card is.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-DASH-009: "Next Classes" and "Homework Outstanding" empty states
- **Precondition**: Selected child has no upcoming `SCHEDULED` sessions / no outstanding homework.
- **Role**: PARENT
- **Steps**: 1. View dashboard for a child not enrolled in anything, or fully caught up on homework.
- **Input Data**: None.
- **Expected Outcome**: "Next Classes" card shows `EmptyState` "No upcoming classes" / "Enrol in a
  class to see the schedule here." "Homework Outstanding" card shows `EmptyState` "Nothing
  outstanding" / "{child} has submitted everything assigned so far."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 5.2 Progress

### Workflow overview
`app/(parent)/parent/progress/page.tsx` is a read-only, filterable view of one child's Test Results,
Homework, Quizzes, and Recent Attendance, each capped at `PROGRESS_WINDOW = 20` most-recent rows
(`lib/queries/parent.ts`). An optional `courseOfferingId` query param narrows every panel to a
single class (test results are narrowed by *subject* instead, since `TestResult` rows have no
`courseOfferingId` of their own — and are further filtered to `source: "CENTER"` only once
subject-scoped, i.e. school-reported results are excluded from a single-class view). Each of the
three filterable panels (Homework, Quizzes, Attendance) has its own independent
Subject/Status/Month filter set (`hwSubject`/`hwStatus`/`hwMonth`, `qzSubject`/`qzStatus`/`qzMonth`,
`attSubject`/`attMonth`/`attStatus`), all query-param driven so filtering stays server-rendered.
Tutor notes left `noteForParent` on `TutorStudentNote` are surfaced at the top, one per tutor.

### Test Cases

#### TC-PARENT-PROG-001: Unscoped progress view shows all four panels capped at 20 rows
- **Precondition**: Selected child has more than 20 attendance rows, homework items, quiz rows, and
  test results.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/progress?child=<studentId>` (no `courseOfferingId`).
- **Input Data**: None.
- **Expected Outcome**: Each of Test Results, Homework, Quizzes, Recent Attendance shows at most 20
  rows (`take: PROGRESS_WINDOW`), ordered by relevant date descending. The card description shows
  "Showing the 20 most recent. Ask the center for the full history." (via the `capped()` helper) only
  when the shown count actually equals/exceeds the 20 cap — a child with fewer than 20 rows sees no
  such caption.
- **Notes / Edge Cases**: The `capped()` helper is `shown < limit ? undefined : message` — verify the
  boundary: exactly 20 rows shows the message, 19 does not.
- **Improvement / Not Yet Built**: The four panels are independent "most recent N" windows with no
  pagination — a parent cannot page back further than 20 records from any of the four lists; the UI
  copy explicitly tells them to "ask the center" instead.

#### TC-PARENT-PROG-002: Scoped view via `courseOfferingId` — subject click-through
- **Precondition**: Selected child has an active enrolment in a course offering with attendance,
  homework, and quiz history.
- **Role**: PARENT
- **Steps**: 1. From the unscoped Progress page (or Dashboard "Next Classes"), click a subject name
  (e.g. in the Attendance table's Subject column, or a homework row's subject link).
- **Input Data**: Navigates to `/parent/progress?child=<studentId>&courseOfferingId=<id>`.
- **Expected Outcome**: Page title becomes "{Subject} Progress"; description "{child}'s attendance,
  results and homework for {subject}." Test Results card description switches to "Tuition results
  for this class only." (replacing the `capped()` caption) and only shows `source: "CENTER"` results
  for that subject. Homework/Quiz/Attendance panels are filtered to that one `courseOfferingId` only.
- **Notes / Edge Cases**: `SubjectLink` uses `relative z-10` positioning to sit above the row's
  full-row overlay `<Link>` without needing `stopPropagation` — verify clicking the subject name
  specifically navigates to the scoped progress view, not the row's own destination (homework detail
  / quiz detail).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-003: Homework subject/status/month filters
- **Precondition**: Selected child has homework across multiple subjects, some submitted, some
  graded, some not yet submitted, across multiple months.
- **Role**: PARENT
- **Steps**: 1. On Progress, use the Homework panel's Subject filter. 2. Use the Status filter,
  selecting "Submitted", "Not submit yet", and "Graded" in turn. 3. Use the Submission Date (month)
  filter.
- **Input Data**: `hwSubject`, `hwStatus` ∈ {SUBMITTED, NOT_SUBMITTED, GRADED}, `hwMonth` (derived
  from `submittedAt`, formatted `YYYY-MM`).
- **Expected Outcome**: Filtering logic (client-independent, computed server-side from query params):
  a row is shown only if it matches all set filters. `hwStatus === "GRADED"` matches
  `submissions[0]?.gradedAt != null`; `"SUBMITTED"` matches `submissions.length > 0` (regardless of
  graded); `"NOT_SUBMITTED"` matches no submission. `hwMonth` filter only matches rows that actually
  have a `submittedAt` (unsubmitted homework never matches a month filter).
  Month filter options are derived only from submitted rows' months, sorted newest-first.
- **Notes / Edge Cases**: "Not submit yet" is oddly-phrased UI copy (grammatically incomplete) —
  intentional wording per the source, worth flagging to design/copy but not a functional bug.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-004: Homework list item badges (submissionStatusLabel / Tone)
- **Precondition**: Homework rows in each of these states: graded; submitted-not-graded; not
  submitted and due today; not submitted and overdue; not submitted and due within 7 days; not
  submitted and due far in the future.
- **Role**: PARENT
- **Steps**: 1. View the Homework panel and read each badge.
- **Input Data**: None — states are derived from existing data.
- **Expected Outcome**: Graded → "Graded" badge, tone `success`. Submitted only → "Submitted", tone
  `neutral`. Not submitted, `diffDays < 0` → "Missed", tone `error`. `diffDays === 0` → "Due Today",
  tone `error`. `0 < diffDays <= 7` → "Soon", tone `warning`. `diffDays > 7` → the formatted date
  (`formatDateAutoYear`), tone `neutral`.
- **Notes / Edge Cases**: Tone and label are computed by two separate functions
  (`submissionStatusLabel`/`submissionStatusTone`) using the same day-diff math — verify they always
  agree (e.g. never "Missed" text with a `neutral` tone).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-005: Quiz list — graded quizzes show score instead of a status word
- **Precondition**: One quiz submitted and graded, one submitted but not yet graded, one not
  submitted.
- **Role**: PARENT
- **Steps**: 1. View the Quizzes panel.
- **Input Data**: None.
- **Expected Outcome**: Graded row's badge shows `"{score}/{maxScore}"` literally (not the word
  "Graded"), tone `success`. Submitted-ungraded row's badge shows the date-driven label (e.g. "Soon",
  "Due Today") with `submissionStatusTone`, since `graded` is false. Unsubmitted quizzes that have
  passed their `postAt` gate are listed too (the query explicitly includes non-submitted quizzes —
  see workflow overview) with the same due-date-driven label.
- **Notes / Edge Cases**: Only submitted quiz rows are clickable (`{submitted && <Link .../>}`) —
  unsubmitted quiz rows render but have no overlay link, so clicking one does nothing.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-006: Quiz gated by `postAt` and unpublished quizzes never appear
- **Precondition**: A quiz exists for the child's class with `postAt` set in the future.
- **Role**: PARENT
- **Steps**: 1. View Progress before the `postAt` timestamp arrives.
- **Input Data**: None.
- **Expected Outcome**: The quiz query filters `OR: [{ postAt: null }, { postAt: { lte: now } }]` —
  a future-`postAt` quiz is excluded entirely from the Quizzes panel until that time passes.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-007: Recent Attendance panel — overall rate banner and per-row status badges
- **Precondition**: Selected child has at least one attendance row.
- **Role**: PARENT
- **Steps**: 1. View the Recent Attendance card.
- **Input Data**: None.
- **Expected Outcome**: A summary banner shows "{rate}% overall attendance" (computed over ALL
  attendance rows fetched — not affected by the Subject/Month/Status filters below it, since
  `attendanceTotalAll`/`attendancePresentAll` are computed before the `attendanceRows` filter is
  applied) plus "Last marked {date} · {status}" for the most recent row (`attendance[0]`, which is
  ordered desc regardless of filters). Each table row's Status column shows a `Badge` toned via
  `attendanceTone`: PRESENT → success, LATE → warning, ABSENT → error, EXCUSED → neutral, labeled via
  `attendanceStatusLabel` (EXCUSED is displayed as "Leave", not "Excused").
- **Notes / Edge Cases**: The overall-rate banner does NOT recompute when Subject/Month/Status
  filters narrow the visible table rows — this is a deliberate design choice worth confirming with
  product intent (rate reflects the whole scoped history, table reflects the filtered slice), but
  testers should not mistake it for a bug where the banner "doesn't update."
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-008: Attendance Status filter option "Leave" maps to EXCUSED
- **Precondition**: Child has at least one EXCUSED attendance row (e.g. from an approved MC).
- **Role**: PARENT
- **Steps**: 1. Use the Attendance panel's Status filter, select "Leave".
- **Input Data**: `attStatus=EXCUSED`.
- **Expected Outcome**: Only rows with `status === "EXCUSED"` are shown, even though the filter
  option is user-facing labeled "Leave" (its underlying `value` is the enum `"EXCUSED"`).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-009: Tutor comments visible per-tutor at the top of the page
- **Precondition**: One or more `TutorStudentNote` rows exist for the child with a non-null
  `noteForParent`.
- **Role**: PARENT
- **Steps**: 1. Navigate to Progress for that child.
- **Input Data**: None.
- **Expected Outcome**: A note block appears above the Test Results card for each tutor with a note
  set, reading "Note from {tutor name}" followed by the note text (`whitespace-pre-line`). Notes with
  `noteForParent: null` are excluded by the query (`where: { noteForParent: { not: null } }`).
- **Notes / Edge Cases**: This is a query-time filter, not a null check — a tutor's note that is an
  empty string `""` (not `null`) would still appear as an empty note block since `notes.map` uses
  `note.noteForParent ?? ""` — verify whether the UI is meant to hide truly-empty strings too, or
  only actual nulls; as coded, an empty-string note still renders its "Note from X" heading with a
  blank body.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PROG-010: Test result row rendering
- **Precondition**: Child has at least one `TestResult`.
- **Role**: PARENT
- **Steps**: 1. View the Test Results card.
- **Input Data**: None.
- **Expected Outcome**: Columns: Test (testName), Subject, Score (`{score}/{maxScore}`), Remarks
  (`row.remarks ?? "—"`).
- **Notes / Edge Cases**: When `courseOfferingId` scoping is active, only `source: "CENTER"` (tutor-
  entered) results show — a school-reported result for that subject is hidden in the scoped view,
  though it would show in the unscoped view.
- **Improvement / Not Yet Built**: None identified.

---

## 5.3 Payments

### Workflow overview
`app/(parent)/parent/payments/page.tsx` shows a "Current Invoice" card (the first non-`PAID`
invoice, most recent period first) with a line-item breakdown (`InvoiceBreakdown`) and a computed
late fee, plus an "All Invoices" history table. There is deliberately no online payment gateway in
v1 — the page states this directly ("Online payment is not available yet. Pay at the center counter
or by bank transfer... An admin marks the invoice paid once it clears").

### Test Cases

#### TC-PARENT-PAY-001: Current Invoice card — outstanding balance display
- **Precondition**: Selected child has an invoice with `status !== "PAID"` (e.g. `UNPAID`,
  `PARTIAL`, or `OVERDUE`).
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/payments?child=<studentId>`.
- **Input Data**: None.
- **Expected Outcome**: `current = invoices.find(i => i.status !== "PAID")` — the first such invoice
  by `period desc` order. Large total shown as `formatMoney(Number(current.total) + lateFee.amount)`
  — i.e. the displayed headline figure already includes any accrued late fee. A `Badge` toned via
  `invoiceTone[status]` is shown (UNPAID/PARTIAL → warning, OVERDUE → error, CANCELLED → neutral,
  PAID → success — though PAID never reaches this branch since `current` excludes it).
- **Notes / Edge Cases**: The task description's "outstanding balance display rules (red when > 0)"
  maps here to invoice *status* tone, not a literal balance-amount color rule — OVERDUE is red,
  UNPAID/PARTIAL are amber, not red, even though both represent a positive outstanding amount. Verify
  this matches intended design (status-based, not amount-based, coloring).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PAY-002: All invoices settled — "Nothing outstanding" empty state
- **Precondition**: Every invoice for the selected child has `status === "PAID"`.
- **Role**: PARENT
- **Steps**: 1. Navigate to Payments.
- **Input Data**: None.
- **Expected Outcome**: `current` is `undefined`; the Current Invoice card shows `EmptyState`
  "Nothing outstanding" / "All invoices for {child} have been settled."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PAY-003: Late fee accrual on an OVERDUE invoice
- **Precondition**: `current.status === "OVERDUE"`, `current.dueDate` is in the past, and
  `getLateFeePerDay()` (a center-wide setting) is > 0.
- **Role**: PARENT
- **Steps**: 1. View Payments for a child with an overdue invoice.
- **Input Data**: `lateFeePerDay` from settings; `dueDate` in the past.
- **Expected Outcome**: `computeLateFee(dueDate, status, perDay)` from `lib/billing/lateFee.ts`
  computes `days = floor((now - dueDate) / MS_PER_DAY)`; `amount = days * perDay`. Both `days` and
  `amount` are only non-zero when `status === "OVERDUE"` AND `perDay > 0` AND `days > 0` — any other
  combination returns `{ days: 0, amount: 0 }`. The `InvoiceBreakdown` component receives this and
  the headline total includes it.
- **Notes / Edge Cases**: A `PARTIAL` or plain `UNPAID` (not yet `OVERDUE`) invoice accrues **no**
  late fee regardless of how overdue its `dueDate` looks — the fee is gated strictly on the `status`
  enum value being `OVERDUE`, computed fresh on every page view (no scheduled job/cron writes this to
  the DB), per the function's own doc comment.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PAY-004: Invoice line items and discount/tax breakdown
- **Precondition**: Current invoice has `lines`, a `discountAmount`, and a `taxRate`/`taxAmount`.
- **Role**: PARENT
- **Steps**: 1. View the Current Invoice card.
- **Input Data**: None.
- **Expected Outcome**: `InvoiceBreakdown` receives `lines` (id/description/lineTotal), discount,
  tax rate/amount, total, and the computed late fee object, and renders them as a breakdown beneath
  the headline total.
- **Notes / Edge Cases**: Older invoices "raised before line items existed have none" per the code
  comment — verify an invoice with `lines: []` still renders sensibly (no crash, no empty-table
  artifact) rather than assuming every invoice has at least one line.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PAY-005: Invoice note shown when present
- **Precondition**: Current invoice has a non-null `note`.
- **Role**: PARENT
- **Steps**: 1. View the Current Invoice card.
- **Input Data**: None.
- **Expected Outcome**: The note text renders in a `bg-surface` box below the breakdown. Absent when
  `note` is null.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PAY-006: "How to Pay" panel — no payment gateway
- **Precondition**: A current (non-PAID) invoice exists.
- **Role**: PARENT
- **Steps**: 1. View the Current Invoice card.
- **Input Data**: None.
- **Expected Outcome**: A static panel reads: "Online payment is not available yet. Pay at the
  center counter or by bank transfer, quoting {child name} and the period {period}. An admin marks
  the invoice paid once it clears, and the status here updates." There is no "Pay Now" button or form
  anywhere on this page.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: Online/gateway payment is explicitly out of scope for v1 per the
  code's own comment ("Section 8: no gateway in v1 — no card details are ever collected"). A test
  plan targeting online payment collection should treat this as a confirmed non-feature, not a defect.

#### TC-PARENT-PAY-007: All Invoices history table
- **Precondition**: Selected child has 2+ invoices across different periods/statuses.
- **Role**: PARENT
- **Steps**: 1. Scroll to the "All Invoices" card.
- **Input Data**: None.
- **Expected Outcome**: Table columns: Period, Amount (`formatMoney(total)`), Due (`formatDate`),
  Status (Badge, `invoiceTone`), Paid On (`formatDate(paidAt)` or `"—"` if not yet paid). Ordered by
  `period desc`. No pagination — all invoices for the child are shown at once.
- **Notes / Edge Cases**: `EmptyState` "No invoices yet" / "Invoices appear here once the center
  issues them." shown when the child has never been invoiced.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PAY-008: No children linked — empty state
- **Precondition**: PARENT with zero linked children.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/payments`.
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No children linked to your account" / "Ask the center to link
  your child's account to yours."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 5.4 Messages (Tutor Follow-up)

### Workflow overview
`app/(parent)/parent/messages/page.tsx` renders one `Card` per tutor currently teaching the selected
child (derived from active enrolments, via `getChildThreads` in `lib/queries/parent.ts`), each with
its own message thread and a `MessageComposer`. Threads are keyed uniquely by
`(parentId, studentId, tutorId)` — one thread per parent/child/tutor triple, never a free-form inbox.
`sendMessage` (`lib/actions/messages.ts`) both creates the thread on first send (parent-initiated
only) and appends subsequent messages.

### Test Cases

#### TC-PARENT-MSG-001: One thread card per tutor currently teaching the child
- **Precondition**: Selected child has active enrolments with 2 different tutors.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/messages?child=<studentId>`.
- **Input Data**: None.
- **Expected Outcome**: `getChildThreads` returns a `tutors` list built from
  `tutorProfile.findMany({ offerings: { some: { enrolments: { some: { studentId, status: "ACTIVE" } } } } } })`
  — exactly the tutors teaching this child's *active* enrolments (a tutor for a `DROPPED` enrolment
  is excluded). One `Card` renders per tutor, header shows tutor name and the comma-joined subject
  names they teach this child.
- **Notes / Edge Cases**: A tutor teaching the child in two different offerings (e.g. two sections)
  still yields exactly one card (the `tutorProfile.findMany` groups by tutor, not by offering); the
  subject list in the header would show both subjects.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MSG-002: No tutors to message
- **Precondition**: Selected child has no active enrolments.
- **Role**: PARENT
- **Steps**: 1. Navigate to Messages.
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No tutors to message" / "{child} is not enrolled in any class
  yet."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MSG-003: Sending the first message to a tutor creates a new thread
- **Precondition**: Tutor teaches the child but no `MessageThread` exists yet between this parent,
  student, and tutor.
- **Role**: PARENT
- **Steps**: 1. Type a message in that tutor's composer. 2. Submit.
- **Input Data**: `body` (required, min length 1 per `messageSchema`), `studentId`, `tutorId`, no
  `threadId`.
- **Expected Outcome**: `sendMessage` re-verifies via `assertCanAccessStudent` that the caller is
  linked to `studentId`. Since no `threadId` was submitted, it requires `user.role === PARENT`
  (guards against a tutor trying to originate a thread) — then re-verifies server-side that this
  tutor actually teaches this child via an active enrolment lookup (never trusting the client-
  supplied `tutorId`/`studentId` pairing), fails with "That tutor does not teach your child. Pick
  one of their own tutors." otherwise. On success, `messageThread.upsert` (unique on
  `parentId_studentId_tutorId`) creates the thread and the message is appended. Toast/success
  message: "Message sent." Form resets (`resetOnSuccess`).
- **Notes / Edge Cases**: The upsert makes this action idempotent against a race — two rapid sends
  before a thread exists will both land in the same thread rather than creating duplicates.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MSG-004: Sending to an existing thread appends a message
- **Precondition**: A `MessageThread` already exists with prior messages.
- **Role**: PARENT
- **Steps**: 1. Type a reply. 2. Submit.
- **Input Data**: `threadId` (hidden field), `studentId`, `tutorId`, `body`.
- **Expected Outcome**: Server re-verifies the caller is actually a participant in that thread
  (`OR: [{ parent: { userId } }, { tutor: { userId } }]`) before appending — this covers both the
  parent-sender and (structurally) a tutor-sender case, even though this UI only ever posts as
  parent. Message appended with `senderId: user.id`.
- **Notes / Edge Cases**: A malicious/tampered `threadId` belonging to someone else's thread throws
  `AuthorizationError` rather than silently posting.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MSG-005: Message bubble alignment reflects sender
- **Precondition**: Thread has messages from both the parent and the tutor.
- **Role**: PARENT
- **Steps**: 1. View a thread with mixed senders.
- **Input Data**: None.
- **Expected Outcome**: `message.senderId === user.id` (the viewing parent) → bubble aligns
  `self-end`, `bg-surface`, labeled "You". Otherwise → `self-start`, `bg-bg`, labeled with the
  tutor's name. Timestamp via `formatDateTime`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MSG-006: Empty message body is rejected
- **Precondition**: Composer open for a tutor.
- **Role**: PARENT
- **Steps**: 1. Submit with an empty body.
- **Input Data**: `body=""`.
- **Expected Outcome**: `messageSchema` requires `body.min(1, "Write a message first.")` — form
  submission is blocked client-side (the `Textarea` has `required`) and, even if bypassed, the server
  action returns `fail(...)` with that field error.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MSG-007: Non-parent cannot originate a new thread through this action
- **Precondition**: N/A (server-side guard test, not reachable via this UI).
- **Role**: PARENT (contrast case: TUTOR calling `sendMessage` with no `threadId`)
- **Steps**: 1. (Conceptual/API-level) Call `sendMessage` as a TUTOR with no `threadId`.
- **Input Data**: `studentId`, `tutorId`, `body`, no `threadId`.
- **Expected Outcome**: `if (user.role !== Role.PARENT) return fail("Only a parent can start a new
  thread in v1.")`.
- **Notes / Edge Cases**: This is enforced even though `requireRoleForAction` allows both PARENT and
  TUTOR to call `sendMessage` at all (a tutor can reply into an existing thread, just never
  originate one) — worth a dedicated automated/API-level test since the tutor-side UI may not expose
  a "start new thread" affordance to begin with.
- **Improvement / Not Yet Built**: None identified.

---

## 5.5 Enrolment (on behalf of a child)

### Workflow overview
`app/(parent)/parent/enrolment/page.tsx` lets a parent manage a child's active enrolments: view
currently-enrolled classes with a "Drop" button, and browse/filter available classes with "Enrol" or
— for a subject the child is already in — "Change" (swap to a different slot of the same subject).
Actions live in `lib/actions/enrolment.ts`: `enrolInCourse`, `changeCourse`, `dropCourse`, all shared
across STUDENT/PARENT/ADMIN callers via a common `resolveStudentId()` helper.

### Test Cases

#### TC-PARENT-ENR-001: Enrolled classes list with Drop action
- **Precondition**: Selected child has 1+ ACTIVE enrolments.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/enrolment?child=<studentId>`.
- **Input Data**: None.
- **Expected Outcome**: Each enrolled offering shows subject name + grade level, day/time
  (`DAY_NAMES[dayOfWeek]`, `formatTimeRange`), and tutor name, plus a "Drop" button.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-002: Drop a class — confirmation and fee-adjustment caveat
- **Precondition**: Child is actively enrolled in a course offering.
- **Role**: PARENT
- **Steps**: 1. Click "Drop" on an enrolled class. 2. Confirm the browser confirm dialog.
- **Input Data**: `courseOfferingId`, `studentId` (both passed as hidden fields on the
  `ActionButton`).
- **Expected Outcome**: Confirm text: "Drop {subject} for {child}? Fees already invoiced are not
  adjusted automatically." `dropCourse` re-resolves and re-verifies `studentId` ownership via
  `assertCanAccessStudent` (through `resolveStudentId`), verifies the enrolment exists and is
  `ACTIVE` (fails "Not currently enrolled in that class." otherwise), sets status to `DROPPED`.
  Success message: "Class dropped. Fees already invoiced are not adjusted automatically — contact the
  center if an adjustment is needed."
- **Notes / Edge Cases**: The confirm-dialog copy and the success-toast copy both restate the no-
  auto-adjustment caveat — verify both, since a parent might dismiss the confirm without reading it
  and rely on the toast.
- **Improvement / Not Yet Built**: Automatic fee proration/adjustment on drop is explicitly not
  built — dropping a class never touches an already-issued invoice. This is stated as a deliberate
  behavior in both UI copy paths, not a bug.

#### TC-PARENT-ENR-003: Enrol the child in a new class
- **Precondition**: Selected child not yet enrolled in the target offering; offering has open seats;
  no time clash.
- **Role**: PARENT
- **Steps**: 1. Filter/browse Available Classes. 2. Click "Enrol" on an offering.
- **Input Data**: `courseOfferingId`, `studentId`.
- **Expected Outcome**: `enrolInCourse` re-verifies ownership, checks the offering exists, checks not
  already `ACTIVE`-enrolled (`fail("Already enrolled in that class.")`), checks capacity
  (`_count.enrolments >= capacity` → `fail("{subject} is full ({capacity} places). Ask the center
  about opening another slot.")`), checks for a day/time clash against the child's other active
  enrolments (`fail("That clashes with {subject}, already booked at the same time.")`). On success:
  creates (or reactivates a previously-`DROPPED` row via update) the enrolment, message "Enrolled in
  {subject}."
- **Notes / Edge Cases**: Re-enrolling in a subject the child was previously `DROPPED` from reuses
  the same `Enrolment` row (`studentId_courseOfferingId` unique constraint) rather than creating a
  duplicate — verify no unique-constraint error surfaces to the parent.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-004: Full class — capacity check
- **Precondition**: Target offering's active enrolment count equals its `capacity`.
- **Role**: PARENT
- **Steps**: 1. Attempt to enrol the child in the full class.
- **Input Data**: `courseOfferingId` of a full offering.
- **Expected Outcome**: `fail("{subject} is full ({capacity} places). Ask the center about opening
  another slot.")` — no enrolment row created.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-005: Time-clash prevention on enrol
- **Precondition**: Child already has an active enrolment overlapping the target offering's
  day-of-week and time window.
- **Role**: PARENT
- **Steps**: 1. Attempt to enrol in the overlapping class.
- **Input Data**: `courseOfferingId`.
- **Expected Outcome**: `fail("That clashes with {existing subject}, already booked at the same
  time.")` — clash detected via `startTime < other.endTime AND endTime > other.startTime` on the
  same `dayOfWeek`.
- **Notes / Edge Cases**: Back-to-back classes (one ending exactly when another starts) do NOT
  count as a clash — the comparison is strict `<`/`>`, so a 3:00–4:00 class and a 4:00–5:00 class on
  the same day do not clash.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-006: Class-change flow — swap to a different slot of the same subject
- **Precondition**: Child actively enrolled in Subject X, offering A. Offering B (same subject,
  different day/time or tutor) exists with open seats and no clash with the child's *other*
  enrolments.
- **Role**: PARENT
- **Steps**: 1. In "Available Classes", find offering B, which is presented as a "Change" action
  (not "Enrol") because `enrolledSubjectOfferingId[subject.id]` already maps to offering A. 2. Submit
  the change.
- **Input Data**: `fromCourseOfferingId=A`, `toCourseOfferingId=B`, `studentId`.
- **Expected Outcome**: `changeCourse` validates `toOffering` exists, checks not already `ACTIVE` in
  B, checks B's capacity, checks for a clash against the child's other active enrolments — explicitly
  *excluding* offering A itself from the clash check (`courseOfferingId: { not: fromCourseOfferingId
  || undefined }`), so a same-time swap never "clashes with itself". On success, both writes happen
  in one `$transaction`: A is set to `DROPPED` (only if it was found and still `ACTIVE`), B is
  created or reactivated to `ACTIVE`. Message: "Changed to the new {subject} class."
- **Notes / Edge Cases**: If `fromCourseOfferingId` is blank/omitted, the transaction skips the
  "drop" step entirely and just adds B — this is the enrol path with a same-subject slot awareness,
  not a true swap, when no prior offering id is supplied.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-007: Enrolment/Change filters (Subject, Date, Time bucket, Tutor)
- **Precondition**: Multiple available offerings across different subjects/days/times/tutors.
- **Role**: PARENT
- **Steps**: 1. Apply each `SectionFilters` control in turn: Subject, Date (day of week), Time
  (Morning/Afternoon/Evening), Tutor.
- **Input Data**: `subject`, `day` (0–6), `time` ∈ {morning, afternoon, evening}, `tutor`.
- **Expected Outcome**: `timeBucket(startMinutes)`: `< 12:00` → morning; `< 17:00` → afternoon; else
  evening. Only offerings not already enrolled in (`availableAll`) populate the filter option lists
  and are filtered by all four params combined (AND).
- **Notes / Edge Cases**: A class starting exactly at 12:00 falls into "Afternoon" (boundary is
  `< 12*60`, not `<=`), and one starting exactly at 17:00 falls into "Evening" — boundary tests worth
  running explicitly.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-008: No children linked — empty state
- **Precondition**: PARENT with zero linked children.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/enrolment`.
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No children linked to your account" / "Ask the center to link
  your child's account to yours."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-ENR-009: Attempting to act on a child not linked to this parent (IDOR)
- **Precondition**: Parent linked to child A only.
- **Role**: PARENT
- **Steps**: 1. Craft a form submission for `enrolInCourse`/`dropCourse`/`changeCourse` with
  `studentId` set to an unrelated child B.
- **Input Data**: `studentId=<childB.id>`, valid `courseOfferingId`.
- **Expected Outcome**: `resolveStudentId` calls `assertCanAccessStudent(user, studentId)`, which for
  a PARENT looks up `ParentStudentLink` scoped to `{ studentId, parent: { userId } }` — no link found
  for child B → throws `AuthorizationError`, caught inside `resolveStudentId`'s try/catch and
  surfaced as `fail("Choose which child to enrol/drop/change the class for.")` (not a raw 403/500).
- **Notes / Edge Cases**: This is the enrolment-side equivalent of the dashboard's 6.2.7 ownership
  check — must be exercised at the Server Action layer, independent of what the enrolment page's own
  child selector would ever submit.
- **Improvement / Not Yet Built**: None identified.

---

## 5.6 MC Application (on behalf of a child)

### Workflow overview
`app/(parent)/parent/mc/page.tsx` and `.../mc/new/page.tsx` share the generic `MCPanel` /
`MCApplicationForm` components used by every role (`components/feature/MCPanel.tsx`,
`MCApplicationForm.tsx`) — for a parent, the form's "Who" step requires picking `onBehalfOfStudentId`
from the parent's linked children (no leave-type step, since students draw on no leave balance). All
submission/review/withdrawal logic lives in `lib/actions/mc.ts`.

### Test Cases

#### TC-PARENT-MC-001: Submitting an MC on behalf of a linked child
- **Precondition**: Parent has 1+ linked children.
- **Role**: PARENT
- **Steps**: 1. Go to `/parent/mc`, click "New Application". 2. Step "Who and What Kind": choose the
  child from `childOptions`. 3. Step "Dates": pick `dateFrom`/`dateTo`, optionally `dayPart`
  (Full/AM/PM). 4. Step "Reason": enter a reason (10+ chars), optionally attach a file. 5. Submit.
- **Input Data**: `onBehalfOfStudentId`, `dateFrom`, `dateTo` (both `YYYY-MM-DD`), `reason` (≥10
  chars per `mcApplicationSchema`), `dayPart` ∈ {FULL, AM, PM} (default FULL), optional `attachment`
  file (PDF/PNG/JPG/WEBP, ≤10MB per `checkMCUpload`).
- **Expected Outcome**: `submitMCApplication` re-verifies `assertCanAccessStudent(user,
  onBehalfOfStudentId)` — a parent's `onBehalfOfStudentId` must be a linked child. Since caller role
  is PARENT (not staff), `leaveTypeId` stays `null` — no leave-type selection is required or possible
  for a student's MC. On success, redirects to `returnTo` (`/parent/mc`) where the new application
  appears with status PENDING. Success message: "MC submitted. You'll see the decision here once an
  admin reviews it."
- **Notes / Edge Cases**: A parent submitting *without* selecting a child (`onBehalfOfStudentId`
  blank) is rejected: `if (!onBehalfOfStudentId && user.role === PARENT) return fail("Choose which
  child this MC is for.")` — this only triggers for PARENT role; a student filing for themselves
  never needs this field at all.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MC-002: dateTo before dateFrom is rejected
- **Precondition**: N/A.
- **Role**: PARENT
- **Steps**: 1. Fill the form with `dateTo` earlier than `dateFrom`. 2. Submit.
- **Input Data**: e.g. `dateFrom=2026-08-20`, `dateTo=2026-08-15`.
- **Expected Outcome**: `mcApplicationSchema`'s `.refine` fails with "The end date cannot be before
  the start date." on the `dateTo` field.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MC-003: Attachment validation (extension and size)
- **Precondition**: N/A.
- **Role**: PARENT
- **Steps**: 1. Attach a disallowed file type (e.g. `.docx`). 2. Attach an allowed type over 10MB.
- **Input Data**: File extensions: allowed = pdf/png/jpg/jpeg/webp; any other extension is rejected.
  `MAX_MC_BYTES = 10 * 1024 * 1024`.
- **Expected Outcome**: `checkMCUpload` returns "Only PDF or image files (PNG, JPG, WEBP) are
  accepted." for a bad extension, or "Files must be under 10MB." for an oversized file — surfaced as
  a field error on `attachment` before the application row is even created.
- **Notes / Edge Cases**: The check only runs `if (hasAttachment)` — a blank attachment field is
  valid (attachment is optional).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MC-004: Application History shows status and can be filtered
- **Precondition**: Parent (as applicant) has multiple MC applications across children, years,
  months, and statuses.
- **Role**: PARENT
- **Steps**: 1. View `/parent/mc`. 2. Use Search, Year, Month filters.
- **Input Data**: Search matches against `reason`, `categoryLabel`, `leaveTypeLabel` (case-
  insensitive substring). Year/Month filter on `dateFrom`.
- **Expected Outcome**: Each row shows date range, "For {child name}" (via `onBehalfOfName`, resolved
  client-side from `onBehalfOfStudentId` against the parent's own children map — since the query is
  `where: { applicantId: user.id }`, this correctly scopes to applications *this parent filed*,
  across all their children, not just the currently-selected one), reason, and a status `Badge`
  toned via `requestTone` (PENDING → warning, APPROVED → success, REJECTED → error).
- **Notes / Edge Cases**: `/parent/mc` has no leave-type filter chip visible for a parent (no
  `leaveTypeId` set on student MCs), so that Select does not render (`leaveTypeOptions.length === 0`
  guards it).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MC-005: Withdraw a still-pending application
- **Precondition**: An MC application filed by this parent, `status === "PENDING"`.
- **Role**: PARENT
- **Steps**: 1. On `/parent/mc`, click "Withdraw" on a pending row.
- **Input Data**: `id`.
- **Expected Outcome**: `withdrawMCApplication` verifies `application.applicantId === user.id`
  (throws `AuthorizationError` otherwise — note this checks the *applicant*, i.e. the parent who
  filed, not the child) and `status === "PENDING"` (fails "An application that has been reviewed
  cannot be withdrawn." otherwise). On success, the row is hard-deleted (`prisma.mCApplication.delete`).
- **Notes / Edge Cases**: Withdraw is only offered in the UI when `!detailHrefBase` — the parent MC
  panel has no `detailHrefBase`, so withdraw buttons do appear here (unlike some other roles' MC
  screens that link to a detail page instead).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-MC-006: Approved MC auto-marks EXCUSED attendance for overlapping classes
- **Precondition**: Admin approves a pending MC filed on behalf of the child, whose date range
  overlaps one or more scheduled (non-cancelled) `ClassSession`s the child is actively enrolled in.
- **Role**: ADMIN performs the approval; PARENT/child observe the effect (cross-role verification).
- **Steps**: 1. As ADMIN, approve the application (`reviewMCApplication`, `decision=APPROVED`). 2. As
  PARENT, view Progress → Recent Attendance for the child.
- **Input Data**: N/A (server-side effect).
- **Expected Outcome**: `excuseOverlappingSessions` runs: for every non-cancelled `ClassSession` in
  the date range that the child is actively enrolled in, and whose `startTime` falls inside the
  approved `dayPart` window (via `coversSession`), an `Attendance` row is upserted to `EXCUSED` with
  `note: "Auto-excused by approved MC."` and `markedById: null` — UNLESS that session already has a
  *human*-marked attendance row (`markedById` not null) for this child, in which case it is left
  untouched (a tutor's own PRESENT mark for day 1 of a 3-day MC survives).
- **Notes / Edge Cases**: A half-day (`AM`/`PM`) MC only excuses sessions in that half — `coversSession`
  checks `sessionStartMinutes < noon` for AM, `>= noon` for PM. Half-day dayPart is silently treated
  as `FULL` if the request spans more than one calendar day (per `MCApplicationForm`'s own hint text
  and `workingDaysBetween`'s day-count logic, though `coversSession` itself does still filter by
  dayPart regardless of span — verify the actual excusal behavior matches the hint text for a multi-
  day AM/PM request).
- **Improvement / Not Yet Built**: Fees are explicitly NOT prorated when an MC is approved (per the
  `reviewMCApplication` doc comment: "fees are NOT prorated (6.2.2)") — confirmed non-feature, not a
  gap.

#### TC-PARENT-MC-007: MC approval statuses visible to the parent — PENDING / APPROVED / REJECTED
- **Precondition**: Applications in each of the three states.
- **Role**: PARENT
- **Steps**: 1. View `/parent/mc` with applications in each status.
- **Input Data**: None.
- **Expected Outcome**: Badge/tone per `requestTone`: PENDING → warning/amber, APPROVED →
  success/green, REJECTED → error/red, label via `humanise(status)`. A rejected application also
  carries a `reviewNote` (admin is required to give one — see rejection rule below), though the
  parent-facing `MCPanel` row does not appear to render `reviewNote` inline on the list (only status
  + reason + optional "For {child}" line) — verify whether the admin's rejection reason is actually
  surfaced anywhere on the parent's own MC screen, since `MCRow`/`MCPanel`'s row markup shown to a
  non-`detailHrefBase` caller does not print `reviewNote`.
- **Notes / Edge Cases**: Flagged for verification — the parent MC screen has no `detailHrefBase`
  (`newHref="/parent/mc/new"`, no detail link), so there's no drill-down page where `reviewNote`
  might otherwise be shown either.
- **Improvement / Not Yet Built**: Rejection reason (`reviewNote`), which the admin is required to
  provide, does not appear to be rendered anywhere on the parent's MC list or a detail view — worth
  confirming with the team whether this is intended (e.g. shown only via a notification/other
  channel) or a genuine display gap.

#### TC-PARENT-MC-008: Stale pending application auto-rejected before it can be approved
- **Precondition**: A pending MC's `dateFrom` has already passed and no admin decision was made.
- **Role**: PARENT (observes the effect); auto-run is triggered on the admin MC screen load.
- **Steps**: 1. As ADMIN, open `/admin/mc` (which runs `autoRejectStaleRequests()` — no scheduler
  exists in v1, this runs opportunistically on page load per its doc comment). 2. As PARENT, view
  `/parent/mc`.
- **Input Data**: N/A.
- **Expected Outcome**: The application's status flips to REJECTED, `autoRejected: true`,
  `reviewNote: "Automatically rejected: the requested date passed before this was reviewed."` The
  parent sees it as REJECTED (error tone) in their history; whether the auto-reject reason text
  reaches the parent view is subject to the same `reviewNote`-not-rendered caveat noted above.
- **Notes / Edge Cases**: This only triggers when an admin actually visits `/admin/mc` — a parent
  cannot force it, and a stale request left un-visited by any admin stays PENDING indefinitely.
- **Improvement / Not Yet Built**: No scheduled job exists to run `autoRejectStaleRequests()`
  independent of an admin opening the MC screen — confirmed as a deliberate v1 limitation per the
  function's own doc comment ("Runs when an admin opens the MC screen — there is no scheduler in
  v1"), not a bug, but worth flagging as a future-work item.

#### TC-PARENT-MC-009: No children linked — cannot file on behalf of anyone
- **Precondition**: Parent has zero linked children.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/mc` and `/parent/mc/new`.
- **Input Data**: None.
- **Expected Outcome**: Both pages short-circuit to `EmptyState` "No children linked to your
  account" / "Ask the center to link your child's account to yours before submitting an MC." — the
  form itself is never rendered.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 5.7 Pickup Settings (Transport)

### Workflow overview
`app/(parent)/parent/pickup/page.tsx` is the parent-facing half of the Transport module (shared
logic with the student's own Transport screen and the admin's Transport oversight screen). It shows
either the child's current reservation (route, driver location, pickup time/address, cancel/rearrange
controls, subject to a lead-time lock) or, if unreserved, a "Reserve Transport" form listing active
routes with computed seat availability. Actions live in `lib/actions/transport.ts`.

### Test Cases

#### TC-PARENT-PICK-001: Reserving transport for the child
- **Precondition**: Child has no active `TransportReservation`; at least one active route exists.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/pickup?child=<studentId>`. 2. Choose a route, enter pickup
  address (or click "Locate Me" to reverse-geocode via Nominatim), pick a pickup time. 3. Submit.
- **Input Data**: `routeId`, `pickupAddress` (≥6 chars per `reservationSchema`), `pickupTime`
  (`HH:MM`), `studentId` (hidden field).
- **Expected Outcome**: `createReservation` re-verifies `assertCanAccessStudent`. Checks the route's
  `pickupWindowStart`/`pickupWindowEnd` (if set) and rejects a time outside that window: "{route}'s
  driver passes through your area between {start} and {end} — pick a time in that window." Checks
  the child isn't already booked on a *different* route ("Already booked on {route}. Cancel that
  reservation first."). Uses `SELECT ... FOR UPDATE` on the route row inside a transaction to
  atomically recheck seat capacity against `driver.vehicleSeats`, throwing a `RouteFullError` (caught
  and surfaced as "{route} filled up just now ({seats} seats). Ask the center about another route.")
  if the seat count has since filled. On success: reservation is created/reactivated (upsert on
  `studentId_routeId`), message "Transport reserved on {route}."
- **Notes / Edge Cases**: A route with `driver.vehicleSeats` of 0 (or no driver at all) is treated as
  unlimited-seat (`seats > 0 && activeCount >= seats` never trips when `seats === 0`) — verify this
  matches intent (no driver assigned yet ≠ zero capacity).
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-002: Reserve form seat-count display
- **Precondition**: Multiple active routes with varying reservation counts vs. driver `vehicleSeats`.
- **Role**: PARENT
- **Steps**: 1. Open the Reserve Transport form and review route option labels.
- **Input Data**: None.
- **Expected Outcome**: Each option label is `"{name} — {areasServed}{window}{seatsNote}"` where
  `window` appends `" · pickup {start}–{end}"` only if both window bounds are set, and `seatsNote`
  appends `" ({left} seats left)"` only when `seats > 0` (`left = max(seats - reservationCount, 0)` —
  never shows a negative number even if somehow over-booked).
- **Notes / Edge Cases**: A route with `seats === 0` (no vehicle-seat figure set) shows no seat count
  at all in its label, not "(0 seats left)".
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-003: No routes available
- **Precondition**: No active routes exist / no routes returned.
- **Role**: PARENT
- **Steps**: 1. Navigate to Pickup Settings for an unreserved child when `routes.length === 0`.
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No routes available" / "The center has not set up transport
  routes yet." (Reserve form not rendered.)
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-004: Existing reservation view — route, driver location, cancel
- **Precondition**: Child has an active `TransportReservation`.
- **Role**: PARENT
- **Steps**: 1. Navigate to Pickup Settings.
- **Input Data**: None.
- **Expected Outcome**: Card header shows route name + `areasServed`, with a "Cancel" `ActionButton`.
  Body shows `PickupSection` (read-only pickup time/address with a "Rearrange" button opening an edit
  modal) and a `DriverLocationMap` card showing `lastPing` lat/lng/timestamp/minutesAgo (or nulls if
  no ping yet) and the driver's `onDuty` state.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-005: Rearrange lead-time lock — cannot cancel/edit inside the lock window
- **Precondition**: Reservation's `pickupTime` (today) is less than `REARRANGE_LOCK_MINUTES = 60`
  minutes away (and has not already passed), i.e. `0 <= minutesUntilPickup < 60`.
- **Role**: PARENT
- **Steps**: 1. View Pickup Settings when inside the lock window. 2. Attempt to click "Rearrange" or
  "Cancel".
- **Input Data**: None.
- **Expected Outcome**: A warning banner reads "Too close to pickup to rearrange or cancel — today's
  pickup is in {N} minute{s}. Call the center if this is urgent." Both the "Cancel"
  `ActionButton`(`disabled={rearrangeLocked}`) and the "Rearrange" button
  (`disabled={locked}` inside `PickupSection`) are disabled in the UI. Server-side,
  `cancelReservation` and `updatePickupTime` both independently recompute
  `rearrangeLockError(reservation.pickupTime)` and `fail(...)` with the same message if a request
  slips through (e.g. a stale page bypassing the disabled button) — for non-ADMIN callers.
- **Notes / Edge Cases**: The lock is computed against "today's" pickup only — `minutesUntilPickup`
  returns `null` (no lock) once today's window has already fully passed (`diff < 0`), since the lock
  is about not stranding a driver en route today, not about future days. `1 minute` singular vs.
  plural is handled in the copy: `minute${minutesUntil === 1 ? "" : "s"}`.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-006: Admin can cancel a reservation even inside the lock window
- **Precondition**: Reservation is inside the lead-time lock window.
- **Role**: ADMIN (contrast case, cross-role verification relevant to parent-facing lock UX)
- **Steps**: 1. As ADMIN, cancel the reservation via the admin transport screen (or directly via the
  action) while inside the lock window.
- **Input Data**: `reservationId`.
- **Expected Outcome**: `cancelReservation`'s lock check is explicitly skipped `if (user.role !==
  Role.ADMIN)` — an admin cancelling because "the driver has gone down with an emergency" (per the
  code comment) is never blocked by the lock, unlike a parent or the student themself.
- **Notes / Edge Cases**: The parent-facing page has no way to trigger this itself; included here
  because it explains why a parent might see their reservation vanish/cancel outside their own
  control during the lock window, without the parent-side lock rule being "broken."
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-007: Rearranging updates pickup time/address, still subject to the route's window
- **Precondition**: Reservation not locked; route has a `pickupWindowStart`/`pickupWindowEnd`.
- **Role**: PARENT
- **Steps**: 1. Click "Rearrange". 2. Change the address and/or time to a value outside the route's
  pickup window. 3. Submit.
- **Input Data**: `reservationId`, new `pickupTime`, new `pickupAddress` (≥6 chars).
- **Expected Outcome**: `updatePickupTime` re-checks the lock, then re-checks the route's pickup
  window exactly as `createReservation` does — rejects with the same "{route}'s driver passes through
  your area between {start} and {end} — pick a time in that window." field error on `pickupTime` if
  outside the window. On success: message "Pickup details updated. Your driver sees the change
  immediately." Modal closes (`onSuccess`).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-008: Cancel reservation
- **Precondition**: Reservation exists, not locked.
- **Role**: PARENT
- **Steps**: 1. Click "Cancel". 2. Confirm ("Cancel transport for {child}?").
- **Input Data**: `reservationId`.
- **Expected Outcome**: `cancelReservation` re-verifies `assertCanAccessStudent`, re-checks the lock
  (non-admin), sets `status: "CANCELLED"`. Message: "Transport cancelled." The page then falls back
  to the "Reserve Transport" empty-slot view on next render.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-PICK-009: "Locate Me" reverse-geocoding fallback
- **Precondition**: Browser geolocation available/blocked; Nominatim reachable/unreachable.
- **Role**: PARENT
- **Steps**: 1. Click "Locate Me" with geolocation permission granted and Nominatim reachable. 2.
  Repeat with Nominatim failing/unreachable. 3. Repeat with geolocation blocked entirely.
- **Input Data**: None (device geolocation).
- **Expected Outcome**: Success case: address field is populated with `display_name` from Nominatim's
  reverse-geocode response, dispatched via a synthetic `input` event so the form's own state picks it
  up. Nominatim failure/non-OK response: falls back to raw `"{lat}, {lng}"` coordinates in the field
  rather than leaving it blank. No `navigator.geolocation`: a toast reads "Location isn't available on
  this device." Permission denied by the OS/browser: toast "Could not get your location. Check
  permissions and try again."
- **Notes / Edge Cases**: This calls the public Nominatim service directly from the browser — no API
  key, no backend proxy; consider whether this is acceptable for production traffic volume/ToS, and
  whether a network failure is distinguishable from a permission failure in the error copy (currently
  both geolocation failure paths share the same generic message).
- **Improvement / Not Yet Built**: None identified as a functional gap; flagged only as an
  operational/rate-limit consideration for the third-party Nominatim dependency.

#### TC-PARENT-PICK-010: Driver-on-approved-leave banner
- **Precondition**: The assigned driver has an APPROVED `MCApplication` (role DRIVER) whose date
  range covers today.
- **Role**: PARENT
- **Steps**: 1. View Pickup Settings for a child with an active reservation whose driver is on leave
  today.
- **Input Data**: None.
- **Expected Outcome**: `getTransportForStudent`'s `driverOnLeaveToday` flag is `true`
  (`mCApplication.findFirst` where `applicantId = driver.userId`, `applicantRole: "DRIVER"`,
  `status: "APPROVED"`, `dateFrom <= today <= dateTo`). An error-toned banner reads "{driver name} is
  on approved leave today — {route} will not run. The center will arrange cover if one is available."
- **Notes / Edge Cases**: This is purely informational for the parent — no automatic
  reassignment/cancellation of the reservation happens on the parent side when this flag is true (see
  the Driver Module section for what, if anything, actually happens to the reservation/route itself).
- **Improvement / Not Yet Built**: When a driver's MC is approved, `reviewMCApplication`'s automatic
  cover-creation logic (`createCoverForTutor`) is scoped to `applicantRole === Role.TUTOR` only — a
  driver's approved leave does **not** automatically reassign their route, cancel affected
  reservations, or notify the family beyond this static banner. The parent's own reservation stays
  `ACTIVE` on the same route with the same (on-leave) driver unless an admin manually intervenes
  (e.g. via `reassignReservationRoute`) — worth flagging as a candidate future-work item.

#### TC-PARENT-PICK-011: No children linked — empty state
- **Precondition**: PARENT with zero linked children.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/pickup`.
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No children linked to your account" / "Ask the center to link
  your child's account to yours."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 5.8 Homework detail (read-only, reached from Dashboard/Progress)

### Workflow overview
`app/(parent)/parent/homework/[homeworkId]/page.tsx` is a read-only mirror of the student's own
homework page: brief, tutor materials, this-child's-only comment thread, and their submission if
any. No submit/upload controls exist here — a parent cannot submit homework on the child's behalf.

### Test Cases

#### TC-PARENT-HW-001: Homework detail scoped to the selected child, read-only
- **Precondition**: Homework item belongs to a course offering the selected child is actively
  enrolled in.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/homework/<id>?child=<studentId>` (e.g. from a Dashboard or
  Progress link).
- **Input Data**: `homeworkId`, `child`.
- **Expected Outcome**: `getHomeworkDetailForParent` scopes the query to
  `courseOffering.enrolments.some({ studentId, status: "ACTIVE" })` and gates on `postAt` the same
  way the progress list does. Comments are filtered to `where: { studentId }` — only this child's
  own private comment thread with the tutor, never another student's. Submission/attachments/feedback
  render if present; "Not submitted"/"{child} hasn't submitted anything for this yet." otherwise. No
  upload form anywhere on the page.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-HW-002: Homework belonging to an unrelated child or unpublished — 404
- **Precondition**: `homeworkId` valid but belongs to a class the selected child is not enrolled in,
  or the child param resolves to a different child than intended, or the homework's `postAt` is still
  in the future.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/homework/<id>?child=<studentId>` for a mismatched combination.
- **Input Data**: N/A.
- **Expected Outcome**: `getHomeworkDetailForParent` returns `null` → `notFound()` → 404.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

## 5.9 Quiz detail (read-only, reached from Progress)

### Workflow overview
`app/(parent)/parent/quiz/[quizId]/page.tsx` mirrors the student's own quiz-review screen: questions
and the child's own answers, gated on whether the tutor has released results
(`showResultsToStudent`).

### Test Cases

#### TC-PARENT-QZ-001: Quiz results hidden until released
- **Precondition**: Child has submitted a quiz whose `showResultsToStudent` is `false`.
- **Role**: PARENT
- **Steps**: 1. Navigate to `/parent/quiz/<id>?child=<studentId>`.
- **Input Data**: None.
- **Expected Outcome**: Description reads "The tutor hasn't released results for this quiz yet." The
  `QuizAnswerReview` component is not rendered at all; instead a message: "Check back once results
  are released to see the questions and {child}'s answers."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-QZ-002: Quiz results released — score and answer review
- **Precondition**: `showResultsToStudent === true`; submission graded or not.
- **Role**: PARENT
- **Steps**: 1. Navigate to the quiz detail page.
- **Input Data**: None.
- **Expected Outcome**: If `gradedAt` set: "Scored {score}/{maxScore}." Else: "Submitted, awaiting
  confirmation." `QuizAnswerReview` renders the questions with the child's recorded answers. Tutor
  `feedback`, if present, renders in a green-toned box.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-PARENT-QZ-003: Unsubmitted quiz — 404
- **Precondition**: Quiz exists for the child's class but has no submission from that child.
- **Role**: PARENT
- **Steps**: 1. Navigate directly to `/parent/quiz/<id>?child=<studentId>` for an unsubmitted quiz.
- **Input Data**: None.
- **Expected Outcome**: `getQuizDetailForParent` returns `null` when `!submission` — page 404s. This
  matches the doc comment: "Only reachable once the child has actually submitted; an unsubmitted quiz
  has nothing to review yet."
- **Notes / Edge Cases**: This is why the Progress page's quiz rows only render the overlay `<Link>`
  when `submitted` is true — an unsubmitted quiz row is intentionally inert, not a dead link.
- **Improvement / Not Yet Built**: None identified.

---

# Section 6: Driver Module

## Workflow overview

The DRIVER role manages transport duty: their assigned route(s), the students on those routes,
live on/off-duty location sharing, weekly availability, route-change requests, and their own leave
(MC) applications. Nav items in order (`NAV_BY_ROLE.DRIVER` in `components/layout/nav.ts`):
Dashboard (`/driver`), Students (`/driver/students`), On Duty (`/driver/duty`), Availability
(`/driver/availability`), MC Application (`/driver/mc`) — all five are `primary` in the mobile tab
bar except MC Application, which falls under "More". Every driver-scoped page starts with
`requireRole(Role.DRIVER)` then `getDriver(user.id)` (`requireDriverProfile`, throwing if the
account has no `DriverProfile`).

Route ownership is enforced the same way student ownership is on the parent side:
`assertOwnsRoute(user, routeId)` in `lib/auth/guards.ts` lets ADMIN touch any route but restricts a
DRIVER to routes where `driver: { userId: user.id }` — used inside `markPickupDrop` to stop a driver
acting on a reservation that belongs to someone else's route.

## 6.1 Dashboard (`/driver`)

### Workflow overview
`app/(driver)/driver/page.tsx` shows a greeting, the notice board, a `StaffClockButton`
(geofenced daily clock-in/out shared with other staff roles), a "Go on duty"/"Manage duty" shortcut,
four stat cards (Routes, Students Today, Vehicle, Duty), and one card per assigned route listing its
booked students with pickup time and address.

### Test Cases

#### TC-DRIVER-DASH-001: Today's duty overview — stat cards and route cards
- **Precondition**: Driver has 1+ assigned `TransportRoute`s, each with active reservations.
- **Role**: DRIVER
- **Steps**: 1. Sign in as a driver with routes. 2. Navigate to `/driver`.
- **Input Data**: None.
- **Expected Outcome**: "Routes" = `routes.length`. "Students Today" = sum of active reservations
  across all assigned routes, with detail "{pickedUp} picked up" where `pickedUp` counts
  reservations that have a `PICKUP` log timestamped today (`logs.some(type === "PICKUP")`, logs
  pre-filtered to `timestamp >= startOfDay` by `getDriverRoutes`). "Vehicle" = `vehiclePlate ?? "—"`,
  detail "{vehicleSeats} seats". "Duty" = a Badge, `success`/"On duty" or `neutral`/"Off duty" per
  `driver.onDuty`. Each route card's header badge shows `{reservations}/{vehicleSeats}`, toned
  `warning` when `reservations.length >= vehicleSeats`, else `neutral`.
- **Notes / Edge Cases**: The route-card seat badge tone check uses `>=`, not `>` — a route exactly
  at capacity is already shown in warning (amber), not just when it exceeds capacity.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DASH-002: No routes assigned
- **Precondition**: Driver has zero assigned routes.
- **Role**: DRIVER
- **Steps**: 1. Navigate to `/driver`.
- **Input Data**: None.
- **Expected Outcome**: "Routes" stat = 0; "Students Today" = 0. Below the stat grid, `EmptyState`
  "No routes assigned" / "An admin assigns you to a route from transport oversight." — no route cards
  render.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DASH-003: Route with nobody booked
- **Precondition**: Driver has an assigned route with zero active reservations.
- **Role**: DRIVER
- **Steps**: 1. Navigate to `/driver`.
- **Input Data**: None.
- **Expected Outcome**: That route's card shows its own `EmptyState` "Nobody booked on this route" /
  "Reservations appear here as families book them." — nested inside the route card, distinct from the
  page-level "no routes" empty state.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DASH-004: Staff clock-in/out button state machine
- **Precondition**: `getTodayStaffAttendance(user.id)` returns `null` (not clocked in today), then
  `{ clockInAt, clockOutAt: null }`, then `{ clockInAt, clockOutAt }`.
- **Role**: DRIVER
- **Steps**: 1. View dashboard before clocking in. 2. Click "Clock In", grant location. 3. View again
  before clocking out. 4. Click "Clock Out".
- **Input Data**: Device geolocation coordinates, sent as `lat`/`lng` in `FormData` to
  `staffClockIn`/`staffClockOut`.
- **Expected Outcome**: No record today → "Clock In" button shown. After clock-in → "Clocked in
  {time}" text plus a "Clock Out" button. After clock-out → static "Clocked out {time}" text, no more
  buttons. Denied geolocation permission → toast "Location permission is blocked. Allow location for
  this site, then try again." No `navigator.geolocation` support → toast "This browser cannot share
  your location."
- **Notes / Edge Cases**: This is shared staff-attendance functionality (also used by tutor/admin),
  included here since it appears directly on the driver dashboard's header action area.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DASH-005: "Go on duty" / "Manage duty" shortcut reflects current state
- **Precondition**: N/A.
- **Role**: DRIVER
- **Steps**: 1. View the dashboard header action area while off duty. 2. Toggle on duty (via
  `/driver/duty`). 3. Return to the dashboard.
- **Input Data**: None.
- **Expected Outcome**: Off duty → button reads "Go on duty" (`variant="primary"`), links to
  `/driver/duty`. On duty → button reads "Manage duty" (`variant="secondary"`), same link.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 6.2 Students (`/driver/students`)

### Workflow overview
`app/(driver)/driver/students/page.tsx` lists the driver's assigned routes, each with its booked
students in pickup order, and one-tap Pickup/Drop/No-Show controls per student — this is the
driver-facing surface for the same `markPickupDrop` action referenced in the Transport module the
admin and parent also touch.

### Test Cases

#### TC-DRIVER-STU-001: Roster grouped by route, in pickup order
- **Precondition**: Driver has 1+ routes with reservations.
- **Role**: DRIVER
- **Steps**: 1. Navigate to `/driver/students`.
- **Input Data**: None.
- **Expected Outcome**: One `Card` per route (name, `areasServed`, a plain student-count `Badge`),
  reservations listed `orderBy: { pickupTime: "asc" }` (from `getDriverRoutes`). Each row shows
  student name, pickup time + address, and a tel: link if the student has a phone number on file.
- **Notes / Edge Cases**: The `tel:` link only renders `if (reservation.student.user.phone)` — no
  placeholder/disabled state for a missing phone.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-STU-002: Mark Pickup
- **Precondition**: Student's reservation has no `PICKUP`, `DROP`, or `NO_SHOW` log yet today.
- **Role**: DRIVER
- **Steps**: 1. Click "Mark Pickup" for a student.
- **Input Data**: `reservationId`, `type=PICKUP`.
- **Expected Outcome**: `markPickupDrop` re-verifies `assertOwnsRoute(user, reservation.routeId)`
  (driver must own the route the reservation is on). Checks today's existing logs
  (`timestamp >= startOfDay`): rejects if already logged `PICKUP` today ("Already marked as pickup
  today."), rejects if already `NO_SHOW` today ("Already marked as no-show for today."). On success,
  creates a `PickupDropLog` row (`type: PICKUP`, `markedById: user.id`). Message: "Pickup recorded."
  UI updates to a green "Picked up {time}" badge in place of the two buttons.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-STU-003: Mark Not Shown Up (No Show)
- **Precondition**: Student's reservation has no `PICKUP` or `NO_SHOW` log yet today.
- **Role**: DRIVER
- **Steps**: 1. Click "Not Shown Up". 2. Confirm ("Mark {student} as not shown up today?").
- **Input Data**: `reservationId`, `type=NO_SHOW`.
- **Expected Outcome**: Same ownership/route check as pickup. Additionally rejects if already picked
  up today ("Already picked up today.") — a no-show cannot be logged after a pickup already happened.
  On success: `PickupDropLog` row `type: NO_SHOW`. Message: "Marked as not shown up." UI replaces both
  Pickup and Not-Shown-Up buttons with a red "No show {time}" badge, and the Drop button/badge is
  suppressed entirely for that student (`!noShow && (...)` gates the drop section).
- **Notes / Edge Cases**: Once `NO_SHOW` is logged, there is no unmark/undo affordance visible on this
  screen — verify whether an admin-side correction path exists elsewhere, since the driver UI offers
  none.
- **Improvement / Not Yet Built**: No driver-facing "undo" for a mistaken No Show mark on this screen.

#### TC-DRIVER-STU-004: Mark Drop (only after pickup, not after no-show)
- **Precondition**: Student picked up today, not yet dropped, not marked no-show.
- **Role**: DRIVER
- **Steps**: 1. After marking Pickup, click "Mark Drop".
- **Input Data**: `reservationId`, `type=DROP`.
- **Expected Outcome**: Same ownership check. Rejects if already logged `DROP` today ("Already marked
  as drop today.") or if `NO_SHOW` already logged today. On success: `PickupDropLog` `type: DROP`.
  Message: "Drop-off recorded." UI shows a green "Dropped {time}" badge.
- **Notes / Edge Cases**: The Drop control section (`!noShow && (...)`) is independent of whether
  Pickup has actually been logged in the UI — nothing in the *rendered* markup itself disables "Mark
  Drop" before a pickup is logged (there's no `pickedUp &&` gate around the drop button/badge branch),
  though the server action has no explicit "must have picked up first" check either — a driver could
  in principle mark Drop before Pickup for the same day. Worth a dedicated negative test: attempt
  "Mark Drop" with no prior Pickup log and confirm actual server behavior (accepted or rejected) since
  neither the UI nor the action code appears to enforce pickup-before-drop ordering explicitly.
- **Improvement / Not Yet Built**: Pickup-before-drop ordering does not appear to be enforced by
  `markPickupDrop` — only the "one of each type per day" and no-show-exclusivity rules are checked.
  Flag for confirmation with the team; if unintended, this is a validation gap.

#### TC-DRIVER-STU-005: One pickup / one drop / one no-show per student per day (all types)
- **Precondition**: Various — student already has today's log of each type in turn.
- **Role**: DRIVER
- **Steps**: 1. Mark Pickup. 2. Attempt to mark Pickup again the same day (e.g. via direct action
  replay). 3. Mark Drop. 4. Attempt Drop again.
- **Input Data**: `reservationId`, repeated `type`.
- **Expected Outcome**: `if (todaysLogs.some(log => log.type === type)) return fail("Already marked
  as {type.toLowerCase()} today.")` — generic duplicate-type guard applies uniformly to PICKUP, DROP,
  and NO_SHOW.
- **Notes / Edge Cases**: The day boundary is local server "midnight" (`new Date();
  setHours(0,0,0,0)`) — NOT the center's `Asia/Kuala_Lumpur`-aware `startOfToday()` helper used
  elsewhere in the codebase. Worth a dedicated test around midnight server-time to confirm whether
  this creates an early/late boundary mismatch versus the rest of the app's timezone-aware "today"
  logic (e.g. `lib/queries/common.ts`'s `startOfToday`).
- **Improvement / Not Yet Built**: `markPickupDrop`'s "today" boundary
  (`new Date(); setHours(0,0,0,0)`) uses the server/local day boundary rather than the app's
  established `startOfToday()` center-timezone helper used everywhere else (attendance, MC staleness,
  etc.) — a potential inconsistency worth flagging to the team, since a pickup logged just after UTC
  midnight but before Kuala Lumpur midnight (or vice versa) could land on a different "day" than the
  rest of the system would consider it.

#### TC-DRIVER-STU-006: Route ownership enforced — driver cannot act on another driver's route
- **Precondition**: Reservation belongs to a route driven by a different DRIVER.
- **Role**: DRIVER
- **Steps**: 1. Craft a `markPickupDrop` call with a `reservationId` belonging to a route this driver
  does not own.
- **Input Data**: Foreign `reservationId`.
- **Expected Outcome**: `assertOwnsRoute(user, reservation.routeId)` finds no route matching
  `{ id: routeId, driver: { userId: user.id } }` → throws `AuthorizationError`.
- **Notes / Edge Cases**: This is the driver-side IDOR/ownership check parallel to the parent's
  `assertCanAccessStudent` — must be exercised at the action layer, independent of the Students page
  only ever rendering the driver's own routes.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-STU-007: No routes assigned
- **Precondition**: Driver has zero assigned routes.
- **Role**: DRIVER
- **Steps**: 1. Navigate to `/driver/students`.
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No routes assigned" / "An admin assigns you to a route from
  transport oversight."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 6.3 On Duty (`/driver/duty`)

### Workflow overview
`app/(driver)/driver/duty/page.tsx` + `DutyToggle.tsx` is foreground-only live location sharing
(explicitly NOT background tracking — the code comments are emphatic about this limitation).
Toggling on duty starts a 30-second geolocation ping loop (`pingDriverLocation`) that runs only while
the browser tab is visible; toggling off duty deletes all of that driver's shared pings immediately.

### Test Cases

#### TC-DRIVER-DUTY-001: Going on duty starts location sharing
- **Precondition**: Driver currently off duty; browser geolocation permission not yet granted or
  previously granted.
- **Role**: DRIVER
- **Steps**: 1. Navigate to `/driver/duty`. 2. Click "Go on duty".
- **Input Data**: None (device geolocation).
- **Expected Outcome**: `setDutyStatus(true)` sets `driverProfile.onDuty = true`. Toast: "On duty.
  Your location updates while this tab stays open and in front." The `useEffect` fires `sendPing()`
  immediately (since `onDuty && visible && geoSupported`) and every 30s thereafter
  (`PING_INTERVAL_MS`). `pingDriverLocation` server action re-verifies `requireDriverProfile`, checks
  `driver.onDuty` server-side too (fails "You are off duty — location is not shared." if somehow
  stale/out of sync), then creates a `DriverLocationPing` row and prunes pings older than 24h for this
  driver on every write.
- **Notes / Edge Cases**: The "Duty Status" badge on this page and the "Duty" stat card on the
  dashboard should both flip to "On duty" (success/green) after toggling.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DUTY-002: Going off duty stops sharing and clears location
- **Precondition**: Driver currently on duty with recent pings recorded.
- **Role**: DRIVER
- **Steps**: 1. Click "Go off duty".
- **Input Data**: None.
- **Expected Outcome**: `setDutyStatus(false)` sets `onDuty = false` AND deletes every
  `DriverLocationPing` for that driver (`deleteMany({ where: { driverId } })`) — not just stops future
  pings, but wipes the existing trail immediately. Toast: "Off duty. Your location is no longer
  shared." The `useEffect`'s cleanup tears down the interval timer. `lastSent` local state resets to
  `null`.
- **Notes / Edge Cases**: A family viewing `/parent/pickup` (or `/student/transport`) for a student on
  this driver's route should immediately lose the driver-location pin (no ping to show) once this
  fires.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DUTY-003: Ping pauses when the tab is backgrounded, resumes when foregrounded
- **Precondition**: Driver is on duty.
- **Role**: DRIVER
- **Steps**: 1. While on duty, switch to another browser tab or app (backgrounding this one). 2.
  Return to the tab.
- **Input Data**: None.
- **Expected Outcome**: `visible` (via `useSyncExternalStore` on `visibilitychange`) becomes `false`;
  `paused = onDuty && !visible` becomes `true`; status text switches to "Paused — this tab is in the
  background. Bring it back to the front to resume." The ping `useEffect`'s dependency array includes
  `visible`, so the interval is torn down while backgrounded and a fresh `sendPing()` + interval start
  when it becomes visible again.
- **Notes / Edge Cases**: This is by design, not a bug — the page explicitly documents "browsers
  suspend background work, so continuous tracking is not possible here."
- **Improvement / Not Yet Built**: True background location tracking is out of scope by design (per
  the component's own doc comment) — not a gap to report as a defect, but worth restating to
  stakeholders who might expect always-on tracking.

#### TC-DRIVER-DUTY-004: Geolocation permission denied
- **Precondition**: Driver goes on duty; browser/OS denies the geolocation permission prompt.
- **Role**: DRIVER
- **Steps**: 1. Go on duty. 2. Deny the location permission prompt.
- **Input Data**: None.
- **Expected Outcome**: `ErrorState` "Location not shared" / "Location permission is blocked. Allow
  location for this site in your browser settings, then toggle duty again." (`error.code ===
  PERMISSION_DENIED` branch). Other geolocation errors (timeout, position unavailable) instead show
  "Could not read your location just now. It will retry in 30 seconds."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DUTY-005: Browser without geolocation support
- **Precondition**: `"geolocation" in navigator` is false.
- **Role**: DRIVER
- **Steps**: 1. View `/driver/duty` on such a browser/device.
- **Input Data**: None.
- **Expected Outcome**: `ErrorState` reads "This browser cannot share a location. Families will see
  your last known position instead." The ping `useEffect` never starts (`geoSupported` gates it).
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-DUTY-006: Last-sent timestamp and relative-time display
- **Precondition**: Driver on duty with at least one successful ping recorded.
- **Role**: DRIVER
- **Steps**: 1. Observe the status line after a successful ping.
- **Input Data**: None.
- **Expected Outcome**: "Last sent {relativeTime}. Updating every 30 seconds." — `relativeTime` shows
  "just now" (<1 min), "{N}m ago" (<60 min), "{N}h ago" (<24h), "{N}d ago" otherwise.
- **Notes / Edge Cases**: Before the very first ping succeeds after toggling on: "Waiting for the
  first location fix…"
- **Improvement / Not Yet Built**: None identified.

---

## 6.4 Availability (`/driver/availability`)

### Workflow overview
`app/(driver)/driver/availability/page.tsx` combines two independent features: (1) weekly recurring
availability windows (`DriverAvailability` rows, add/remove, overlap-checked per day) and (2) a
route-change request flow (`RouteChangeRequest`, one pending request at a time, admin-decided) — the
driver-initiated side of route (re)assignment that the admin also acts on.

### Test Cases

#### TC-DRIVER-AVAIL-001: Adding an availability slot
- **Precondition**: Driver has no overlapping slot on the target day.
- **Role**: DRIVER
- **Steps**: 1. On `/driver/availability`, use "Add a Slot": pick Day, From, To. 2. Submit.
- **Input Data**: `dayOfWeek` (0–6), `startTime`, `endTime` (`HH:MM`, `endTime > startTime` per
  `availabilitySchema`'s refine).
- **Expected Outcome**: `setDriverAvailability` re-derives the driver profile, checks for an overlap
  against existing slots on the same `dayOfWeek` (`startTime < newEnd AND endTime > newStart`) —
  rejects "That overlaps a slot you already set for the same day." otherwise creates the row. Message:
  "Availability added." New slot appears grouped under its day in "Your Week", sorted by
  `dayOfWeek` then `startTime`.
- **Notes / Edge Cases**: Default form values are Monday (`dayOfWeek=1`), 14:00–20:00.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-002: End time must be after start time
- **Precondition**: N/A.
- **Role**: DRIVER
- **Steps**: 1. Submit a slot with `endTime <= startTime`.
- **Input Data**: e.g. `startTime=18:00`, `endTime=14:00`.
- **Expected Outcome**: `availabilitySchema`'s refine fails: "The slot must end after it starts." on
  the `endTime` field.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-003: Overlapping slot on the same day rejected
- **Precondition**: Driver already has a slot 14:00–20:00 on Monday.
- **Role**: DRIVER
- **Steps**: 1. Attempt to add 18:00–22:00 on Monday (overlaps the existing slot).
- **Input Data**: `dayOfWeek=1`, `startTime=18:00`, `endTime=22:00`.
- **Expected Outcome**: `fail("That overlaps a slot you already set for the same day.")` — no new
  row created.
- **Notes / Edge Cases**: A back-to-back, non-overlapping slot (e.g. 20:00–22:00 immediately after an
  existing 14:00–20:00) is allowed — the overlap check is strict (`<`/`>`), matching the enrolment
  clash logic's boundary behavior.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-004: Removing a slot
- **Precondition**: Driver has at least one existing slot.
- **Role**: DRIVER
- **Steps**: 1. Click "Remove" on a slot. 2. Confirm ("Remove {time range}? The center will stop
  assigning you routes in that window.").
- **Input Data**: `id`.
- **Expected Outcome**: `removeDriverAvailability` verifies the slot belongs to this driver
  (`slot.driverId !== driver.id` → `AuthorizationError`), then deletes it. Message: "Slot removed."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-005: No availability set — empty state
- **Precondition**: Driver has zero availability slots.
- **Role**: DRIVER
- **Steps**: 1. View "Your Week".
- **Input Data**: None.
- **Expected Outcome**: `EmptyState` "No availability set" / "Add at least one slot so the center
  knows when you can drive."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-006: Requesting a route change
- **Precondition**: Driver has no currently PENDING `RouteChangeRequest`.
- **Role**: DRIVER
- **Steps**: 1. In "Your Route", optionally pick a preferred route from the dropdown (or leave it as
  "Take me off my current route" to request unassignment). 2. Enter a reason (≥10 chars). 3. Submit.
- **Input Data**: `requestedRouteId` (optional), `reason` (≥10 chars — `if (reason.length < 10) fail
  ("Say why, in a sentence.", { reason: "A little more detail helps the admin decide." })`).
- **Expected Outcome**: `requestRouteChange` rejects if a PENDING request already exists ("You
  already have a request waiting. Withdraw it before raising another."). If `requestedRouteId` is
  set, verifies it's a real active route (`isActive: true`) — fails "That route is not available."
  otherwise. On success, creates a `RouteChangeRequest` capturing `currentRouteId` (the driver's
  current route, if any) as a snapshot. Message: "Request sent. The center will come back to you." UI
  switches to the "Waiting on the center" pending-state panel.
- **Notes / Edge Cases**: A route currently driven by someone else is still selectable in the
  dropdown, labeled "(currently driven)" rather than hidden — the admin can still move that driver
  off it when approving.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-007: Withdrawing a pending route-change request
- **Precondition**: Driver has a PENDING request.
- **Role**: DRIVER
- **Steps**: 1. Click "Withdraw" on the pending-request panel.
- **Input Data**: `id`.
- **Expected Outcome**: `withdrawRouteChange` scopes the delete to
  `{ id, status: "PENDING", driver: { userId: user.id } }` — an already-decided or foreign request
  yields `count === 0` → `fail("That request has already been decided.")`; otherwise deletes it.
  Message: "Request withdrawn." UI reverts to the request form.
- **Notes / Edge Cases**: The `driver: { userId: user.id }` scoping in the `deleteMany` where-clause
  is itself the ownership check here (rather than a separate `assert*` call) — verify a driver cannot
  withdraw another driver's pending request by id.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-AVAIL-008: Admin approves a route-change request
- **Precondition**: Driver has a PENDING request naming a specific `requestedRouteId`.
- **Role**: ADMIN performs the review; DRIVER observes the effect.
- **Steps**: 1. As ADMIN, approve the request (optionally with a `reviewNote`). 2. As DRIVER, view
  Availability.
- **Input Data**: `id`, `decision=APPROVED`, optional `reviewNote`.
- **Expected Outcome**: `reviewRouteChange` runs a transaction: marks the request APPROVED with
  reviewer/timestamp/note, clears `driverId: null` on the driver's *current* route (if any — off the
  old route first, so a swap never leaves the driver on two routes at once), then sets `driverId` on
  the requested route (if any — blank request means "take me off," so this step is skipped). Message:
  "{driver} moved to the new route." / "{driver} taken off their route." (if no target). The driver's
  "Your Route" summary line and route-change history both reflect the new state; the request moves
  from "Waiting on the center" into "Earlier Requests" with a green "Approved" badge.
- **Notes / Edge Cases**: If the requested route was, at review time, actually driven by someone
  else, that other driver silently loses the route as part of this same approval (the DB write is
  unconditional `driverId: request.driverId` on the target route) — this could surprise a *different*
  driver who never requested anything; worth confirming this cross-driver side-effect is intended.
- **Improvement / Not Yet Built**: None identified as a functional bug (this is documented behavior
  in the code's own comment: "A route holds one driver, so taking it from whoever has it now is part
  of the same decision"), but the ripple effect onto an uninvolved third driver is worth surfacing to
  the team.

#### TC-DRIVER-AVAIL-009: Admin rejects a route-change request
- **Precondition**: Driver has a PENDING request.
- **Role**: ADMIN performs the review; DRIVER observes.
- **Steps**: 1. As ADMIN, reject the request, with or without a `reviewNote`. 2. As DRIVER, view
  Availability.
- **Input Data**: `id`, `decision=REJECTED`, optional `reviewNote`.
- **Expected Outcome**: Request marked REJECTED, no route reassignment happens. Message: "{driver}
  stays on their current route." Driver sees it move into "Earlier Requests" with a red "Rejected"
  badge, plus the `reviewNote` (if any) shown alongside the date in the history row.
- **Notes / Edge Cases**: Unlike the parent-facing MC panel (where a rejection reason's visibility was
  flagged as unclear), the driver's `RouteChange` history row explicitly renders `reviewNote` inline
  (`{request.reviewNote ? \` · ${request.reviewNote}\` : ""}`) — confirm this displays correctly.
- **Improvement / Not Yet Built**: None identified.

---

## 6.5 MC Application (driver's own leave)

### Workflow overview
`app/(driver)/driver/mc/page.tsx` and `.../mc/new/page.tsx` reuse the same generic `MCPanel` /
`MCApplicationForm` as every other role, but for a DRIVER the form shows the staff-only "Leave Type"
step (drawing against `getLeaveBalances`) and never the "on behalf of a child" step (drivers have no
linked students). Leave balances and deduction rules are identical to the tutor/admin staff-leave
path in `lib/actions/mc.ts`.

### Test Cases

#### TC-DRIVER-MC-001: Submitting a leave application against a leave type
- **Precondition**: Driver has at least one active `LeaveType` available.
- **Role**: DRIVER
- **Steps**: 1. Go to `/driver/mc`, click "New Application". 2. "Who and What Kind": select a Leave
  Type from `leaveTypeOptions`. 3. "Dates": pick range, optional half-day. 4. "Reason": enter reason,
  optional attachment. 5. Submit.
- **Input Data**: `leaveTypeId` (required for staff — `if (!requested) fail("Choose which leave this
  comes out of.", { leaveTypeId: "Pick a leave type." })`, then re-validated server-side against
  `leaveType.findFirst({ id, isActive: true })`, failing "That leave type is not available." if
  tampered/inactive), `dateFrom`, `dateTo`, `reason` (≥10 chars), `dayPart`.
- **Expected Outcome**: `onBehalfOfStudentId` is never sent for a driver (no `childOptions` prop is
  passed to the form). `isStaff` is true for DRIVER, so `leaveTypeId` is required and validated.
  Redirects to `/driver/mc` on success, where the new PENDING application appears.
- **Notes / Edge Cases**: The page's own copy sets driver-specific expectations: "File this as early
  as you can — your routes need another driver before it can be approved." — though, per
  TC-PARENT-PICK-010 above, no automatic route reassignment actually happens on approval; this
  framing is purely advisory to the driver, not backed by an automatic cover-assignment mechanism the
  way a tutor's leave is.
- **Improvement / Not Yet Built**: None identified beyond the cross-referenced gap already noted
  under TC-PARENT-PICK-010 / the Appendix.

#### TC-DRIVER-MC-002: Leave balance display and click-to-filter
- **Precondition**: Driver has `LeaveBalance` rows set for the current year across multiple leave
  types, some paid/tracked, some unpaid.
- **Role**: DRIVER
- **Steps**: 1. View `/driver/mc`. 2. Click a tracked balance tile.
- **Input Data**: None.
- **Expected Outcome**: "Your Leave This Year" card shows one tile per balance: tracked types show
  "{remaining} of {entitled} days left" toned via `remainingTone` (ratio < 0.5 → red, exactly 0.5 →
  amber, > 0.5 → green — an `entitled <= 0` type is untoned/`text-primary`), plus "{used} taken so
  far — click to filter below" once `used > 0`. Untracked (unpaid) types show "Unpaid — no allowance"
  and are not clickable (`disabled={!balance.tracked}`). Clicking a tracked tile sets the leave-type
  filter on Application History and smooth-scrolls to it.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-MC-003: Insufficient leave balance blocks approval (server-side, admin-triggered)
- **Precondition**: Driver's PENDING leave request would consume more days than
  `entitled - used` for a paid leave type with a nonzero `defaultDays`.
- **Role**: ADMIN attempts approval; DRIVER observes the rejection is NOT auto-applied (stays
  PENDING).
- **Steps**: 1. As ADMIN, attempt to approve a driver's request exceeding their remaining balance.
- **Input Data**: N/A.
- **Expected Outcome**: `hasEnoughLeave` returns `{ ok: false, reason: "Only {remaining} day(s) of
  {label} left, and this needs {days}." }` — `reviewMCApplication` returns this as a `fail`, and the
  application stays PENDING (not silently downgraded or auto-rejected). Unpaid types
  (`!type.isPaid || defaultDays === 0`) always pass this check regardless of balance ("Unpaid leave
  has no ceiling by design").
- **Notes / Edge Cases**: This check runs strictly before any DB writes for the approval, so a failed
  attempt leaves the request fully intact and re-reviewable.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-MC-004: Approved leave deducts from the balance; reopening an application refunds it
- **Precondition**: Driver's request approved, deducting `days` (from `workingDaysBetween`, half-day
  aware) from their balance.
- **Role**: ADMIN performs approve/reopen; DRIVER observes their balance figure change.
- **Steps**: 1. As ADMIN, approve the request. 2. As DRIVER, view "Your Leave This Year" — confirm
  `used` increased. 3. As ADMIN, reopen the application (mistaken decision).
- **Input Data**: N/A.
- **Expected Outcome**: On approve: `leaveBalance.used` incremented by the computed `days` (only if a
  `LeaveType`/balance is attached — a driver's MC always has one, since `isStaff` requires it at
  submission). On reopen (`reopenMCApplication`): the same number of days
  (`application.daysDeducted`) is decremented back off the balance, status returns to PENDING,
  reviewer fields cleared, `autoRejected` reset to false.
- **Notes / Edge Cases**: Reopening a driver's MC does NOT touch any `mCCover`/replacement records
  (those only exist for tutor MCs, deleted unconditionally by `mCCover.deleteMany` which is a no-op
  for a driver application since none were ever created for one) — no attendance rows are touched
  either, since `excuseOverlappingSessions` requires a resolvable `studentId`, which a driver's own
  MC never has.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-MC-005: A driver's own MC has no attendance/cover side-effects
- **Precondition**: Driver's leave approved.
- **Role**: DRIVER / ADMIN (cross-check)
- **Steps**: 1. Approve a driver's MC application. 2. Check for any created `Attendance` rows or
  `MCCover` rows tied to it.
- **Input Data**: N/A.
- **Expected Outcome**: `excuseOverlappingSessions` resolves `studentId` as `null` for a driver
  applicant (`onBehalfOfStudentId` is never set, and the fallback branch only looks up a
  `StudentProfile` `if (application.applicantRole === Role.STUDENT)`) — so the function returns early
  and writes nothing. `createCoverForTutor` similarly no-ops immediately
  (`applicantRole !== Role.TUTOR` guard). No `Attendance` or `MCCover` rows are ever created for a
  driver's leave.
- **Notes / Edge Cases**: This is the structural reason behind the gap already flagged at
  TC-PARENT-PICK-010 — a driver's approved leave has *zero* automatic downstream effects anywhere in
  the system beyond the leave-balance deduction and the static "driver on leave today" banner a
  family sees on the Pickup Settings page. Route reassignment, reservation cancellation, and cover-
  driver assignment are all manual admin follow-up steps with no dedicated tooling tying them back to
  the MC application itself (contrast with the tutor path's `MCCover` mechanism).
- **Improvement / Not Yet Built**: Confirmed system-wide gap: no automatic (or even a guided/semi-
  automatic, the way tutor cover works) driver-replacement workflow exists off the back of an
  approved driver MC. The `TransportRoute`/`TransportReservation` records are left entirely as-is;
  an admin must separately notice the leave and manually use `reassignReservationRoute` (or leave the
  route un-driven) with no linkage back to the originating MC application.

#### TC-DRIVER-MC-006: Withdraw a pending application
- **Precondition**: Driver has a PENDING application.
- **Role**: DRIVER
- **Steps**: 1. Click "Withdraw".
- **Input Data**: `id`.
- **Expected Outcome**: Same as the parent flow — `withdrawMCApplication` checks
  `applicantId === user.id` and `status === "PENDING"`, then hard-deletes the row. Message: "MC
  application withdrawn."
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-MC-007: Search/Year/Month/Leave-type filters on Application History
- **Precondition**: Multiple applications across years/months/leave types.
- **Role**: DRIVER
- **Steps**: 1. Use each filter control on `/driver/mc`.
- **Input Data**: Same as parent/staff filter behavior (see TC-PARENT-MC-004) — Search matches
  reason/category/leaveType text; Year/Month filter `dateFrom`; leave-type filter matches
  `leaveTypeId` exactly.
- **Expected Outcome**: Filtered list narrows accordingly; `EmptyState` "No applications match those
  filters" / "Clear a filter to see more of your history." when nothing matches; distinct from "No MC
  applications yet" when the driver has never filed one at all.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

---

## 6.6 Driver actions on Transport reservations (cross-reference)

### Workflow overview
This is the driver-specific side of the shared Transport feature (`lib/actions/transport.ts`) that
admins configure and families/students consume. Beyond `markPickupDrop` (already covered in 6.2), a
driver also indirectly triggers `pingDriverLocation`/`setDutyStatus` (6.3) which feed the
`DriverLocationMap` families see on `/parent/pickup` and `/student/transport`, and the driver-
initiated `requestRouteChange`/`withdrawRouteChange` (6.4) which an admin decides via
`reviewRouteChange`.

### Test Cases

#### TC-DRIVER-TRN-001: Driver location ping only flows through while genuinely on duty (server enforced)
- **Precondition**: Driver toggled off duty client-side but attempts to call `pingDriverLocation`
  anyway (e.g. stale tab, replayed request).
- **Role**: DRIVER
- **Steps**: 1. (API-level) Call `pingDriverLocation(lat, lng)` while `driver.onDuty === false` in
  the DB.
- **Input Data**: Valid `lat`/`lng`.
- **Expected Outcome**: `if (!driver.onDuty) return { ok: false, error: "You are off duty — location
  is not shared." }` — the server independently re-checks duty state rather than trusting the
  client's last-known toggle state.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-TRN-002: Invalid coordinates rejected
- **Precondition**: N/A.
- **Role**: DRIVER
- **Steps**: 1. Call `pingDriverLocation` with out-of-range coordinates.
- **Input Data**: e.g. `lat=200`, `lng=-400`.
- **Expected Outcome**: `locationPingSchema` (`lat` -90..90, `lng` -180..180) fails → `{ ok: false,
  error: "Invalid coordinates." }`.
- **Notes / Edge Cases**: None.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-TRN-003: 24-hour ping retention
- **Precondition**: Driver has pings older than 24h alongside recent ones.
- **Role**: DRIVER
- **Steps**: 1. Send a fresh ping while on duty.
- **Input Data**: None.
- **Expected Outcome**: Every write to `pingDriverLocation` also runs
  `driverLocationPing.deleteMany({ where: { driverId, timestamp: { lt: now - 24h } } })` — stale pings
  older than 24 hours for this driver are pruned on every successful ping, not on a schedule.
- **Notes / Edge Cases**: A driver who never goes back on duty after going off keeps no pings at all
  (off-duty already deletes everything via `setDutyStatus(false)`) — this 24h pruning mostly matters
  for a driver who stays on duty continuously across a day boundary.
- **Improvement / Not Yet Built**: None identified.

#### TC-DRIVER-TRN-004: `NO_SHOW` marking is visible to admin/parent, and Transport reservation itself is untouched
- **Precondition**: Driver marks a student `NO_SHOW`.
- **Role**: DRIVER performs the mark; ADMIN/PARENT cross-check visibility.
- **Steps**: 1. As DRIVER, mark a student No Show. 2. As ADMIN, view Transport oversight for that
  reservation/route. 3. As PARENT, view Pickup Settings for that child.
- **Input Data**: N/A.
- **Expected Outcome**: The `PickupDropLog` row (`type: NO_SHOW`) is queryable by admin tooling
  (transport oversight); the parent's own Pickup Settings page does not appear to surface today's
  pickup/drop/no-show log status anywhere in the reviewed code (it shows the *reservation*'s static
  route/time/address plus the live driver-location map — not today's log entries the way
  `/driver/students` does) — verify whether a parent is meant to see "no-show" feedback anywhere on
  their own screen, or whether that information is driver/admin-internal only.
- **Notes / Edge Cases**: The `TransportReservation.status` itself (`ACTIVE`/`CANCELLED`) is
  unaffected by a `NO_SHOW` log — a no-show today does not cancel or otherwise change the standing
  reservation for tomorrow.
- **Improvement / Not Yet Built**: A parent's Pickup Settings page does not surface today's pickup/
  drop/no-show status for their own child — worth confirming whether this is intended (family finds
  out a different way, e.g. a phone call) or a gap in the parent-facing UI, since the driver's
  equivalent (`/driver/students`) makes exactly this information central to its own screen.

---

# Appendix: Known Gaps & Future Work (Parent + Driver Modules)

A repository-wide search for `TODO`, `FIXME`, `"not yet"`, and `"future"` (case-insensitive) across
every parent- and driver-scoped page, action, and query file (`app/(parent)/**`, `app/(driver)/**`,
`lib/actions/enrolment.ts`, `lib/actions/mc.ts`, `lib/actions/messages.ts`, `lib/actions/transport.ts`,
`lib/queries/parent.ts`, `lib/queries/driver.ts`, and the shared `ChildSwitcher`/`MCPanel`/
`MCApplicationForm`/`TransportForms` components) turned up **no explicit `TODO`/`FIXME` comments**.
The one literal "not yet available" string found is intentional, user-facing copy (Payments page: "
Online payment is not available yet."), not a marker of unfinished code.

That said, close reading of the actual implementation surfaced the following genuine gaps and
deliberate v1 limitations, gathered here in one place (each is also called out inline at its most
relevant test case above):

1. **Driver leave has no automatic route/reservation follow-up.** Unlike a tutor's approved MC
   (which auto-generates `MCCover` slots per affected class session for an admin to staff), a
   driver's approved MC only (a) deducts their leave balance and (b) surfaces a static "driver on
   leave today" banner to families on `/parent/pickup` / `/student/transport`. No reservation is
   cancelled, no route is reassigned, and no cover-driver workflow exists — an admin must notice and
   manually intervene (e.g. via `reassignReservationRoute`), with no system linkage back to the MC
   application that triggered the need. See TC-PARENT-PICK-010 and TC-DRIVER-MC-005.

2. **Rejection reason (`reviewNote`) visibility on the parent's own MC screen is unclear.** The
   generic `MCPanel` row markup used by `/parent/mc` does not appear to render `reviewNote` inline
   the way the driver's `RouteChange` history rows do — worth confirming whether a rejected MC's
   admin-provided reason actually reaches the parent anywhere in the UI. See TC-PARENT-MC-007.

3. **No scheduled job runs `autoRejectStaleRequests()`.** It only executes opportunistically when an
   admin opens `/admin/mc`, per the function's own doc comment ("there is no scheduler in v1") — a
   stale pending MC an admin never visits stays PENDING indefinitely rather than auto-rejecting on
   its own schedule. See TC-PARENT-MC-008.

4. **`markPickupDrop`'s "today" boundary is not the app's usual timezone-aware boundary.** It uses
   `new Date(); setHours(0,0,0,0)` (server/local midnight) rather than the established
   `startOfToday()` helper (`Asia/Kuala_Lumpur`-aware) used consistently elsewhere for attendance and
   MC-staleness logic — a potential day-boundary inconsistency worth flagging. See
   TC-DRIVER-STU-005.

5. **No enforced pickup-before-drop ordering.** `markPickupDrop` checks "one of each log type per
   day" and no-show exclusivity, but nothing appears to require a `PICKUP` log to exist before a
   `DROP` can be logged for the same reservation/day. See TC-DRIVER-STU-004.

6. **No driver-facing undo for a mistaken "Not Shown Up" mark.** Once logged, `/driver/students`
   offers no way to reverse it from the driver's own screen. See TC-DRIVER-STU-003.

7. **No online/gateway payment collection in v1**, confirmed deliberate per the code's own comment
   ("Section 8: no gateway in v1 — no card details are ever collected") — the Payments page is
   read-only status plus "pay at the counter / bank transfer" instructions. Not a defect, but listed
   here for completeness since it is the single largest capability gap in the Payments feature. See
   TC-PARENT-PAY-006.

8. **Fees are never prorated when a class is dropped or an MC is approved.** Both flows say so
   explicitly in their own success-toast copy — a deliberate v1 decision, not an oversight, but
   worth restating as a known limitation for anyone testing against an expectation of automatic
   billing adjustments. See TC-PARENT-ENR-002 and TC-PARENT-MC-006.

9. **A parent's Pickup Settings page does not surface today's pickup/drop/no-show log status** for
   their own child, unlike the driver's own `/driver/students` screen which foregrounds exactly that
   information. Whether families are meant to learn of a no-show through another channel (phone call,
   admin) rather than the app itself was not evident from the code reviewed. See TC-DRIVER-TRN-004.

10. **Approving a driver's route-change request can silently take the route away from an unrelated
    third driver** who currently holds it and never requested anything, as an unconditional side
    effect of the transaction — documented as intentional in the code's own comment, but worth
    confirming the UX/notification story for that displaced driver is adequate. See
    TC-DRIVER-AVAIL-008.


---

# Appendices

The "Known Gaps & Future Work" appendix for each module appears at the end of that module's own section above (Sections 1-2, 3, 4, and 5-6 respectively). This index just makes them easy to jump to:

- [Known Gaps & Future Work (Admin + Auth)](#appendix-known-gaps--future-work-admin--auth)
- [Known Gaps & Future Work (Tutor Module)](#appendix-known-gaps--future-work-tutor-module)
- [Known Gaps & Future Work (Student Module)](#appendix-known-gaps--future-work-student-module)
- [Known Gaps & Future Work (Parent + Driver Modules)](#appendix-known-gaps--future-work-parent--driver-modules)
