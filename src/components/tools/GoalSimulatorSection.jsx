import { useState } from 'react';

import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useGoalSimulation } from '../../hooks/useGoalSimulation';
import {
  EMPTY_GOAL_FORM,
  GOAL_FAILED,
  GOAL_IDLE,
  GOAL_MALFORMED,
  GOAL_PENDING,
  GOAL_REFUSED,
  GOAL_SOLVES,
  GOAL_TIMINGS,
  buildGoalParams,
  goalView,
} from '../../utils/goalSimulator';
import {
  GOAL_RATE_HELP,
  GOAL_RESULT_LABELS,
  GOAL_STATES,
  GOAL_TITLE,
  GOAL_WHAT_IT_IS,
} from './goalLabels';

/**
 * Simulateur d'objectif (R64-2), sur `GET /api/v1/goal/simulate` (back #394).
 *
 * Le formulaire ne calcule rien : il envoie la saisie au clic, et l'écran
 * montre ce que le serveur a calculé — au taux effectif saisi d'abord, le
 * témoin à `taux/12` à côté avec son écart, les phrases de méthode servies
 * telles quelles. Aucun taux par défaut, aucun montant recalculé ici.
 */
export default function GoalSimulatorSection() {
  const [form, setForm] = useState(EMPTY_GOAL_FORM);
  const [errors, setErrors] = useState([]);
  const [submitted, setSubmitted] = useState(null);
  const query = useGoalSimulation(submitted);
  const view = goalView(query.data, { ...query, idle: submitted === null });

  const solve = GOAL_SOLVES.find((s) => s.key === form.solve);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-base font-semibold">{GOAL_TITLE}</h2>
        <p className="text-sm text-text-secondary mt-2 border border-border rounded-card bg-bg-card p-3">{GOAL_WHAT_IT_IS}</p>
      </header>

      <form
        className="bg-bg-card border border-border rounded-card p-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const { params, errors: errs } = buildGoalParams(form);
          setErrors(errs);
          if (params) setSubmitted(params);
        }}
      >
        <fieldset className="flex flex-wrap gap-2">
          <legend className="text-xs text-text-secondary mb-2">Ce que tu cherches</legend>
          {GOAL_SOLVES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setForm((f) => ({ ...f, solve: s.key }))}
              aria-pressed={form.solve === s.key}
              className={`shrink-0 border rounded-btn px-3 py-1.5 text-sm ${
                form.solve === s.key ? 'border-semantic-premium text-text-primary bg-bg-hover' : 'border-border text-text-secondary hover:bg-bg-hover'
              }`}
            >
              {s.label}
            </button>
          ))}
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Taux annuel (%)" help={GOAL_RATE_HELP}>
            <input value={form.rate} onChange={set('rate')} inputMode="decimal" aria-label="Taux annuel en pour cent" className={INPUT} />
          </Field>
          <Field label="Montant de départ (€)" help="Vide = 0 €.">
            <input value={form.present} onChange={set('present')} inputMode="decimal" aria-label="Montant de départ en euros" className={INPUT} />
          </Field>
          {solve.needs.includes('contribution') && (
            <Field label="Versement mensuel (€)">
              <input value={form.contribution} onChange={set('contribution')} inputMode="decimal" aria-label="Versement mensuel en euros" className={INPUT} />
            </Field>
          )}
          {solve.needs.includes('target') && (
            <Field label="Objectif (€)">
              <input value={form.target} onChange={set('target')} inputMode="decimal" aria-label="Objectif en euros" className={INPUT} />
            </Field>
          )}
          {solve.needs.includes('duration') && (
            <Field label="Durée">
              <div className="flex gap-2">
                <input value={form.years} onChange={set('years')} inputMode="numeric" aria-label="Durée, années" placeholder="ans" className={INPUT} />
                <input value={form.months} onChange={set('months')} inputMode="numeric" aria-label="Durée, mois en plus" placeholder="mois" className={INPUT} />
              </div>
            </Field>
          )}
          <Field label="Versement">
            <select value={form.timing} onChange={set('timing')} aria-label="Moment du versement" className={INPUT}>
              {GOAL_TIMINGS.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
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
          Calculer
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
  if (view.state === GOAL_IDLE) return <p className="text-xs text-text-tertiary">{GOAL_STATES.idle}</p>;
  if (view.state === GOAL_PENDING) return <LoadingSkeleton className="h-40" />;
  if (view.state === GOAL_REFUSED) {
    return (
      <div className="border border-dashed border-border rounded-card p-4">
        <p className="text-sm font-semibold">{GOAL_STATES.refused}</p>
        <ul className="mt-2 text-sm text-text-secondary space-y-1">
          {view.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (view.state === GOAL_FAILED) return <DataUnavailable reason={`${GOAL_STATES.failed.title}. ${GOAL_STATES.failed.detail}`} />;
  if (view.state === GOAL_MALFORMED) return <DataUnavailable reason={`${GOAL_STATES.malformed.title}. ${GOAL_STATES.malformed.detail}`} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-bg-card border border-border rounded-card p-4">
          <p className="text-xs text-text-secondary">{view.solveLabel} — {GOAL_RESULT_LABELS.effective}</p>
          {view.effective !== null ? (
            <p className="text-2xl font-mono font-tabular mt-1">{view.effective}</p>
          ) : (
            <p className="text-sm mt-1">{view.reason ?? '—'}</p>
          )}
          <p className="text-xxs text-text-tertiary mt-2">
            {GOAL_RESULT_LABELS.monthlyRate} : <span className="font-mono">{view.effectiveRate}</span>
          </p>
        </div>
        <div className="bg-bg-card border border-border rounded-card p-4">
          <p className="text-xs text-text-secondary">{GOAL_RESULT_LABELS.witness}</p>
          {view.witness !== null ? (
            <p className="text-lg font-mono font-tabular mt-1 text-text-secondary">{view.witness}</p>
          ) : (
            <p className="text-sm mt-1 text-text-secondary">{view.witnessReason ?? '—'}</p>
          )}
          <p className="text-xxs text-text-tertiary mt-2">
            {GOAL_RESULT_LABELS.monthlyRate} : <span className="font-mono">{view.witnessRate}</span>
          </p>
        </div>
        <div className="bg-bg-card border border-border rounded-card p-4">
          <p className="text-xs text-text-secondary">{GOAL_RESULT_LABELS.gap}</p>
          <p className="text-lg font-mono font-tabular mt-1">{view.gap}</p>
        </div>
      </div>

      {view.notice && <p className="text-sm border border-border rounded-card p-3">{view.notice}</p>}

      {view.details.length > 0 && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
          {view.details.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-border py-1">
              <dt className="text-text-secondary">{k}</dt>
              <dd className="font-mono font-tabular">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="text-xs text-text-secondary space-y-1 border border-border rounded-card p-3">
        {view.conventionEffective && <p>Calcul : {view.conventionEffective}.</p>}
        {view.conventionWitness && <p>Témoin : {view.conventionWitness}.</p>}
        {view.notIncluded && <p>Non compris : {view.notIncluded.join(', ')}.</p>}
        {view.hypothesis && <p>{view.hypothesis.charAt(0).toUpperCase() + view.hypothesis.slice(1)}.</p>}
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer text-text-secondary">{GOAL_RESULT_LABELS.inputs}</summary>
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
