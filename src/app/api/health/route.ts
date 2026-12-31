import { NextResponse } from "next/server";
import { controlPlanePrisma } from "@/models/db/controlPlanePrisma";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    await controlPlanePrisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "degraded" }, { status: 503 });
  }
}
