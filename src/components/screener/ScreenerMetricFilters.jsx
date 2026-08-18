import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import { formatNumber } from '../../utils/format';
import {
  METRICS,
  METRIC_FILTER_GROUPS,
  METRIC_FILTER_PARAMS,
  PARAM_TO_METRIC,
  boundsHint,
} from './metricLabels';

const INPUT_CLASS =
  'w-full bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'font-mono font-tabular text-text-primary placeholder:text-text-disabled ' +
  'hover:border-border-hover focus:outline-none focus:border-semantic-info ' +
  'transition-colors';

function NumberField({ field, value, bounds, onChange }) {
  const meta = METRICS[field.metric];
  const hint = boundsHint(bounds);
  const suffix = meta?.unit === 'percent' ? '%' : null;

  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
        {field.label}
        {suffix && <span className="normal-case text-text-disabled"> ({suffix})</span>}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step="any"
        className={INPUT_CLASS}
        placeholder={field.placeholder}
        title={hint ?? undefined}
        value={value}
        onChange={(event) => onChange(field.param, event.target.value)}
      />
      {hint && (
        <span className="text-xxs text-text-disabled truncate" title={hint}>
          {hint}
        </span>
      )}
    </label>
  );
}

/**
 * Filtres financiers, repliés par défaut.
 *
 * Fermé au premier rendu à dessein : la page doit rester exactement celle
 * qu'elle était pour qui vient y faire une recherche sectorielle.
 */
export default function ScreenerMetricFilters({
  open,
  onToggle,
  values,
  bounds,
  onChange,
  onReset,
  activeCount,
  coverage,
}) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-bg-hover transition-colors"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          {open ? (
            <ChevronDown size={14} className="text-text-tertiary" />
          ) : (
            <ChevronRight size={14} className="text-text-tertiary" />
          )}
          Filtres financiers
        </span>
        <span className="flex items-center gap-3">
          {activeCount > 0 && (
            <span className="px-2 py-0.5 rounded-badge text-xxs font-semibold bg-bg-hover text-semantic-info">
              {activeCount} actif{activeCount > 1 ? 's' : ''}
            </span>
          )}
          <span className="text-xxs text-text-tertiary">
            ROE, marges, structure, croissance
          </span>
        </span>
      </button>

      {open && (
        <div className="border-t border-border p-4 space-y-4">
          {METRIC_FILTER_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="text-xxs uppercase tracking-wider text-text-secondary font-semibold mb-2">
                {group.title}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {group.fields.map((field) => (
                  <NumberField
                    key={field.param}
                    field={field}
                    value={values[field.param] ?? ''}
                    bounds={bounds?.[field.metric]}
                    onChange={onChange}
                  />
                ))}
              </div>
            </div>
          ))}

          {activeCount > 0 && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors"
              >
                <RotateCcw size={12} strokeWidth={1.5} />
                Réinitialiser les filtres financiers
              </button>
            </div>
          )}
        </div>
      )}

      {/* La sémantique des `null` expliquée à l'écran plutôt que subie.
          On nomme la métrique la MOINS couverte parmi les filtres actifs :
          c'est elle qui explique la chute du total, et c'est le seul levier
          sur lequel l'utilisateur peut agir.

          Pas de dénominateur ici. Le total de la réponse est le total APRÈS
          filtrage — « 4 278 des 226 sociétés » n'a aucun sens — et le nombre
          d'émetteurs couverts par le bulk n'est pas exposé par l'API. Un
          compte absolu est exact ; un ratio inventé ne le serait pas. */}
      {activeCount > 0 && coverage && (
        <p className="px-4 py-2 border-t border-border text-xxs text-text-tertiary leading-relaxed">
          Un filtre financier exclut les sociétés dont la donnée est absente —
          une valeur manquante n'est pas une valeur nulle. La donnée la moins
          répandue parmi vos filtres,{' '}
          <span className="text-text-secondary">
            {METRICS[coverage.metric]?.label ?? coverage.metric}
          </span>
          , n'est publiée que par {formatNumber(coverage.count, 0)} sociétés :
          c'est elle qui borne le résultat.
        </p>
      )}
    </div>
  );
}

export { METRIC_FILTER_PARAMS, PARAM_TO_METRIC };
