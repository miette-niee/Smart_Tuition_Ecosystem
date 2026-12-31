import { defineConfig } from "vitest/config";

export default defineConfig({
  // Vite 7 resolves tsconfig `paths` natively — no plugin needed for "@/…".
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Server Actions run against a mocked Prisma client, so the suite never
    // opens a database connection.
    setupFiles: ["tests/setup.ts"],
  },
});
