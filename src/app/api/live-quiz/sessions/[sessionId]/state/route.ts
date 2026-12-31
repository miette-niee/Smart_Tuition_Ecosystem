import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { AuthorizationError, getSessionUser } from "@/middleware/auth/guards";
import { getLiveQuizSessionState } from "@/services/queries/liveQuiz";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const allowedRoles: Role[] = [Role.STUDENT, Role.TUTOR, Role.ADMIN];
  if (!allowedRoles.includes(user.role)) {
    return NextResponse.json({ error: "Not available for this account." }, { status: 403 });
  }

  const { sessionId } = await params;
  try {
    const state = await getLiveQuizSessionState(sessionId, user);
    return NextResponse.json(state, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    console.error("live-quiz session state failed:", error);
    return NextResponse.json({ error: "Could not load session state." }, { status: 500 });
  }
}
