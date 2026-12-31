import { redirect } from "next/navigation";
import { getSessionUser, HOME_FOR_ROLE } from "@/middleware/auth/guards";

export default async function RootPage() {
  const user = await getSessionUser();
  redirect(user ? HOME_FOR_ROLE[user.role] : "/login");
}
