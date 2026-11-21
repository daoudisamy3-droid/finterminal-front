import { Link } from 'react-router-dom';

/** Le symbole ouvre la fiche du titre ; sans symbole servi, un tiret et aucun lien. */
export default function SymbolLink({ symbol }) {
  if (!symbol) return <span className="font-mono font-semibold">—</span>;
  return (
    <Link
      to={`/actions/${encodeURIComponent(symbol)}/synthese`}
      className="font-mono font-semibold text-text-primary underline-offset-2 hover:underline"
    >
      {symbol}
    </Link>
  );
}
