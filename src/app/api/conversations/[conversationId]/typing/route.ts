import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRole } from "@/middleware/auth/guards";
import { isPersistedConversationId } from "@/lib/conversationId";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ conversationId: string }> },
): Promise<NextResponse> {
  const user = await requireRole(Role.TUTOR, Role.STUDENT, Role.PARENT, Role.ADMIN, Role.SYSTEM_ADMIN);
  const { conversationId } = await params;

  if (!isPersistedConversationId(conversationId)) {
    return NextResponse.json({ error: "Not in that conversation." }, { status: 403 });
  }

  const updated = await prisma.conversationParticipant.updateMany({
    where: { conversationId, userId: user.id, leftAt: null },
    data: { typingAt: new Date() },
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Not in that conversation." }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
