function columnLetter(index: number): string {
  let n = index + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

export function SpreadsheetGrid({ rows }: { rows: string[][] }) {
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);

  return (
    <div className="max-h-[70vh] overflow-auto rounded-lg border border-border">
      <table className="border-collapse text-xs" style={{ fontFamily: "Calibri, Arial, sans-serif" }}>
        <thead>
          <tr>
            <th className="sticky top-0 left-0 z-20 min-w-10 border border-border bg-surface px-2 py-1" />
            {Array.from({ length: columnCount }, (_, c) => (
              <th
                key={c}
                className="sticky top-0 z-10 min-w-[90px] border border-border bg-surface px-2 py-1 text-center font-normal text-secondary"
              >
                {columnLetter(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              <td className="sticky left-0 z-10 border border-border bg-surface px-2 py-1 text-center text-secondary">
                {r + 1}
              </td>
              {Array.from({ length: columnCount }, (_, c) => (
                <td key={c} className="border border-border px-2 py-1 whitespace-nowrap text-primary">
                  {row[c] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
