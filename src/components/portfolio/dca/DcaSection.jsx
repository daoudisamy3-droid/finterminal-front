import { useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../../ui';
import { useDcaTargetMutation, usePortfolioDca } from '../../../hooks/usePortfolioDca';
import {
  backValidationMessages,
  dcaView,
  setAtLabel,
  validateDcaTarget,
} from '../../../utils/portfolioDca';

/**
 * Portefeuille › DCA — l'objectif de versement mensuel, puis les mois.
 *
 * Sur `GET /portfolio/dca` et `PUT /portfolio/dca/target` (F2-c). Un constat,
 * jamais un conseil : les statuts sont descriptifs, sans couleur de réussite
 * ni d'échec, et l'écart est le montant SERVI, signé. Retiré et apport net
 * (F32) sont montrés à côté, hors du jugement du mois.
 */
export default function DcaSection() {
  const query = usePortfolioDca();
  const view = dcaView(query.data, query);

  if (view.state === 'loading') return <LoadingSkeleton className="h-48" />;
  if (view.state === 'failed') return <DataUnavailable reason="Impossible de charger les versements" />;
  if (view.state === 'malformed') return <DataUnavailable reason="Réponse des versements illisible" />;

  return (
    <div className="space-y-4" data-testid="dca-section">
      <TargetCard view={view} />
      {view.state === 'no_deposit' ? (
        <p className="text-sm text-text-secondary">{view.reason}</p>
      ) : (
        <MonthsTable view={view} />
      )}
    </div>
  );
}

function TargetCard({ view }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(null);
  const open = editing || !view.target;
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 max-w-2xl" data-testid="dca-target">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">Objectif de versement mensuel</div>
      {view.target ? (
        <div className="space-y-1">
          <div className="font-mono font-tabular text-lg text-text-primary">
            {view.target.max ? `${view.target.min} à ${view.target.max} par mois` : `au moins ${view.target.min} par mois`}
          </div>
          {!view.target.max && (
            <div className="text-xs text-text-secondary">
              Sans plafond : aucun mois ne peut être « au-dessus de l’objectif ».
            </div>
          )}
          {view.target.setAt && (
            <div className="text-xxs text-text-tertiary">Dernière saisie le {view.target.setAt}</div>
          )}
        </div>
      ) : (
        <div className="text-sm text-text-secondary">Aucun objectif défini.</div>
      )}
      {saved && <div className="mt-2 text-xs text-text-primary" role="status">{saved}</div>}
      {open ? (
        <TargetForm
          initial={view.target}
          onCancel={view.target ? () => setEditing(false) : null}
          onSaved={(target) => {
            setEditing(false);
            const when = setAtLabel(target?.set_at);
            setSaved(when ? `Objectif enregistré le ${when}.` : 'Objectif enregistré.');
          }}
        />
      ) : (
        <button
          type="button"
          className="mt-3 text-xs px-2 py-1 border border-border rounded-badge text-text-secondary hover:bg-bg-hover"
          onClick={() => { setSaved(null); setEditing(true); }}
        >
          Modifier l’objectif
        </button>
      )}
    </div>
  );
}

function TargetForm({ initial, onCancel, onSaved }) {
  const mutation = useDcaTargetMutation();
  const [min, setMin] = useState(initial?.minRaw != null ? String(initial.minRaw).replace('.', ',') : '');
  const [max, setMax] = useState(initial?.maxRaw != null ? String(initial.maxRaw).replace('.', ',') : '');
  const [errors, setErrors] = useState({});

  const submit = (e) => {
    e.preventDefault();
    const { body, errors: found } = validateDcaTarget(min, max);
    setErrors(found);
    if (!body) return;
    mutation.mutate(body, { onSuccess: (target) => onSaved(target) });
  };
  const refused = mutation.isError ? backValidationMessages(mutation.error) : null;

  return (
    <form className="mt-3 space-y-2" onSubmit={submit} noValidate>
      <div className="flex flex-wrap gap-3">
        <Field id="dca-min" label="Minimum par mois (€)" value={min} onChange={setMin} error={errors.min_eur} />
        <Field id="dca-max" label="Plafond par mois (€, facultatif)" value={max} onChange={setMax} error={errors.max_eur} />
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="text-xs px-3 py-1 border border-border rounded-badge text-text-primary hover:bg-bg-hover disabled:opacity-50"
        >
          {mutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-xs px-3 py-1 text-text-tertiary hover:text-text-secondary">
            Annuler
          </button>
        )}
      </div>
      {mutation.isError && (
        <div className="text-xs text-text-primary" role="alert">
          {refused
            ? refused.map((line) => <div key={line}>Refusé par le serveur : {line}</div>)
            : 'L’enregistrement a échoué : le serveur n’a pas répondu. L’objectif n’a pas changé.'}
        </div>
      )}
    </form>
  );
}

function Field({ id, label, value, onChange, error }) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-xxs text-text-tertiary">
      {label}
      <input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-40 bg-bg-hover border border-border rounded-badge px-2 py-1 font-mono text-sm text-text-primary"
        aria-invalid={error ? 'true' : undefined}
      />
      {error && <span className="text-xs text-text-primary">{error}</span>}
    </label>
  );
}

function MonthsTable({ view }) {
  const c = view.coverage;
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3" data-testid="dca-months">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">Versements par mois</div>
      {view.noTarget && <p className="text-xs text-text-secondary">{view.reason}</p>}
      <p className="text-xs text-text-secondary">
        Depuis le premier versement enregistré, le {c.firstDeposit} ({c.monthsServed} mois).
        {c.incomplete && (
          <> {c.completeness} {c.earlyCount} achat{c.earlyCount > 1 ? 's' : ''} avant cette date
            {c.earlyEur ? ` (${c.earlyEur})` : ''}.</>
        )}
      </p>
      <p className="text-xs text-text-secondary">
        Apport net : versé moins retiré. L’écart et la situation portent sur les versements seuls.
        Une ligne saisie comme « Change » n’entre d’aucun côté ; un change saisi comme un retrait y compte.
        {c.withdrawalsBefore > 0 && (
          <> {c.withdrawalsBefore} retrait{c.withdrawalsBefore > 1 ? 's' : ''} antérieur
            {c.withdrawalsBefore > 1 ? 's' : ''} au premier mois, sans ligne ici.</>
        )}
      </p>
      {view.fxNote && <p className="text-xxs text-text-tertiary">Change : {view.fxNote}.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xxs uppercase tracking-wider text-text-tertiary text-left">
              <th className="py-1 pr-4 font-medium">Mois</th>
              <th className="py-1 pr-4 font-medium text-right">Versé</th>
              <th className="py-1 pr-4 font-medium text-right">Retiré</th>
              <th className="py-1 pr-4 font-medium text-right">Apport net</th>
              <th className="py-1 pr-4 font-medium text-right">Écart à l’objectif</th>
              <th className="py-1 pr-4 font-medium">Situation</th>
              <th className="py-1 font-medium">Détail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {view.months.map((m) => (
              <tr key={m.key} className="align-top">
                <td className="py-1.5 pr-4 text-text-primary">{m.month}</td>
                <td className="py-1.5 pr-4 text-right font-mono font-tabular text-text-primary">{m.deposited}</td>
                <td className="py-1.5 pr-4 text-right font-mono font-tabular text-text-secondary">{m.withdrawn}</td>
                <td className="py-1.5 pr-4 text-right font-mono font-tabular text-text-primary">{m.net}</td>
                <td className="py-1.5 pr-4 text-right font-mono font-tabular text-text-secondary">
                  {m.gap ?? <span className="font-sans text-xs text-text-tertiary">— {m.gapReason}</span>}
                </td>
                <td className="py-1.5 pr-4 text-text-secondary">
                  {m.status ?? '—'}
                  {m.inProgress && <div className="text-xxs text-text-tertiary">le mois n’est pas fini</div>}
                </td>
                <td className="py-1.5 text-xxs text-text-tertiary">
                  {m.deposits.length === 0
                    ? 'aucun versement'
                    : m.deposits.map((d) => (
                      <div key={d.id ?? d.date} className="font-mono">
                        {d.date} · {d.native}{d.rate ? ` × ${d.rate}` : ''} → {d.eur}
                      </div>
                    ))}
                  {m.withdrawals.map((d) => (
                    <div key={d.id ?? d.date} className="font-mono">
                      retrait {d.date} · {d.native}{d.rate ? ` × ${d.rate}` : ''} → {d.eur}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
