import { signOut } from "@/middleware/auth/auth";

export async function GET() {
  await signOut({ redirectTo: "/login" });
}
