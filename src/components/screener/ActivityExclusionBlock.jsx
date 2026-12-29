import { ExpandableNote } from '../ui';

/**
 * CE QUE LA CASE « ÉCARTER LES ACTIVITÉS EXCLUES » A FAIT SUR CETTE PAGE (F175).
 *
 * Lit `activityExclusionView` (pur, `utils/activityExclusion.js`). Les lignes
 * retirées sont NOMMÉES, une à une : une banque islamique comme Al Rajhi
 * (1120.SR) y tombe avec les autres banques, parce qu'un libellé d'industrie ne
 * lit pas l'exception publiée — elle est montrée, pas cachée. Les lignes
 * gardées « en partie » ou sans industrie lisible sont listées à part, et
 * aucune n'est dite conforme. Aucune teinte : retirer n'est pas juger.
 */

const LABEL_CLASS = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium';

function SymbolList({ title, rows }) {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-xxs text-text-secondary font-medium">{title}</p>
      <ul className="space-y-0.5">
        {rows.map((row) => (
          <li key={row.key} className="text-xxs text-text-secondary leading-relaxed">
            <span className="font-mono text-text-primary">{row.symbol}</span>
            {row.text ? ` — ${row.text}` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ActivityExclusionBlock({ view }) {
  if (!view) return null;

  const removedRows = view.removed.map((row) => ({
    key: row.symbol,
    symbol: row.symbol,
    text: [
      row.name,
      row.industry ? `industrie « ${row.industry} »` : null,
      row.activities ? `activité exclue : ${row.activities}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
  }));
  const partRows = view.keptPart.map((row) => ({
    key: row.symbol,
    symbol: row.symbol,
    text: [row.industry ? `industrie « ${row.industry} »` : null, row.activities ? `en partie : ${row.activities}` : null]
      .filter(Boolean)
      .join(' · '),
  }));
  const otherRows = [
    ...view.keptWithoutIndustry.map((symbol) => ({
      key: `sans-${symbol}`,
      symbol,
      text: 'aucune industrie sur la fiche',
    })),
    ...view.keptUnknownLabel.map((row) => ({
      key: `inconnu-${row.symbol}`,
      symbol: row.symbol,
      text: row.industryKey
        ? `industrie « ${row.industryKey} » absente du vocabulaire du filtre`
        : 'industrie absente du vocabulaire du filtre',
    })),
    ...view.keptUnreadable.map((row) => ({
      key: `illisible-${row.symbol}`,
      symbol: row.symbol,
      text: row.reason ?? 'fiche non lue',
    })),
  ];

  return (
    <section
      className="bg-bg-card border border-border rounded-card p-3 space-y-3"
      aria-label="Activités exclues écartées"
    >
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <span className={LABEL_CLASS}>
          Activités exclues écartées{view.methodologyLabel ? ` — ${view.methodologyLabel}` : ''}
        </span>
        {view.sourceLine && (
          <span className="text-xxs text-text-tertiary">{view.sourceLine}</span>
        )}
      </div>

      {view.summary && (
        <p className="text-xs text-text-secondary">{view.summary}</p>
      )}
      {view.shorterThanRequested && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          La page affichée est donc plus courte que le nombre de lignes
          demandé ; la page suivante reprend après les lignes lues.
        </p>
      )}

      {removedRows.length === 0 ? (
        <p className="text-xxs text-text-secondary">
          Aucune ligne de cette page n’est retirée.
        </p>
      ) : (
        <SymbolList title={`Lignes retirées (${removedRows.length})`} rows={removedRows} />
      )}
      <SymbolList
        title={`Gardées : l’industrie nomme une activité exclue parmi d’autres (${partRows.length})`}
        rows={partRows}
      />
      <SymbolList
        title={`Gardées : industrie non lue (${otherRows.length})`}
        rows={otherRows}
      />

      {view.reservations.length > 0 && (
        <ExpandableNote
          label="Ce que cette vérification ne fait pas"
          numbered={false}
          items={view.reservations}
        />
      )}
    </section>
  );
}
