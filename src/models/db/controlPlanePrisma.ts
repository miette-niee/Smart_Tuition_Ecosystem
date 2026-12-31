import { PrismaClient } from "../../../node_modules/.prisma-control-plane/client";

const globalForControlPlane = globalThis as unknown as {
  controlPlanePrisma: PrismaClient | undefined;
};

export const controlPlanePrisma =
  globalForControlPlane.controlPlanePrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForControlPlane.controlPlanePrisma = controlPlanePrisma;
}
