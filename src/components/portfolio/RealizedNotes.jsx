/**
 * Sous le « P&L réalisé » (F99) : sa règle de change, pourquoi il manque, et
 * les lignes encore détenues dont il compte les ventes. `view` vient de
 * `realizedView` (`utils/realizedPnl.js`) ; rien ne s'affiche s'il n'y a rien
 * à dire.
 */
export default function RealizedNotes({ view, className = 'mt-2' }) {
  const lines = [view?.reason, view?.rule, view?.partialNote].filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <div className={`${className} space-y-0.5 text-xxs text-text-tertiary leading-relaxed`} data-testid="realized-notes">
      {lines.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
}
