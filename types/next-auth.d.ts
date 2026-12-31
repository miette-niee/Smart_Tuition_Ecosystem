import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      /** False from the moment a Tutor/Admin/System Admin's password is
       * verified until they also clear the TOTP step — see lib/auth/totp.ts. */
      mfaVerified: boolean;
      /** True from account creation (or a reset) until the holder picks
       * their own password — see User.mustChangePassword in schema.prisma. */
      mustChangePassword: boolean;
      /** Which physically separate branch database this account lives in —
       * resolved once, from the Host header, at sign-in (never from a
       * User column — there isn't one; the branch IS which database the
       * row lives in). Fixed for the life of the session, unlike
       * mfaVerified/mustChangePassword. See src/lib/tenancy/. */
      branchId: string;
      centreId: string;
      credentialStamp?: string;
    } & DefaultSession["user"];
  }

  interface User {
    role: Role;
    credentialStamp?: string;
    mustChangePassword?: boolean;
    branchId: string;
    centreId: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid: string;
    credentialStamp?: string;
    role: Role;
    mfaVerified: boolean;
    mustChangePassword: boolean;
    branchId: string;
    centreId: string;
  }
}
