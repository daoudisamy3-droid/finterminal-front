/** Les phrases de `sessionCloseLines` (F64) ; rien quand la liste est vide. */
export default function SessionCloseLines({ lines }) {
  if (!lines?.length) return null;
  return (
    <div className="space-y-1">
      {lines.map((line) => (
        <p key={line} className="text-xs text-text-secondary leading-relaxed">
          {line}
        </p>
      ))}
    </div>
  );
}
