import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { authConfig } from "./config";
import { readCredentialStamp } from "./accountState";
import { verifyCredentials } from "./verifyCredentials";
import { verifyOAuthSignIn } from "./verifyOAuthSignIn";
import { resolveBranchFromHost } from "@/lib/tenancy/resolveBranchFromHost";
import { recordDeviceSignIn } from "./deviceSignIn";
import { recordLastLogin } from "./lastLogin";

const providers: NextAuthConfig["providers"] = [
  Credentials({
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    authorize: async (rawCredentials) => {
      const branch = await resolveBranchFromHost();
      return verifyCredentials(rawCredentials, branch);
    },
  }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  );
}

if (process.env.MICROSOFT_ENTRA_ID_CLIENT_ID && process.env.MICROSOFT_ENTRA_ID_CLIENT_SECRET) {
  providers.push(
    MicrosoftEntraID({
      clientId: process.env.MICROSOFT_ENTRA_ID_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_ENTRA_ID_CLIENT_SECRET,
      issuer: process.env.MICROSOFT_ENTRA_ID_ISSUER,
    }),
  );
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (!account || account.provider === "credentials") return true;

      const branch = await resolveBranchFromHost();
      const matched = await verifyOAuthSignIn(user.email, account.provider, branch);
      if (!matched) return false;

      const stamp = await readCredentialStamp(matched.id);
      if (!stamp) return false;

      user.credentialStamp = stamp;
      user.id = matched.id;
      user.role = matched.role;
      user.name = matched.name;
      user.branchId = matched.branchId;
      user.centreId = matched.centreId;
      return true;
    },
  },
  events: {
    async signIn({ user }) {
      if (!user.id) return;
      await Promise.all([recordDeviceSignIn(user.id, user.role), recordLastLogin(user.id)]);
    },
  },
});
