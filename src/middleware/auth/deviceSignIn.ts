import { createHash } from "node:crypto";
import { headers } from "next/headers";
import type { Role } from "@prisma/client";
import { newDeviceSignIn } from "@/services/notifications/alerts";

export async function recordDeviceSignIn(userId: string, role?: Role): Promise<void> {
  try {
    const headerList = await headers();
    const agent = headerList.get("user-agent") ?? "unknown";
    const forwarded = headerList.get("x-forwarded-for") ?? "";
    const fingerprint = createHash("sha256")
      .update(`${agent}|${forwarded.split(",")[0]?.trim() ?? ""}`)
      .digest("hex")
      .slice(0, 32);

    await newDeviceSignIn(userId, {
      at: new Date().toISOString().slice(0, 16),
      fingerprint,
      role,
    });
  } catch (error) {
    console.error("Could not record the sign-in device:", error);
  }
}
