export function SimpleDataTable({ columns, rows, empty = "No rows." }) {
  if (!rows?.length) {
    return <p className="text-[12px] text-cx-fgDim">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-cx-border/80">
      <table className="w-full min-w-[32rem] border-collapse text-left text-[11px]">
        <thead>
          <tr className="border-b border-cx-border bg-white/[0.04] text-2xs uppercase tracking-wider text-cx-fgDim">
            {columns.map((col) => (
              <th key={col.key} className="px-3 py-2 font-medium">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row.id || idx} className="border-b border-white/[0.04] last:border-0">
              {columns.map((col) => (
                <td key={col.key} className="px-3 py-2 align-top text-cx-fgMuted">
                  {col.render ? col.render(row) : row[col.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
