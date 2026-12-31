import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { getSessionMfaState } from "@/middleware/auth/guards";
import { prisma } from "@/models/db/prisma";
import { generateTotpSecret, totpUri } from "@/middleware/auth/totp";
import { EnrollMfa } from "../mfa/EnrollMfa";
import { AuthCard } from "../../AuthCard";

export default async function SetupMfaPage() {
  const state = await getSessionMfaState();
  if (!state) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: state.user.id },
    select: { totpEnabledAt: true, email: true },
  });
  if (!user) redirect("/login");

  if (user.totpEnabledAt) {
    redirect("/");
  }

  const secret = generateTotpSecret();
  const qrDataUrl = await QRCode.toDataURL(totpUri(secret, user.email));
  return (
    <AuthCard>
      <EnrollMfa secret={secret} qrDataUrl={qrDataUrl} />
    </AuthCard>
  );
}
