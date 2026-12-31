import { Role } from "@prisma/client";

export interface DemoAccount {
  role: Role;
  email: string;
  name: string;
  home: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: Role.STUDENT, email: "aiman.abdullah@student.test", name: "Aiman Abdullah", home: "/student" },
  { role: Role.TUTOR, email: "tutor.mei@tuition.test", name: "Mei Ling Tan", home: "/tutor" },
  { role: Role.ADMIN, email: "admin@tuition.test", name: "Nurul Aziz", home: "/admin" },
  { role: Role.PARENT, email: "parent@family.test", name: "Siti Keong", home: "/parent" },
  { role: Role.DRIVER, email: "driver.kamal@tuition.test", name: "Kamal Yusof", home: "/driver" },
  { role: Role.SYSTEM_ADMIN, email: "sysadmin@tuition.test", name: "Wei Jian Lim", home: "/admin" },
];

export const DEMO_PASSWORD = "password123";

export const DEMO_SWITCHING_ENABLED = process.env.NODE_ENV === "development";
