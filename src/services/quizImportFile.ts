import * as XLSX from "xlsx";

function parseWorkbook(buffer: ArrayBuffer, filename: string): XLSX.WorkBook {
  if (filename.toLowerCase().endsWith(".csv")) {
    return XLSX.read(new TextDecoder().decode(buffer), { type: "string", raw: true });
  }
  return XLSX.read(buffer, { type: "array" });
}

export async function readSpreadsheetRows(buffer: ArrayBuffer, filename: string): Promise<string[][]> {
  const workbook = parseWorkbook(buffer, filename);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const range = sheet?.["!ref"] ? XLSX.utils.decode_range(sheet["!ref"]) : null;
  if (!range) return [];

  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: true,
    range: { s: { r: 0, c: 0 }, e: { r: range.e.r, c: 1 } },
  });
  return rows.map(([first = "", second = ""]) => [first.trim(), second.trim()]);
}
