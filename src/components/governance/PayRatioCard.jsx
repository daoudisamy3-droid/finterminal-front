import { AlertTriangle } from 'lucide-react';
import { formatLargeNumber, formatNumber } from '../../utils/format';
import { DEGRADED_REASON_LABELS, MEDIAN_REASON_LABELS } from './labels';

// Montants toujours en dollars : la gate back est US-only et les proxies SEC
// sont libellés en USD. Passer par `profile.currency` afficherait « € » sur
// une rémunération en dollars — un mensonge, pas une amélioration.
const CURRENCY = '$';

function Amount({ label, value, fallbackNote }) {
  return (
    <div className="min-w-0">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
        {label}
      </div>
      <div
        className={`font-mono font-tabular text-base ${
          value === null || value === undefined
            ? 'text-text-tertiary'
            : 'text-text-primary'
        }`}
      >
        {value === null || value === undefined
          ? '—'
          : formatLargeNumber(value, CURRENCY)}
      </div>
      {fallbackNote && (
        <div className="text-xxs text-text-tertiary mt-1 leading-snug">
          {fallbackNote}
        </div>
      )}
    </div>
  );
}

export default function PayRatioCard({ payRatio }) {
  const ratio = payRatio?.ratio ?? null;
  const ceo = payRatio?.ceoCompensation ?? null;
  const median = payRatio?.medianEmployeeCompensation ?? null;
  const degradedReason = payRatio?.degradedReason ?? null;
  // Tri-état : seul `false` est une incohérence. `null` veut dire que le back
  // n'a pas pu recouper — ce n'est pas une accusation.
  const inconsistent = payRatio?.consistent === false;

  const degradedLabel = degradedReason
    ? DEGRADED_REASON_LABELS[degradedReason] ?? null
    : null;

  const medianLabel =
    MEDIAN_REASON_LABELS[payRatio?.medianUnavailableReason] ?? null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Pay ratio
          </div>
          <div
            className={`font-mono font-tabular leading-none ${
              ratio === null ? 'text-text-tertiary text-3xl' : 'text-text-primary text-5xl'
            }`}
          >
            {ratio === null ? '—' : `${formatNumber(ratio, 0)}×`}
          </div>
          <p className="text-sm text-text-secondary mt-3 max-w-md leading-relaxed">
            Rémunération du dirigeant rapportée au salaire médian des employés.
          </p>
        </div>

        {inconsistent && (
          <span
            title="Le ratio publié ne recoupe pas les deux montants du même dépôt"
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-badge text-xxs font-semibold bg-bg-hover text-semantic-warning shrink-0"
          >
            <AlertTriangle size={11} />
            Incohérence dans le dépôt
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5 pt-4 border-t border-border">
        <Amount
          label="Rémunération du dirigeant"
          value={ceo}
          fallbackNote={ceo === null ? degradedLabel : null}
        />
        <Amount
          label="Salaire médian employé"
          value={median}
          fallbackNote={median === null ? medianLabel : null}
        />
      </div>
    </div>
  );
}
