import { ExternalLink } from 'lucide-react';
import { formatLargeNumber, formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

export default function PlannedSalesTable({
  plannedSales,
  counts,
  disclaimer,
  currency = 'USD',
}) {
  const rows = plannedSales ?? [];
  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  const truncated =
    counts && counts.plannedSalesAvailable > counts.plannedSalesReturned
      ? `${counts.plannedSalesReturned} sur ${counts.plannedSalesAvailable} affichés`
      : null;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          Préavis de vente (Form 144)
        </h3>
        {truncated && (
          <span className="text-xxs text-text-tertiary">{truncated}</span>
        )}
      </div>

      {/* Le back porte lui-même l'avertissement : un préavis n'est pas une
          transaction exécutée. On relaie son texte plutôt que d'en écrire un
          second qui pourrait diverger. */}
      {disclaimer && (
        <p className="px-4 py-2 text-xs text-text-tertiary border-b border-border leading-relaxed">
          {disclaimer}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="text-text-tertiary text-sm py-8 text-center px-4">
          Aucun préavis de vente déposé
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                {['Date', 'Vendeur', 'Fonctions', 'Actions', 'Valeur', 'Plan', ''].map(
                  (head, index) => (
                    <th
                      key={head || index}
                      className={`text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 ${
                        index >= 3 && index <= 4 ? 'text-right' : 'text-left'
                      }`}
                    >
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.accessionNumber ?? index}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                >
                  <td className="py-2 px-3 font-mono text-xs text-text-secondary whitespace-nowrap">
                    {row.noticeDate ? formatDateShort(row.noticeDate) : '—'}
                  </td>
                  <td
                    className="py-2 px-3 text-sm text-text-primary max-w-[200px] truncate"
                    title={row.seller ?? undefined}
                  >
                    {row.seller ?? '—'}
                  </td>
                  <td className="py-2 px-3 text-xs text-text-secondary whitespace-nowrap">
                    {row.relationships.length > 0
                      ? row.relationships.join(' · ')
                      : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {row.sharesToBeSold
                      ? formatNumber(row.sharesToBeSold, 0)
                      : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                    {row.marketValueUsd
                      ? formatLargeNumber(row.marketValueUsd, currencySymbol)
                      : '—'}
                  </td>
                  <td className="py-2 px-3">
                    {/* Une vente programmée à l'avance ne dit rien de la vue du
                        dirigeant sur le titre : le signaler évite de la lire
                        comme un arbitrage. */}
                    {row.is10b51Plan ? (
                      <span
                        title="Vente programmée à l'avance dans un plan 10b5-1"
                        className="px-2 py-0.5 rounded-badge text-xxs font-semibold bg-bg-hover text-semantic-info"
                      >
                        10b5-1
                      </span>
                    ) : (
                      <span className="text-text-tertiary text-xs">—</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {row.edgarUrl && (
                      <a
                        href={row.edgarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Voir le préavis sur EDGAR"
                        className="inline-flex text-text-tertiary hover:text-text-primary transition-colors"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
