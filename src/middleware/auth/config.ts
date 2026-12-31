import type { NextAuthConfig } from "next-auth";
import type { Role } from "@prisma/client";
import { roleRequiresMfa } from "./totp";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  trustHost: true,
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user?.id) {
        token.role = user.role;
        token.uid = user.id;
        token.name = user.name;
        token.branchId = user.branchId;
        token.centreId = user.centreId;
        const isLocalDevServer = process.env.NODE_ENV === "development";
        token.mfaVerified = isLocalDevServer || !roleRequiresMfa(user.role);
        token.mustChangePassword = user.mustChangePassword ?? false;
        token.credentialStamp = user.credentialStamp;
      }
      if (trigger === "update" && typeof session?.user?.credentialStamp === "string") {
        token.credentialStamp = session.user.credentialStamp;
      }
      if (trigger === "update" && session?.user?.mfaVerified === true) {
        token.mfaVerified = true;
      }
      if (trigger === "update" && session?.user?.mustChangePassword === false) {
        token.mustChangePassword = false;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid as string;
        session.user.role = token.role as Role;
        session.user.mfaVerified = token.mfaVerified as boolean;
        session.user.mustChangePassword = token.mustChangePassword as boolean;
        session.user.branchId = token.branchId as string;
        session.user.centreId = token.centreId as string;
        session.user.credentialStamp = token.credentialStamp as string | undefined;
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
