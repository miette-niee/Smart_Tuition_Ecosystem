import { Readable } from "stream";
import ExcelJS from "exceljs";

export async function readSpreadsheetRows(buffer: ArrayBuffer, filename: string): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  const isCsv = filename.toLowerCase().endsWith(".csv");

  const nodeBuffer = Buffer.from(buffer);
  const worksheet = isCsv
    ? await workbook.csv.read(Readable.from(nodeBuffer))
    : // eslint-disable-next-line @typescript-eslint/no-explicit-any -- exceljs's Buffer type shape, not a real type-safety gap; see comment above.
      (await workbook.xlsx.load(nodeBuffer as any)).worksheets[0];
  if (!worksheet) return [];

  const rows: string[][] = [];
  worksheet.eachRow({ includeEmpty: true }, (row) => {
    rows[row.number - 1] = [row.getCell(1).text.trim(), row.getCell(2).text.trim()];
  });
  return rows;
}
