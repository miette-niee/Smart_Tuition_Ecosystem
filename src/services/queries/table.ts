export const PAGE_SIZES = [15, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 15;

export interface TableParams {
  page: number;
  pageSize: number;
  q: string;
  sort: string | null;
  dir: "asc" | "desc";
  hidden: string[];
  filters: Record<string, string>;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function parseTableParams(
  searchParams: RawSearchParams,
  options: { filterKeys?: string[]; defaultSort?: string } = {},
): TableParams {
  const pageSizeRaw = Number(first(searchParams.pageSize));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(pageSizeRaw)
    ? pageSizeRaw
    : DEFAULT_PAGE_SIZE;

  const pageRaw = Number(first(searchParams.page));
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;

  const dir = first(searchParams.dir) === "desc" ? "desc" : "asc";

  const filters: Record<string, string> = {};
  for (const key of options.filterKeys ?? []) {
    const value = first(searchParams[key]);
    if (value) filters[key] = value;
  }

  return {
    page,
    pageSize,
    q: first(searchParams.q).trim(),
    sort: first(searchParams.sort) || options.defaultSort || null,
    dir,
    hidden: first(searchParams.hide).split(",").filter(Boolean),
    filters,
  };
}

export function toSkipTake(params: TableParams) {
  return { skip: (params.page - 1) * params.pageSize, take: params.pageSize };
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  from: number;
  to: number;
}

export function pageMeta(params: TableParams, total: number): PageMeta {
  const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
  const page = Math.min(params.page, totalPages);
  const from = total === 0 ? 0 : (page - 1) * params.pageSize + 1;
  const to = Math.min(page * params.pageSize, total);
  return { page, pageSize: params.pageSize, total, totalPages, from, to };
}
