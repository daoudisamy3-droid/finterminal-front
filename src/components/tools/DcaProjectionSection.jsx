import { useState } from 'react';

import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useDcaProjection } from '../../hooks/useDcaProjection';
import {
  DCA_FAILED,
  DCA_IDLE,
  DCA_MALFORMED,
  DCA_PENDING,
  DCA_REFUSED,
  DCA_UNAVAILABLE,
  EMPTY_DCA_FORM,
  buildDcaParams,
  dcaProjectionView,
} from '../../utils/dcaProjection';
import { DCA_LABELS, DCA_STATES, DCA_TITLE, DCA_WHAT_IT_IS } from './dcaProjectionLabels';
import { GOAL_RATE_HELP } from './goalLabels';

/**
 * Fourchette d'un plan de versements (F18), sur
 * `GET /api/v1/portfolio/dca/projection` (back #427).
 *
 * Le formulaire envoie la saisie au clic ; l'écran montre ce que le serveur a
 * calculé, dans cet ordre : ce que c'est (hypothèse et composition servies),
 * la fourchette rejouée avec le versé et le chiffre sans aléa à côté, puis le
 * témoin normal et la sensibilité aux σ glissantes, qui disent combien la
 * fourchette dépend de la loi et de la période. Aucun montant recalculé ici.
 */
export default function DcaProjectionSection() {
  const [form, setForm] = useState(EMPTY_DCA_FORM);
  const [errors, setErrors] = useState([]);
  const [submitted, setSubmitted] = useState(null);
  const query = useDcaProjection(submitted);
  const view = dcaProjectionView(query.data, { ...query, idle: submitted === null });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-base font-semibold">{DCA_TITLE}</h2>
        <p className="text-sm text-text-secondary mt-2 border border-border rounded-card bg-bg-card p-3">{DCA_WHAT_IT_IS}</p>
      </header>

      <form
        className="bg-bg-card border border-border rounded-card p-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const { params, errors: errs } = buildDcaParams(form);
          setErrors(errs);
          if (params) setSubmitted(params);
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Taux annuel (%)" help={GOAL_RATE_HELP}>
            <input value={form.rate} onChange={set('rate')} inputMode="decimal" aria-label="Taux annuel en pour cent" className={INPUT} />
          </Field>
          <Field label="Versement mensuel (€)" help="En fin de mois. 0 si tu ne verses rien.">
            <input value={form.contribution} onChange={set('contribution')} inputMode="decimal" aria-label="Versement mensuel en euros" className={INPUT} />
          </Field>
          <Field label="Durée">
            <div className="flex gap-2">
              <input value={form.years} onChange={set('years')} inputMode="numeric" aria-label="Durée, années" placeholder="ans" className={INPUT} />
              <input value={form.months} onChange={set('months')} inputMode="numeric" aria-label="Durée, mois en plus" placeholder="mois" className={INPUT} />
            </div>
          </Field>
        </div>

        {errors.length > 0 && (
          <ul className="text-xs text-text-primary space-y-1 list-disc pl-4">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <button type="submit" className="border border-border rounded-btn px-4 py-2 text-sm hover:bg-bg-hover">
          Calculer la fourchette
        </button>
      </form>

      <Result view={view} />
    </section>
  );
}

const INPUT = 'w-full min-w-0 bg-bg border border-border rounded-btn px-3 py-2 text-sm font-mono font-tabular';

function Field({ label, help, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-text-secondary">{label}</span>
      {children}
      {help && <span className="block text-xxs text-text-tertiary">{help}</span>}
    </label>
  );
}

function Result({ view }) {
  if (view.state === DCA_IDLE) return <p className="text-xs text-text-tertiary">{DCA_STATES.idle}</p>;
  if (view.state === DCA_PENDING) return <LoadingSkeleton className="h-48" />;
  if (view.state === DCA_REFUSED) {
    return (
      <div className="border border-dashed border-border rounded-card p-4">
        <p className="text-sm font-semibold">{DCA_STATES.refused}</p>
        <ul className="mt-2 text-sm text-text-secondary space-y-1">
          {view.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (view.state === DCA_UNAVAILABLE) {
    return (
      <div className="border border-dashed border-border rounded-card p-4 text-sm">
        <p className="font-semibold">{DCA_STATES.unavailable}</p>
        {view.detail && <p className="mt-1 text-text-secondary">{view.detail}</p>}
      </div>
    );
  }
  if (view.state === DCA_FAILED) return <DataUnavailable reason={`${DCA_STATES.failed.title}. ${DCA_STATES.failed.detail}`} />;
  if (view.state === DCA_MALFORMED) return <DataUnavailable reason={`${DCA_STATES.malformed.title}. ${DCA_STATES.malformed.detail}`} />;

  return (
    <div className="space-y-4">
      <div className="text-sm border border-border rounded-card p-3 space-y-1">
        {view.hypothesis && <p>{capitalize(view.hypothesis)}.</p>}
        {view.composition && <p className="text-text-secondary">Composition : {view.composition}.</p>}
        <p className="text-xs text-text-tertiary">
          Portefeuille au {view.asOf}{view.lines !== null ? `, ${view.lines} lignes` : ''}
          {view.presentValueBasis ? ` — départ : ${view.presentValueBasis}.` : '.'}
        </p>
      </div>

      {view.band ? (
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-4">
          <div>
            <p className="text-xs text-text-secondary">{DCA_LABELS.band}</p>
            <p className="text-2xl font-mono font-tabular mt-1">
              {view.band.p10} et {view.band.p90}
            </p>
            <p className="text-sm text-text-secondary mt-1">
              {DCA_LABELS.p50} <span className="font-mono font-tabular text-text-primary">{view.band.p50}</span>
            </p>
          </div>
          {view.strip && <Strip strip={view.strip} />}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <Row k={DCA_LABELS.p10} v={view.band.p10} />
            <Row k={DCA_LABELS.p90} v={view.band.p90} />
            <Row k={DCA_LABELS.mean} v={view.band.mean} />
            <Row k={DCA_LABELS.below} v={view.band.below} />
            <Row k={DCA_LABELS.paidIn} v={view.paidIn} />
            <Row k={DCA_LABELS.goalFv} v={view.goalFv} />
          </dl>
        </div>
      ) : (
        <div className="bg-bg-card border border-dashed border-border rounded-card p-4 space-y-2 text-sm">
          <p className="font-semibold">Fourchette non servie</p>
          <p className="text-text-secondary">{view.reason}</p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            <Row k={DCA_LABELS.paidIn} v={view.paidIn} />
            <Row k={DCA_LABELS.goalFv} v={view.goalFv} />
          </dl>
        </div>
      )}

      {view.witness && (
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
          <p className="text-xs text-text-secondary">
            {DCA_LABELS.witness} ({view.witness.sigma} par an)
          </p>
          {view.lawNormal && <p className="text-xxs text-text-tertiary">{capitalize(view.lawNormal)}.</p>}
          <BandTable
            rows={[{ key: 'w', label: 'Témoin', ...view.witness }]}
            gapLabel={DCA_LABELS.witnessGap}
          />
        </div>
      )}

      {view.sensitivity && view.sensitivity.rows.length > 0 && (
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
          <p className="text-xs text-text-secondary">{DCA_LABELS.sensitivity}</p>
          <p className="text-xxs text-text-tertiary">
            Volatilité recalculée sur des fenêtres glissantes de {view.sensitivity.rolling ?? '—'} séances ({view.sensitivity.windows ?? '—'} fenêtres) ;
            le témoin est refait à la plus basse et à la plus haute, chacune avec sa période.
          </p>
          <BandTable rows={view.sensitivity.rows} gapLabel={DCA_LABELS.sensitivityGap} withWindow />
        </div>
      )}

      <div className="text-xs text-text-secondary space-y-1 border border-border rounded-card p-3">
        <p>
          {DCA_LABELS.window} : du {view.window.first} au {view.window.last}, {view.window.sessions ?? '—'} séances,
          {' '}{view.window.blocks ?? '—'} blocs de {view.window.blockSessions ?? '—'} séances
          {view.window.minSessions !== null ? ` (seuil : ${view.window.minSessions} séances)` : ''} ; {view.draws} tirages, graine {view.seed ?? '—'}.
        </p>
        {view.lawReplay && <p>Fourchette servie : {view.lawReplay}.</p>}
        {view.notIncluded && <p>Non compris : {view.notIncluded.join(', ')}.</p>}
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer text-text-secondary">{DCA_LABELS.inputs}</summary>
        <dl className="mt-2 space-y-1">
          {view.inputs.map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="text-text-tertiary">{k}</dt>
              <dd className="font-mono font-tabular">{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border py-1">
      <dt className="text-text-secondary">{k}</dt>
      <dd className="font-mono font-tabular text-right">{v}</dd>
    </div>
  );
}

/** Bande p10–p90, médiane, versé et chiffre sans aléa : des positions, une seule teinte. */
function Strip({ strip }) {
  return (
    <div className="space-y-1">
      <div className="relative h-6" aria-hidden="true">
        <div className="absolute inset-y-2 left-0 right-0 border-t border-border" />
        <div
          className="absolute inset-y-1 bg-semantic-premium opacity-30 rounded-sm"
          style={{ left: `${strip.p10}%`, width: `${strip.p90 - strip.p10}%` }}
        />
        <div className="absolute inset-y-0 w-0.5 bg-semantic-premium" style={{ left: `${strip.p50}%` }} />
        <div className="absolute inset-y-0 border-l border-dashed border-text-secondary" style={{ left: `${strip.paidIn}%` }} />
        <div className="absolute inset-y-0 border-l border-dotted border-text-primary" style={{ left: `${strip.goalFv}%` }} />
      </div>
      <p className="text-xxs text-text-tertiary">
        Bande : 8 chemins sur 10 · trait plein : médiane · tirets : total versé · pointillés : calcul sans aléa.
      </p>
    </div>
  );
}

function BandTable({ rows, gapLabel, withWindow = false }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xxs text-text-tertiary text-left">
            <th className="font-normal py-1 pr-3" />
            {withWindow && <th className="font-normal py-1 pr-3">Période</th>}
            {withWindow && <th className="font-normal py-1 pr-3 text-right">Volatilité</th>}
            <th className="font-normal py-1 pr-3 text-right">p10</th>
            <th className="font-normal py-1 pr-3 text-right">Médiane</th>
            <th className="font-normal py-1 pr-3 text-right">p90</th>
            <th className="font-normal py-1 pr-3 text-right">Sous le versé</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-border align-top">
              <td className="py-1 pr-3 text-text-secondary">
                {r.label}
                <span className="block text-xxs text-text-tertiary">{gapLabel}</span>
              </td>
              {withWindow && <td className="py-1 pr-3 text-xs">{r.window}</td>}
              {withWindow && <td className="py-1 pr-3 text-right font-mono font-tabular">{r.sigma}</td>}
              {[[r.p10, r.gaps[0]], [r.p50, r.gaps[1]], [r.p90, r.gaps[2]], [r.below, r.belowGap]].map(([v, g], i) => (
                <td key={i} className="py-1 pr-3 text-right font-mono font-tabular whitespace-nowrap">
                  {v}
                  <span className="block text-xxs text-text-tertiary">{g}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
