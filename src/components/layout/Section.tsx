import { requireUser } from "@/middleware/auth/guards";
import { getHiddenSections } from "@/services/queries/roleSections";

export async function Section({
  sectionKey,
  children,
}: {
  sectionKey: string;
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const hidden = await getHiddenSections(user.role);
  if (hidden.has(sectionKey)) return null;
  return <>{children}</>;
}
