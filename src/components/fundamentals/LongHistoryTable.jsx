import { formatLargeNumber, formatNumber } from '../../utils/format';
import { CONCEPT_LABELS, CONCEPT_ORDER } from './longHistoryLabels';

export default function LongHistoryTable({ data, currency = 'USD' }) {
  if (!data || !data.years || data.years.length === 0) return null;

  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  const { years, concepts, coverage } = data;
  const byKey = Object.fromEntries(concepts.map((c) => [c.key, c]));

  // Ordre d'affichage figé, indépendant de l'ordre du back. Un concept
  // inattendu est ajouté à la fin plutôt qu'ignoré.
  const ordered = [
    ...CONCEPT_ORDER.filter((key) => byKey[key]),
    ...concepts.map((c) => c.key).filter((key) => !CONCEPT_ORDER.includes(key)),
  ];

  const formatCell = (concept, point) => {
    if (!point || point.value === null || point.value === undefined) return '—';
    // Les actions se comptent, elles ne se libellent pas en devise.
    if (concept.unit === 'shares') return formatNumber(point.value, 0);
    return formatLargeNumber(point.value, currencySymbol);
  };

  // Auditabilité au point de lecture : quel tag XBRL a fourni CE chiffre, dans
  // quel dépôt. Limite assumée en v1 — `title` est invisible au tactile ; une
  // ligne dépliable pourra venir si l'usage mobile le réclame.
  const cellTitle = (point) => {
    if (!point) return undefined;
    const parts = [];
    if (point.tagUsed) parts.push(`Tag XBRL : ${point.tagUsed}`);
    if (point.form) parts.push(`Formulaire : ${point.form}`);
    if (point.filed) parts.push(`Déposé le : ${point.filed}`);
    if (point.end) parts.push(`Clôture : ${point.end}`);
    return parts.length ? parts.join('\n') : undefined;
  };

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          Historique long (SEC)
        </h3>
        <span className="text-xxs text-text-tertiary">
          {years.length} exercices · survolez une valeur pour son tag XBRL
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="sticky left-0 bg-bg-card text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Concept
              </th>
              {years.map((year) => (
                <th
                  key={year}
                  className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4 font-mono whitespace-nowrap"
                >
                  {year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered.map((key) => {
              const concept = byKey[key];
              const isEmpty = concept.count === 0;
              return (
                <tr
                  key={key}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                >
                  <td
                    className={`sticky left-0 bg-bg-card text-left text-sm py-2 px-4 whitespace-nowrap ${
                      isEmpty ? 'text-text-tertiary' : 'text-text-secondary'
                    }`}
                  >
                    {CONCEPT_LABELS[key] ?? key}
                  </td>
                  {years.map((year) => {
                    const point = concept.byYear[year];
                    return (
                      <td
                        key={year}
                        title={cellTitle(point)}
                        className={`text-right font-mono text-[13px] font-tabular py-2 px-4 whitespace-nowrap ${
                          point ? 'text-text-primary' : 'text-text-tertiary'
                        }`}
                      >
                        {formatCell(concept, point)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-2 border-t border-border flex flex-wrap items-center gap-x-4 gap-y-1 text-xxs text-text-tertiary">
        <span>
          Source : SEC EDGAR, companyfacts XBRL
          {data.taxonomy ? ` (${data.taxonomy})` : ''}
        </span>
        {coverage.yearsMin && coverage.yearsMax && (
          <span className="font-mono">
            {coverage.yearsMin}–{coverage.yearsMax}
          </span>
        )}
        <span>
          {coverage.conceptsWithData}/{coverage.conceptsRequested} concepts
          couverts
        </span>
        {/* Compteur affiché seulement s'il mord : un zéro permanent serait du
            bruit, mais le masquer toujours annulerait son intérêt. */}
        {coverage.unitMismatched > 0 && (
          <span className="text-semantic-warning">
            {formatNumber(coverage.unitMismatched, 0)} point(s) écarté(s) —
            unité inattendue
          </span>
        )}
      </div>
    </div>
  );
}
