import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const writes: { path: string; bytes: Buffer }[] = [];

function asPosix(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

vi.mock("fs/promises", () => ({
  mkdir: vi.fn(async () => undefined),
  writeFile: vi.fn(async (path: string, bytes: Buffer) => {
    writes.push({ path, bytes });
  }),
  readFile: vi.fn(async () => Buffer.from("stored")),
  unlink: vi.fn(async () => undefined),
}));

vi.mock("@/lib/tenancy/context", () => ({
  resolveActiveBranchContext: vi.fn(async () => ({
    branchId: "branch-abc",
    centreId: "centre-1",
    client: {},
  })),
}));

const { putObject, getObject, deleteObject } = await import("@/lib/storage");

beforeEach(() => {
  writes.length = 0;
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("storage branch scoping", () => {
  it("writes under the resolved branch's prefix, not the bare key", async () => {
    await putObject("uploads/claims/abc.pdf", Buffer.from("x"));

    expect(writes).toHaveLength(1);
    expect(asPosix(writes[0].path)).toContain("storage/branches/branch-abc/uploads/claims/abc.pdf");
  });

  it("refuses a key that climbs out of its branch prefix", async () => {
    await expect(
      putObject("uploads/invoice-templates/../../../branch-xyz/uploads/x.docx", Buffer.from("x")),
    ).rejects.toThrow(/unsafe storage key/i);
    expect(writes).toHaveLength(0);
  });

  it("refuses an absolute key", async () => {
    await expect(putObject("/etc/passwd", Buffer.from("x"))).rejects.toThrow(
      /unsafe storage key/i,
    );
  });

  it("applies the same guard on read and delete, not just write", async () => {
    await expect(getObject("uploads/x/../../../etc/passwd")).rejects.toThrow(
      /unsafe storage key/i,
    );
    await expect(deleteObject("../../secrets")).rejects.toThrow(/unsafe storage key/i);
  });

  it("allows a dot inside a segment — only a whole '..' segment is traversal", async () => {
    await putObject("uploads/claims/report..v2.pdf", Buffer.from("x"));

    expect(asPosix(writes[0].path)).toContain("branches/branch-abc/uploads/claims/report..v2.pdf");
  });
});
