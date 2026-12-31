import { CommentOwner } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { AttachmentOwner } from "@prisma/client";
import { attachmentsByOwner } from "@/services/files/attachments";

export type CommentThreadItem = {
  id: string;
  body: string;
  attachmentUrl: string | null;
  createdAt: Date;
  authorId: string;
  authorName: string;
};

async function loadThread(
  ownerType: CommentOwner,
  ownerId: string,
  studentContextId?: string,
): Promise<CommentThreadItem[]> {
  const comments = await prisma.comment.findMany({
    where: {
      ownerType,
      ownerId,
      ...(studentContextId ? { studentContextId } : {}),
    },
    select: {
      id: true,
      body: true,
      createdAt: true,
      authorId: true,
      author: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const files = await attachmentsByOwner(
    AttachmentOwner.COMMENT,
    comments.map((comment) => comment.id),
  );

  return comments.map((comment) => ({
    id: comment.id,
    body: comment.body,
    attachmentUrl: files.get(comment.id)?.[0]?.url ?? null,
    createdAt: comment.createdAt,
    authorId: comment.authorId,
    authorName: comment.author.name,
  }));
}

export function getHomeworkCommentThread(
  homeworkId: string,
  studentId: string,
): Promise<CommentThreadItem[]> {
  return loadThread(CommentOwner.HOMEWORK, homeworkId, studentId);
}

export function getQuizSubmissionCommentThread(
  submissionId: string,
): Promise<CommentThreadItem[]> {
  return loadThread(CommentOwner.QUIZ_SUBMISSION, submissionId);
}
