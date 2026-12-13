import { useMemo, useState } from 'react';

import { LoadingSkeleton } from '../../ui';
import { useMarketsIndustryRecessions } from '../../../hooks/useMarketsIndustryRecessions';
import { industryRecessionsView } from '../../../utils/industryRecessions';
import { formatNumber } from '../../../utils/format';
import { VARIANT_LABELS, WINDOW_LABELS } from './industryRecessionsLabels';

const num = 'font-mono font-tabular text-text-primary whitespace-nowrap';
const head = 'py-1 pl-3 text-right font-normal text-text-tertiary';

function Summary({ s }) {
  if (s.value === null) return <td className="py-1.5 pl-3 text-right text-text-secondary">{s.reason}</td>;
  return (
    <td className="py-1.5 pl-3 text-right align-top">
      <span className={num}>{s.value}</span>
      {s.beyond && <span className="text-text-secondary" title="Au-delà du seuil statistique à 95 %"> †</span>}
      <span className="block text-xxs text-text-tertiary whitespace-nowrap">
        {s.sameSide ?? '—'} sur {s.recessions ?? '—'} du même côté
      </span>
    </td>
  );
}

function Detail({ row }) {
  const fragile = [
    [VARIANT_LABELS.market_subtracted, row.subtracted.fallsWithout],
    [VARIANT_LABELS.market_model, row.model.fallsWithout],
  ].filter(([, months]) => months?.length > 0);
  return (
    <div className="space-y-2 py-2">
      <div className="overflow-x-auto">
        <table className="w-full text-xxs" aria-label={`${row.label}, récession par récession`}>
          <thead>
            <tr>
              <th className="py-1 text-left font-normal text-text-tertiary">Début</th>
              <th className={head}>Mois</th>
              <th className={head}>Marché sur la période</th>
              <th className={head}>{VARIANT_LABELS.market_subtracted}</th>
              <th className={head}>{VARIANT_LABELS.market_model}</th>
              <th className={head}>Sensibilité</th>
            </tr>
          </thead>
          <tbody>
            {row.lines.map((l) => (
              <tr key={l.month} className="border-t border-border">
                <td className="py-1 text-text-secondary">{l.month}</td>
                <td className={`py-1 pl-3 text-right ${num}`}>
                  {l.duration ?? '—'}
                  {!l.over && ' (en cours)'}
                </td>
                <td className={`py-1 pl-3 text-right ${num}`}>{l.market}</td>
                {l.reason ? (
                  <td colSpan={3} className="py-1 pl-3 text-right text-text-secondary">{l.reason}</td>
                ) : (
                  <>
                    <td className={`py-1 pl-3 text-right ${num}`}>{l.subtracted}</td>
                    <td className={`py-1 pl-3 text-right ${num}`}>{l.model}</td>
                    <td className={`py-1 pl-3 text-right ${num}`}>{l.beta}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fragile.map(([label, months]) => (
        <p key={label} className="text-xxs text-text-secondary">
          {label} : la moyenne repasse sous le seuil si l’on retire une seule de ces récessions : {months.join(', ')}.
        </p>
      ))}
    </div>
  );
}

function Table({ view }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr>
            <th className="py-1 text-left font-normal text-text-tertiary">Industrie</th>
            <th className={head}>{VARIANT_LABELS.market_subtracted}</th>
            <th className={head}>{VARIANT_LABELS.market_model}</th>
          </tr>
        </thead>
        {view.rows.map((row) => (
          <tbody key={row.code} className="border-t border-border">
            <tr>
              <td className="py-1.5 align-top">
                <button
                  type="button"
                  aria-expanded={open === row.code}
                  onClick={() => setOpen(open === row.code ? null : row.code)}
                  className="text-left text-text-primary underline decoration-dotted underline-offset-2"
                >
                  {row.label}
                </button>
                <span className="block text-xxs text-text-tertiary">{row.content}</span>
              </td>
              <Summary s={row.subtracted} />
              <Summary s={row.model} />
            </tr>
            {open === row.code && (
              <tr>
                <td colSpan={3}>
                  <Detail row={row} />
                </td>
              </tr>
            )}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function Chance({ view }) {
  return (
    <div className="space-y-1 text-xs text-text-secondary">
      {view.chance.map((c) => (
        <p key={c.variant}>
          {c.label} : <span className={num}>{c.count}</span> industries sur {view.total} au-delà du seuil (†).{' '}
          {c.outdated
            ? `La part du hasard, mesurée le ${view.chanceMeasuredOn ?? '—'}, portait sur ${c.measuredCount} : elle n’est plus à jour.`
            : `Par hasard on en attend ${c.expected}, et autant ou plus dans ${c.atLeast ?? '—'} des tirages.`}
        </p>
      ))}
      <p className="text-xxs text-text-tertiary">
        Hasard mesuré le {view.chanceMeasuredOn ?? '—'}
        {view.chanceDraws ? ` sur ${formatNumber(view.chanceDraws, 0)} tirages de dates ordinaires` : ''}.
      </p>
    </div>
  );
}

function Sources({ view }) {
  const link = 'underline decoration-dotted';
  return (
    <div className="space-y-1 text-xxs text-text-tertiary">
      <p>
        Rendements de {view.firstMonth} à {view.lastMonth} ; dates de récession connues jusqu’à {view.knownThrough}.
      </p>
      {view.sources.page && (
        <p>
          <a href={view.sources.page} target="_blank" rel="noopener noreferrer" className={link}>
            Kenneth R. French Data Library
          </a>
          {view.sources.returns[0]?.copyright ? ` · ${view.sources.returns[0].copyright}` : ''}
        </p>
      )}
      {view.sources.recessions?.url && (
        <p>
          <a href={view.sources.recessions.url} target="_blank" rel="noopener noreferrer" className={link}>
            {view.sources.recessions.name}
          </a>
        </p>
      )}
    </div>
  );
}

/** Marchés › Secteurs (F130) : ce que douze industries ont fait en récession. */
export default function IndustryRecessions() {
  const query = useMarketsIndustryRecessions();
  const [windowKey, setWindowKey] = useState('full');
  const view = useMemo(
    () => industryRecessionsView(query.data, windowKey, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, windowKey, query.isLoading, query.isError]
  );

  return (
    <section className="rounded-card border border-border bg-bg-card p-4 space-y-3" aria-label="Douze industries pendant les récessions">
      <h3 className="text-sm font-semibold text-text-primary">Douze industries pendant les récessions américaines</h3>
      {view.state === 'pending' && <LoadingSkeleton className="h-64" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">Ce tableau n’a pas pu être chargé. Le reste de la page n’est pas concerné.</p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune donnée servie.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      )}
      {view.state === 'ready' && (
        <>
          <p className="text-xs text-text-secondary">
            {view.recessionCount} récessions. Chaque chiffre est l’écart avec le marché, en points de pourcentage : la somme
            des écarts mois par mois, pas un rendement composé. Le second calcul retire en plus la sensibilité habituelle de
            l’industrie au marché. Ce ne sont pas les onze secteurs de la carte ci-dessus.
          </p>
          <p className="text-xs text-text-secondary">
            Description du passé, pas une prévision : les dates de récession sont fixées après coup, personne ne les
            connaissait le mois même.
          </p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Fenêtre mesurée">
            {Object.entries(WINDOW_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={key === windowKey}
                onClick={() => setWindowKey(key)}
                className={`px-2 py-0.5 text-xs rounded-card border ${
                  key === windowKey ? 'border-text-secondary text-text-primary' : 'border-border text-text-secondary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Table view={view} />
          <Chance view={view} />
          {view.notMeasured.length > 0 && (
            <p className="text-xxs text-text-tertiary">
              Non mesurées : {view.notMeasured.map((n) => `${n.month} (${n.reason})`).join(' ; ')}.
            </p>
          )}
          <Sources view={view} />
        </>
      )}
    </section>
  );
}
