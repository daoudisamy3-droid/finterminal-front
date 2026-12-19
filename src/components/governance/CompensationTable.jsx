import { Fragment } from 'react';
import { formatLargeNumber } from '../../utils/format';

const CURRENCY = '$';

/**
 * Tableau de rémunération nominative, partagé par les dirigeants et les
 * administrateurs — mêmes règles d'affichage, colonnes différentes.
 *
 * Une ligne dont TOUS les montants sont nuls est servie estompée, jamais
 * masquée : JPM publie ses six dirigeants avec les colonnes monétaires vides,
 * et les cacher laisserait croire que la société ne publie rien. Même
 * traitement que les dépôts `legacy` de l'onglet Smart Money.
 */
export default function CompensationTable({ rows, columns, withIdentity }) {
  if (!rows || rows.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
              Nom
            </th>
            {withIdentity && (
              <>
                <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Fonction
                </th>
                <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Exercice
                </th>
              </>
            )}
            {columns.map(({ key, label, sub }) => (
              <th
                key={key}
                className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 whitespace-nowrap"
              >
                {label}
                {sub && <span className="block normal-case tracking-normal">{sub}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isEmpty = columns.every(
              ({ key }) => row[key] === null || row[key] === undefined
            );
            return (
              <Fragment key={`${row.name ?? 'row'}-${row.year ?? ''}-${index}`}>
              <tr
                className={`${
                  row.unclassified ? '' : 'border-b border-border last:border-b-0 '
                }hover:bg-bg-hover transition-colors`}
              >
                <td
                  className={`py-2 px-3 text-sm max-w-[280px] truncate ${
                    isEmpty ? 'text-text-secondary' : 'text-text-primary'
                  }`}
                  title={row.name ?? undefined}
                >
                  {row.name ?? '—'}
                </td>
                {withIdentity && (
                  <>
                    <td className="py-2 px-3 text-xs text-text-secondary max-w-[200px] truncate">
                      {row.title ?? '—'}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-text-secondary whitespace-nowrap">
                      {row.year ?? '—'}
                    </td>
                  </>
                )}
                {columns.map(({ key }) => {
                  const value = row[key];
                  const missing = value === null || value === undefined;
                  return (
                    <td
                      key={key}
                      className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
                        missing
                          ? 'text-text-tertiary'
                          : key === 'total'
                          ? 'text-text-primary'
                          : 'text-text-secondary'
                      }`}
                    >
                      {missing ? '—' : formatLargeNumber(value, CURRENCY)}
                    </td>
                  );
                })}
              </tr>
              {row.unclassified && (
                <tr className="border-b border-border last:border-b-0">
                  <td
                    colSpan={columns.length + (withIdentity ? 3 : 1)}
                    className="pb-2 px-3 text-xs text-text-secondary"
                  >
                    {row.unclassified.map(({ title, amount }, i) => (
                      <span key={i} className="block">
                        {title} :{' '}
                        <span className="font-mono font-tabular whitespace-nowrap">
                          {formatLargeNumber(amount, CURRENCY)}
                        </span>
                      </span>
                    ))}
                  </td>
                </tr>
              )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
