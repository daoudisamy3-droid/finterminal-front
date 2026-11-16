import { formatLargeNumber, formatNumber, currencySymbol as symbolFor } from '../../utils/format';
import { CONCEPT_LABELS, CONCEPT_ORDER } from './longHistoryLabels';
import { eurEquivalentText } from '../../utils/eurEquivalent';

export default function LongHistoryTable({ data, currency = null }) {
  if (!data || !data.years || data.years.length === 0) return null;

  const currencySymbol = symbolFor(currency);
  const { years, concepts, coverage } = data;
  const provenance = data.provenance ?? null;
  const normalised = Boolean(provenance?.shown);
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
    // `tag_used` porte un TAG XBRL sur le chemin SEC et un NOM DE LIGNE Yahoo
    // sur l'autre — « Total Revenue », qui n'est pas un tag. Étiqueter le second
    // « Tag XBRL » promettrait une auditabilité que la source n'offre pas.
    if (point.tagUsed) {
      parts.push(`${normalised ? 'Ligne servie' : 'Tag XBRL'} : ${point.tagUsed}`);
    }
    if (point.form) parts.push(`Formulaire : ${point.form}`);
    if (point.filed) parts.push(`Déposé le : ${point.filed}`);
    if (point.end) parts.push(`Clôture : ${point.end}`);
    return parts.length ? parts.join('\n') : undefined;
  };

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      {/* LE TITRE NOMME LA SOURCE QUI A RÉPONDU, PAS CELLE QU'ON ATTENDAIT.
          « Historique long (SEC) » était faux sur ASML.AS dès que le back a
          ouvert cette famille hors US : la série vient de Yahoo, ne porte aucun
          tag XBRL et aucune date de dépôt. `provenance` est muette sur le
          chemin SEC, donc le titre et la mention de survol d'un titre
          américain sont inchangés au caractère près. */}
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          {normalised ? 'Historique long' : 'Historique long (SEC)'}
        </h3>
        <span className="text-xxs text-text-tertiary">
          {years.length} exercices
          {normalised ? '' : ' · survolez une valeur pour son tag XBRL'}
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
                    // R8-2 : l'équivalent du jour sous le montant publié, jamais
                    // à sa place ; `null` sur les actions et sans taux servi.
                    const eur = eurEquivalentText(point?.value ?? null, concept.unit, data.eurEquivalent);
                    return (
                      <td
                        key={year}
                        title={cellTitle(point)}
                        className={`text-right font-mono text-[13px] font-tabular py-2 px-4 whitespace-nowrap ${
                          point ? 'text-text-primary' : 'text-text-tertiary'
                        }`}
                      >
                        {formatCell(concept, point)}
                        {eur && (
                          <span className="block text-xxs text-text-tertiary">{eur}</span>
                        )}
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
        {/* LA MENTION D'ORIGINE, MESURÉE PLUTÔT QUE SUPPOSÉE.
            Elle affichait « Source : SEC EDGAR, companyfacts XBRL
            (yfinance-normalised) » sur ASML.AS — une phrase qui se contredit
            elle-même, et qui attribue à la SEC une série qu'elle n'a pas
            publiée. Sur le chemin SEC, la chaîne est celle d'avant, octet pour
            octet. */}
        <span>
          {normalised ? (
            /* Séparateur et non parenthèses : `taxonomyText` en porte déjà —
               « états normalisés (hors taxonomie XBRL) » — et l'imbriquer
               donnait « … normalisés (états normalisés (hors taxonomie XBRL)) »,
               vu à l'écran sur ASML.AS le 2026-09-19. La branche SEC garde ses
               parenthèses : `us-gaap` n'en contient aucune. */
            <>
              Source : {provenance.line ?? 'non précisée'}
              {provenance.taxonomyText ? ` · ${provenance.taxonomyText}` : ''}
            </>
          ) : (
            <>
              Source : SEC EDGAR, companyfacts XBRL
              {data.taxonomy ? ` (${data.taxonomy})` : ''}
            </>
          )}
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
