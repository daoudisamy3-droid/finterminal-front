import { useMemo, useState } from 'react';
import { Split } from 'lucide-react';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsSplits } from '../../../hooks/useMarketsSplits';
import { countsLine, incompleteLine, readLine, SPLIT_WINDOWS, splitsView } from '../../../utils/marketsSplits';

const HEADS = ['Date de paiement', 'Titre', 'Place (suffixe Yahoo)', 'Sens', 'Actions : avant → après', 'Rapport'];

function WindowPicker({ active, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Fenêtre des splits">
      {SPLIT_WINDOWS.map((w) => {
        const isActive = w.days === active;
        return (
          <button
            key={w.days}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(w.days)}
            className={`px-3 h-8 rounded-btn border text-xs transition-colors ${
              isActive
                ? 'border-border-hover bg-bg-hover text-text-primary font-semibold'
                : 'border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {w.label}
          </button>
        );
      })}
    </div>
  );
}

/** La source non officielle et la réserve du témoin, AVANT le tableau. */
function SourceBox({ view }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-2">
      <h3 className="text-sm font-semibold text-text-primary">Source : calendrier interne de Yahoo, non officiel</h3>
      <p className="text-xs text-text-secondary">
        {view.sourceNote ?? 'Source non officielle ; sa description n’est pas servie.'}
      </p>
      {view.witnessCaveat && <p className="text-xxs text-semantic-warning">{view.witnessCaveat}</p>}
      {view.dateMeaning && <p className="text-xxs text-text-tertiary">{view.dateMeaning}</p>}
    </section>
  );
}

function SplitsTable({ rows }) {
  return (
    <div className="w-full max-h-[480px] overflow-auto border border-border rounded-card">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 bg-bg-card">
          <tr className="border-b border-border">
            {HEADS.map((head) => (
              <th
                key={head}
                className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left whitespace-nowrap"
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.symbol}-${r.payableOn}-${i}`} className="border-b border-border last:border-b-0 align-top">
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                {r.payableOnText ?? '—'}
              </td>
              <td className="py-2 px-3 text-xs text-text-primary">
                <span className="font-mono font-semibold">{r.symbol ?? '—'}</span>
                {r.name && <span className="block text-xxs text-text-tertiary">{r.name}</span>}
              </td>
              <td className="py-2 px-3 font-mono text-xxs text-text-secondary whitespace-nowrap">{r.place ?? '—'}</td>
              <td className="py-2 px-3 text-xs text-text-secondary whitespace-nowrap">
                {r.directionLabel ?? '—'}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap">
                {r.exchange}
              </td>
              <td className="py-2 px-3 text-xs text-text-secondary">
                {r.ratioText !== null ? (
                  <span className="font-mono font-tabular text-[13px] text-text-primary">{r.ratioText}</span>
                ) : (
                  <span className="text-xxs text-text-tertiary">— · {r.ratioReason ?? 'raison non servie'}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Marchés › IPO & splits : le calendrier des splits à venir. Bloc à part, monté
 * sous les IPO : une panne de l'un ne retire pas l'autre (deux requêtes, deux
 * sources). Ordre de Yahoo, non retrié ; la source non officielle et sa réserve
 * passent avant le tableau.
 */
export default function SplitsCalendarBlock() {
  const [days, setDays] = useState(31);
  const query = useMarketsSplits(days);
  const view = useMemo(
    () => splitsView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  let body;
  if (view.state === 'pending') {
    body = <LoadingSkeleton className="h-64" />;
  } else if (view.state === 'failed') {
    body = (
      <EmptyState
        icon={Split}
        title="Le calendrier des splits n’a pas pu être chargé"
        description="Ce n’est pas l’absence de splits à venir. Le calendrier des IPO, au-dessus, vient d’une autre requête."
      />
    );
  } else if (view.state === 'none') {
    body = (
      <EmptyState
        icon={Split}
        title="Calendrier des splits indisponible pour l’instant"
        description={`${view.reason ?? 'Aucune donnée servie'}. Ce n’est pas l’absence de splits à venir.`}
      />
    );
  } else {
    const incomplete = incompleteLine(view);
    body = (
      <div className="space-y-4">
        <SourceBox view={view} />
        {incomplete && <p className="text-xs text-semantic-warning">{incomplete}</p>}
        <p className="text-xxs text-text-tertiary">
          Du {view.fromText ?? '—'} au {view.toText ?? '—'}
          {view.days !== null ? ` (${view.days} jours)` : ''} · lu {view.readAtText ?? 'à une heure non servie'} ·{' '}
          {readLine(view)}
          {view.duplicatesDropped ? ` · ${view.duplicatesDropped} doublon(s) écarté(s)` : ''}
        </p>
        {view.counts && countsLine(view.counts) && (
          <p className="text-xxs text-text-tertiary">{countsLine(view.counts)}</p>
        )}
        <SplitsTable rows={view.rows} />
      </div>
    );
  }

  return (
    <section className="space-y-4 mt-8" aria-label="Splits et regroupements à venir">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h2 className="text-[10px] uppercase tracking-[0.08em] font-medium text-text-secondary">
          Splits et regroupements à venir, toutes places
        </h2>
        <WindowPicker active={days} onChange={setDays} />
      </div>
      {body}
      <ExpandableNote
        label="Comment lire ce calendrier"
        items={[
          'Une division multiplie le nombre d’actions et divise le cours ; un regroupement fait l’inverse. Le sens est celui que Yahoo sert, ligne par ligne.',
          'La colonne « Actions : avant → après » donne les quantités servies : « 1 → 4 » veut dire qu’une action devient quatre.',
          'Un rapport absent porte sa raison : 0, ou 1 pour 1, ne sont pas des fractionnements lisibles.',
          'Source non officielle : à recouper avec l’annonce de la société avant toute décision.',
        ]}
        numbered={false}
      />
    </section>
  );
}
