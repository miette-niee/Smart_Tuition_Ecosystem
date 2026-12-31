import { branchArg, requireBranch } from "./lib/branchDatabase";
import { AttachmentOwner, CommentOwner, PinOwner, type PrismaClient, ReactionOwner } from "@prisma/client";
import { deleteObject } from "../src/lib/storage";
import { setScriptBranchContext } from "../src/lib/tenancy/context";

let prisma: PrismaClient;

const args = process.argv.slice(2);
const execute = args.includes("--execute");
const onlyArg = args.find((a) => a.startsWith("--only="));
const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",")) : null;

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function purgeAttachment(key: string): Promise<void> {
  if (key.startsWith("link/")) return;
  if (!execute) return;
  await deleteObject(key);
}

const results: { category: string; rows: number; files: number }[] = [];

async function purgeChat(cutoff: Date) {
  if (only && !only.has("chat")) return;
  const stale = await prisma.conversation.findMany({
    where: { OR: [{ lastMessageAt: { lt: cutoff } }, { lastMessageAt: null, createdAt: { lt: cutoff } }] },
    select: { id: true },
  });
  const ids = stale.map((c) => c.id);
  let files = 0;
  if (ids.length > 0) {
    const attachments = await prisma.attachment.findMany({
      where: { ownerType: AttachmentOwner.MESSAGE, ownerId: { in: (await prisma.message.findMany({ where: { conversationId: { in: ids } }, select: { id: true } })).map((m) => m.id) } },
      select: { id: true, storageKey: true },
    });
    for (const a of attachments) await purgeAttachment(a.storageKey);
    files = attachments.length;
    if (execute) {
      const messageIds = (await prisma.message.findMany({ where: { conversationId: { in: ids } }, select: { id: true } })).map((m) => m.id);
      await prisma.attachment.deleteMany({ where: { id: { in: attachments.map((a) => a.id) } } });
      await prisma.pin.deleteMany({ where: { ownerType: PinOwner.MESSAGE, ownerId: { in: messageIds } } });
      await prisma.reaction.deleteMany({ where: { ownerType: ReactionOwner.MESSAGE, ownerId: { in: messageIds } } });
      await prisma.message.deleteMany({ where: { conversationId: { in: ids } } });
      await prisma.conversationParticipant.deleteMany({ where: { conversationId: { in: ids } } });
      await prisma.conversation.deleteMany({ where: { id: { in: ids } } });
    }
  }
  results.push({ category: "chat (conversation+message, 2y)", rows: ids.length, files });
}

async function purgeClassStream(cutoff: Date) {
  if (only && !only.has("classStream")) return;
  const stale = await prisma.classPost.findMany({ where: { createdAt: { lt: cutoff } }, select: { id: true } });
  const ids = stale.map((p) => p.id);
  let files = 0;
  if (ids.length > 0) {
    const attachments = await prisma.attachment.findMany({
      where: { ownerType: AttachmentOwner.CLASS_POST, ownerId: { in: ids } },
      select: { id: true, storageKey: true },
    });
    for (const a of attachments) await purgeAttachment(a.storageKey);
    files = attachments.length;
    if (execute) {
      const commentIds = (await prisma.comment.findMany({ where: { ownerType: CommentOwner.CLASS_POST, ownerId: { in: ids } }, select: { id: true } })).map((c) => c.id);
      await prisma.attachment.deleteMany({ where: { id: { in: attachments.map((a) => a.id) } } });
      await prisma.pin.deleteMany({ where: { ownerType: PinOwner.CLASS_POST, ownerId: { in: ids } } });
      await prisma.reaction.deleteMany({ where: { ownerType: ReactionOwner.CLASS_POST, ownerId: { in: ids } } });
      await prisma.reaction.deleteMany({ where: { ownerType: ReactionOwner.COMMENT, ownerId: { in: commentIds } } });
      await prisma.comment.deleteMany({ where: { id: { in: commentIds } } });
      await prisma.classPost.deleteMany({ where: { id: { in: ids } } });
    }
  }
  results.push({ category: "class stream (class_post+comment+reaction+pin, 2y)", rows: ids.length, files });
}

async function purgeLiveQuiz(cutoff: Date) {
  if (only && !only.has("liveQuiz")) return;
  const stale = await prisma.liveQuizSession.findMany({ where: { createdAt: { lt: cutoff } }, select: { id: true } });
  if (execute && stale.length > 0) {
    await prisma.liveQuizSession.deleteMany({ where: { id: { in: stale.map((s) => s.id) } } });
  }
  results.push({ category: "live quiz runs (live_quiz_session, 1y)", rows: stale.length, files: 0 });
}

async function purgeDriverPings(cutoff: Date) {
  if (only && !only.has("pings")) return;
  const count = await prisma.driverLocationPing.count({ where: { timestamp: { lt: cutoff } } });
  if (execute && count > 0) {
    await prisma.driverLocationPing.deleteMany({ where: { timestamp: { lt: cutoff } } });
  }
  results.push({ category: "driver GPS pings (90d)", rows: count, files: 0 });
}

async function purgePickupLogs(cutoff: Date) {
  if (only && !only.has("pickupLogs")) return;
  const count = await prisma.pickupDropLog.count({ where: { timestamp: { lt: cutoff } } });
  if (execute && count > 0) {
    await prisma.pickupDropLog.deleteMany({ where: { timestamp: { lt: cutoff } } });
  }
  results.push({ category: "pickup logs (1y)", rows: count, files: 0 });
}

async function purgeAppReports(cutoff: Date) {
  if (only && !only.has("appReports")) return;
  const stale = await prisma.appReport.findMany({
    where: { resolvedAt: { not: null, lt: cutoff } },
    select: { id: true },
  });
  if (execute && stale.length > 0) {
    await prisma.appReport.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } });
  }
  results.push({ category: "resolved app reports (1y after resolution)", rows: stale.length, files: 0 });
}

async function purgeHomeworkQuizSubmissions(cutoff: Date) {
  if (only && !only.has("submissions")) return;

  const staleHomework = await prisma.homeworkSubmission.findMany({
    where: { submittedAt: { lt: cutoff } },
    select: { id: true },
  });
  let homeworkFiles = 0;
  if (staleHomework.length > 0) {
    const ids = staleHomework.map((s) => s.id);
    const attachments = await prisma.attachment.findMany({
      where: { ownerType: AttachmentOwner.HOMEWORK_SUBMISSION, ownerId: { in: ids } },
      select: { id: true, storageKey: true },
    });
    for (const a of attachments) await purgeAttachment(a.storageKey);
    homeworkFiles = attachments.length;
    if (execute) {
      await prisma.attachment.deleteMany({ where: { id: { in: attachments.map((a) => a.id) } } });
      await prisma.homeworkSubmission.deleteMany({ where: { id: { in: ids } } });
    }
  }
  results.push({ category: "homework submissions (2y)", rows: staleHomework.length, files: homeworkFiles });

  const staleQuiz = await prisma.quizSubmission.count({ where: { submittedAt: { lt: cutoff } } });
  if (execute && staleQuiz > 0) {
    await prisma.quizSubmission.deleteMany({ where: { submittedAt: { lt: cutoff } } });
  }
  results.push({ category: "quiz submissions (2y)", rows: staleQuiz, files: 0 });
}

async function main() {
  const connection = await requireBranch(branchArg());
  prisma = connection.prisma;
  setScriptBranchContext({
    branchId: connection.branch.id,
    centreId: connection.branch.centreId,
    client: prisma,
  });

  console.log(`Target: ${connection.source}.`);
  console.log(execute ? "Running purge (DELETING rows + S3 objects)…" : "Dry run — no rows or files will be deleted (pass --execute to apply).");

  await purgeChat(daysAgo(365 * 2));
  await purgeClassStream(daysAgo(365 * 2));
  await purgeLiveQuiz(daysAgo(365));
  await purgeDriverPings(daysAgo(90));
  await purgePickupLogs(daysAgo(365));
  await purgeAppReports(daysAgo(365));
  await purgeHomeworkQuizSubmissions(daysAgo(365 * 2));

  console.log("\nCategory".padEnd(52) + "Rows".padStart(8) + "Files".padStart(8));
  for (const r of results) {
    console.log(r.category.padEnd(52) + String(r.rows).padStart(8) + String(r.files).padStart(8));
  }
  const totalRows = results.reduce((sum, r) => sum + r.rows, 0);
  const totalFiles = results.reduce((sum, r) => sum + r.files, 0);
  console.log(`\n${execute ? "Deleted" : "Would delete"} ${totalRows} rows and ${totalFiles} files.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma?.$disconnect());
