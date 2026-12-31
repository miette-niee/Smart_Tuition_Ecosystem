import { Role } from "@prisma/client";
import { prisma } from "@/models/db/prisma";
import { requireRole } from "@/middleware/auth/guards";
import { isPersistedConversationId } from "@/lib/conversationId";

export const dynamic = "force-dynamic";

const POLL_MS = 2000;
const TYPING_WINDOW_MS = 6000;
const STREAM_LIFETIME_MS = 10 * 60 * 1000;
const HEARTBEAT_EVERY = 15;

async function typistNames(conversationId: string, viewerUserId: string): Promise<string[]> {
  const rows = await prisma.conversationParticipant.findMany({
    where: {
      conversationId,
      leftAt: null,
      userId: { not: viewerUserId },
      typingAt: { gt: new Date(Date.now() - TYPING_WINDOW_MS) },
    },
    select: { user: { select: { name: true } } },
    orderBy: { typingAt: "desc" },
  });
  return rows.map((row) => row.user.name);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ conversationId: string }> },
): Promise<Response> {
  const user = await requireRole(Role.TUTOR, Role.STUDENT, Role.PARENT, Role.ADMIN, Role.SYSTEM_ADMIN);
  const { conversationId } = await params;

  if (!isPersistedConversationId(conversationId)) {
    return new Response("Not in that conversation.", { status: 403 });
  }

  const membership = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    select: { leftAt: true },
  });
  if (!membership || membership.leftAt) {
    return new Response("Not in that conversation.", { status: 403 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      let previous = "";
      let ticks = 0;

      function close() {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          return;
        }
      }

      const timer = setInterval(async () => {
        if (closed) return;
        ticks += 1;
        if (ticks * POLL_MS >= STREAM_LIFETIME_MS) {
          close();
          return;
        }
        try {
          const names = await typistNames(conversationId, user.id);
          const payload = JSON.stringify(names);
          if (payload !== previous) {
            previous = payload;
            controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
          } else if (ticks % HEARTBEAT_EVERY === 0) {
            controller.enqueue(encoder.encode(": keep-alive\n\n"));
          }
        } catch {
          close();
        }
      }, POLL_MS);

      request.signal.addEventListener("abort", close);
      controller.enqueue(encoder.encode("data: []\n\n"));
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
