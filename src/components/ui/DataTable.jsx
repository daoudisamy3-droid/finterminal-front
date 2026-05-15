const ALIGN_CLASS = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

export default function DataTable({ columns, rows, denseMode = true }) {
  const cellPaddingY = denseMode ? 'py-1.5' : 'py-2.5';

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            {columns.map((col) => {
              const alignClass = ALIGN_CLASS[col.align] || ALIGN_CLASS.right;
              return (
                <th
                  key={col.key}
                  className={`text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 ${alignClass}`}
                >
                  {col.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={row.id ?? idx}
              className="border-b border-border hover:bg-bg-hover transition-colors"
            >
              {columns.map((col) => {
                const alignClass = ALIGN_CLASS[col.align] || ALIGN_CLASS.right;
                let content;
                if (col.render) {
                  content = col.render(row);
                } else {
                  const raw = row[col.key];
                  content = raw === null || raw === undefined ? '—' : raw;
                }
                return (
                  <td
                    key={col.key}
                    className={`font-mono text-[13px] text-text-primary font-tabular ${cellPaddingY} px-3 ${alignClass}`}
                  >
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
