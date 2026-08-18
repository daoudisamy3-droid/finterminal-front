import { useNavigate } from 'react-router-dom';
import { micLabel } from './venues';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

// `DataTable` (components/ui) impose la police mono sur toutes les cellules et
// n'expose pas de clic ligne : on écrit la table à la main, comme HoldersTable
// et IndicesTable. Texte en sans-serif, colonnes courtes en mono tabulaire.
export default function ScreenerTable({ items }) {
  const navigate = useNavigate();

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
              <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
              <th className={`text-left ${HEAD_CLASS}`}>Secteur</th>
              <th className={`text-left ${HEAD_CLASS}`}>Industrie</th>
              <th className={`text-left ${HEAD_CLASS}`}>Capitalisation</th>
              <th className={`text-left ${HEAD_CLASS}`}>Place</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.symbol}
                onClick={() => navigate(`/ticker/${item.symbol}`)}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <td className="py-2 px-3 font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap">
                  {item.symbol}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-primary max-w-[280px] truncate"
                  title={item.name ?? undefined}
                >
                  {item.name ?? '—'}
                </td>
                <td className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap">
                  {item.sector ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-secondary max-w-[220px] truncate"
                  title={item.industry ?? undefined}
                >
                  {item.industry ?? '—'}
                </td>
                <td className="py-2 px-3 font-mono text-[13px] text-text-secondary font-tabular whitespace-nowrap">
                  {item.market_cap ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap"
                  title={item.mic ?? undefined}
                >
                  {micLabel(item.mic)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
