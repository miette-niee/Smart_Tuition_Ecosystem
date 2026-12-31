import { redirect } from "next/navigation";
import { getSessionPasswordState } from "@/middleware/auth/guards";
import { roleRequiresMfa } from "@/middleware/auth/totp";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { AuthCard } from "../../AuthCard";

export default async function ChangePasswordPage() {
  const state = await getSessionPasswordState();
  if (!state) redirect("/login");
  if (!state.mustChangePassword) redirect("/");

  return (
    <AuthCard>
      <ChangePasswordForm offerOptionalMfa={!roleRequiresMfa(state.user.role)} />
    </AuthCard>
  );
}
