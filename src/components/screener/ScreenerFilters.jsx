import { RotateCcw } from 'lucide-react';
import { micLabel } from './venues';

const SELECT_CLASS =
  'w-full bg-bg-card border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'text-text-primary hover:border-border-hover focus:outline-none ' +
  'focus:border-semantic-info transition-colors';

function Field({ label, value, onChange, children }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
        {label}
      </span>
      <select
        className={SELECT_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </label>
  );
}

export default function ScreenerFilters({
  options,
  filters,
  onChange,
  onReset,
  hasActiveFilters,
}) {
  const sectors = options?.sector ?? [];
  const industries = options?.industry ?? [];
  const countries = options?.country ?? [];
  const marketCaps = options?.market_cap ?? [];
  const mics = options?.mic ?? [];

  // Les places sont triées sur le libellé affiché, pas sur le code : un
  // utilisateur cherche « Francfort », pas « XFRA ».
  const sortedMics = [...mics].sort((a, b) =>
    micLabel(a).localeCompare(micLabel(b), 'fr')
  );

  const set = (key) => (value) => onChange({ ...filters, [key]: value });

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <Field label="Secteur" value={filters.sector} onChange={set('sector')}>
          <option value="">Tous les secteurs</option>
          {sectors.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Field>

        <Field
          label="Industrie"
          value={filters.industry}
          onChange={set('industry')}
        >
          <option value="">Toutes les industries</option>
          {industries.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Field>

        <Field label="Pays" value={filters.country} onChange={set('country')}>
          <option value="">États-Unis (défaut)</option>
          <option value="all">Tous les pays</option>
          {countries.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Field>

        <Field
          label="Place de cotation"
          value={filters.mic}
          onChange={set('mic')}
        >
          <option value="">Places US (défaut)</option>
          <option value="all">Toutes les places</option>
          {sortedMics.map((item) => (
            <option key={item} value={item}>
              {micLabel(item)}
            </option>
          ))}
        </Field>

        <Field
          label="Capitalisation"
          value={filters.market_cap}
          onChange={set('market_cap')}
        >
          <option value="">Toutes les tailles</option>
          {marketCaps.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Field>
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end mt-3">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors"
          >
            <RotateCcw size={12} strokeWidth={1.5} />
            Réinitialiser les filtres
          </button>
        </div>
      )}
    </div>
  );
}
