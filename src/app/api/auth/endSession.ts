import { signOut } from "@/middleware/auth/auth";

export async function endSession(): Promise<Response> {
  await signOut({ redirect: false });
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/login",
      "Cache-Control": "no-store",
    },
  });
}
