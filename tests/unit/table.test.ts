import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  pageMeta,
  parseTableParams,
  toSkipTake,
} from "@/services/queries/table";

describe("parseTableParams", () => {
  it("falls back to sane defaults when nothing is in the URL", () => {
    const params = parseTableParams({});
    expect(params.page).toBe(1);
    expect(params.pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(params.q).toBe("");
    expect(params.dir).toBe("asc");
    expect(params.hidden).toEqual([]);
  });

  it("rejects a page size that is not on the allow-list", () => {
    expect(parseTableParams({ pageSize: "999" }).pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(parseTableParams({ pageSize: "50" }).pageSize).toBe(50);
  });

  it("coerces junk and negative pages to page 1", () => {
    expect(parseTableParams({ page: "-3" }).page).toBe(1);
    expect(parseTableParams({ page: "abc" }).page).toBe(1);
    expect(parseTableParams({ page: "2.9" }).page).toBe(2);
  });

  it("trims the search term", () => {
    expect(parseTableParams({ q: "  Aisyah  " }).q).toBe("Aisyah");
  });

  it("only accepts desc for direction", () => {
    expect(parseTableParams({ dir: "desc" }).dir).toBe("desc");
    expect(parseTableParams({ dir: "sideways" }).dir).toBe("asc");
  });

  it("reads hidden columns and named filters", () => {
    const params = parseTableParams(
      { hide: "email,school", role: "TUTOR", status: "" },
      { filterKeys: ["role", "status"] },
    );
    expect(params.hidden).toEqual(["email", "school"]);
    expect(params.filters).toEqual({ role: "TUTOR" });
  });

  it("takes the first value when a param is repeated", () => {
    expect(parseTableParams({ q: ["first", "second"] }).q).toBe("first");
  });
});

describe("toSkipTake", () => {
  it("maps page and size onto Prisma skip/take", () => {
    expect(toSkipTake(parseTableParams({ page: "1", pageSize: "25" }))).toEqual({
      skip: 0,
      take: 25,
    });
    expect(toSkipTake(parseTableParams({ page: "3", pageSize: "15" }))).toEqual({
      skip: 30,
      take: 15,
    });
  });
});

describe("pageMeta", () => {
  it("describes the visible window", () => {
    const meta = pageMeta(parseTableParams({ page: "2", pageSize: "25" }), 123);
    expect(meta).toMatchObject({ page: 2, totalPages: 5, from: 26, to: 50 });
  });

  it("clamps a page beyond the end back to the last page", () => {
    const meta = pageMeta(parseTableParams({ page: "99", pageSize: "25" }), 123);
    expect(meta.page).toBe(5);
    expect(meta.from).toBe(101);
    expect(meta.to).toBe(123);
  });

  it("reports an empty range rather than 1-0 when there are no records", () => {
    const meta = pageMeta(parseTableParams({}), 0);
    expect(meta).toMatchObject({ total: 0, totalPages: 1, from: 0, to: 0 });
  });

  it("never reports a last page beyond the record count", () => {
    const meta = pageMeta(parseTableParams({ pageSize: "15" }), 5);
    expect(meta.totalPages).toBe(1);
    expect(meta.to).toBe(5);
  });
});
