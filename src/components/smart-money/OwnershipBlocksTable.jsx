import { ExternalLink } from 'lucide-react';
import { formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { DEGRADED_REASON_LABELS, INTENT_MAP } from './labels';
import { changeView, signed } from '../../utils/blockChanges';

export default function OwnershipBlocksTable({ blocks, counts, blockChanges }) {
  const rows = blocks ?? [];
  const truncated =
    counts && counts.blocksAvailable > counts.blocksReturned
      ? `${counts.blocksReturned} sur ${counts.blocksAvailable} affichés`
      : null;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          Blocs &gt; 5 % (13D / 13G)
        </h3>
        {truncated && (
          <span className="text-xxs text-text-tertiary">{truncated}</span>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="text-text-tertiary text-sm py-8 text-center px-4">
          Aucun bloc déclaré pour ce ticker
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                {['Date', 'Formulaire', 'Nature', 'Détenteur', '% capital', 'Actions', 'Δ actions', 'Δ points', ''].map(
                  (head, index) => (
                    <th
                      key={head || index}
                      className={`text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 ${
                        index >= 4 && index <= 7 ? 'text-right' : 'text-left'
                      }`}
                    >
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const intent = INTENT_MAP[row.intent];
                // Un dépôt ancien n'a que le nom du déposant : la ligne reste
                // servie mais s'efface visuellement, pour ne pas concurrencer
                // les dépôts structurés qui portent les chiffres.
                const isLegacy = row.era === 'legacy';
                const change = changeView(blockChanges, row.accessionNumber);
                return (
                  <tr
                    key={row.accessionNumber ?? index}
                    className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                  >
                    <td
                      className={`py-2 px-3 font-mono text-xs whitespace-nowrap ${
                        isLegacy ? 'text-text-tertiary' : 'text-text-secondary'
                      }`}
                    >
                      {row.filedDate ? formatDateShort(row.filedDate) : '—'}
                    </td>
                    <td
                      className={`py-2 px-3 text-xs whitespace-nowrap ${
                        isLegacy ? 'text-text-tertiary' : 'text-text-secondary'
                      }`}
                    >
                      {row.form ?? '—'}
                    </td>
                    <td className="py-2 px-3">
                      {intent ? (
                        <span
                          title={intent.title}
                          className={`px-2 py-0.5 rounded-badge text-xxs font-semibold ${intent.bg} ${intent.color}`}
                        >
                          {intent.label}
                        </span>
                      ) : (
                        <span className="text-text-tertiary text-xs">—</span>
                      )}
                    </td>
                    <td
                      className={`py-2 px-3 text-sm max-w-[260px] truncate ${
                        isLegacy ? 'text-text-secondary' : 'text-text-primary'
                      }`}
                      title={
                        row.degradedReason
                          ? DEGRADED_REASON_LABELS[row.degradedReason] ??
                            undefined
                          : row.holder ?? undefined
                      }
                    >
                      {row.holder ?? '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                      {row.percentOfClass === null ||
                      row.percentOfClass === undefined
                        ? '—'
                        : formatPercent(row.percentOfClass, {
                            alreadyPercent: true,
                            withSign: false,
                            decimals: 2,
                          })}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                      {row.aggregateShares
                        ? formatNumber(row.aggregateShares, 0)
                        : '—'}
                    </td>
                    {change.state === 'compared' ? (
                      <>
                        <td
                          className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap"
                          title={`Contre le dépôt du ${formatDateShort(change.previousFiledDate)}${change.scheduleChanged ? ` (${change.scheduleChanged})` : ''}`}
                        >
                          {signed(change.deltaShares, 0)}
                        </td>
                        <td
                          className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap"
                          title={`Contre le dépôt du ${formatDateShort(change.previousFiledDate)}`}
                        >
                          {signed(change.deltaPercentPoints, 1)}
                        </td>
                      </>
                    ) : (
                      <td
                        colSpan={2}
                        className="py-2 px-3 text-xxs text-text-tertiary"
                      >
                        {change.text}
                      </td>
                    )}
                    <td className="py-2 px-3 text-right">
                      {row.edgarUrl && (
                        <a
                          href={row.edgarUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Voir le dépôt sur EDGAR"
                          className="inline-flex text-text-tertiary hover:text-text-primary transition-colors"
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
