import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      mfaVerified: boolean;
      mustChangePassword: boolean;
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
