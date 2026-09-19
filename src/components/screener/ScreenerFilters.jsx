import { RotateCcw } from 'lucide-react';
import { micLabel } from './venues';
import { formatNumber } from '../../utils/format';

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
  const mics = options?.mic ?? [];

  // Les places sont triées sur le libellé affiché, pas sur le code : un
  // utilisateur cherche « Francfort », pas « XFRA ».
  const sortedMics = [...mics].sort((a, b) =>
    micLabel(a).localeCompare(micLabel(b), 'fr')
  );

  const set = (key) => (value) => onChange({ ...filters, [key]: value });

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      {/* La CATÉGORIE de capitalisation n'est plus ici : elle a rejoint le
          montant, dans le panneau de découverte, parce que les deux répondent
          à la même question et que leur différence ne se comprend qu'en les
          voyant côte à côte. Elle n'a pas été SUPPRIMÉE — elle couvre des
          lignes que le montant ne couvrira jamais. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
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
      </div>

      {/* CE QUE CES DEUX LISTES COUVRENT, EN CHIFFRES SERVIS.
          Les deux filtres étaient déjà là, avec « Tous les pays » et « Toutes
          les places » ; ce qui manquait était leur TAILLE. Une liste déroulante
          ne dit pas d'elle-même qu'elle ouvre sur le monde, et l'univers est à
          73 % non américain. Les deux compteurs viennent de `/screener/options`
          et non d'une constante : le jour où l'univers est régénéré, ils
          suivent. `country` est le pays du SIÈGE, pas celui de la place — c'est
          le piège que le back nomme et n'a pas corrigé, et le taire ferait lire
          « japonaise » à une société japonaise cotée à New York. */}
      {(countries.length > 0 || mics.length > 0) && (
        <p className="text-xxs text-text-tertiary leading-relaxed mt-3">
          {countries.length > 0 && (
            <>
              <span className="font-mono font-tabular">
                {formatNumber(countries.length, 0)}
              </span>{' '}
              pays
            </>
          )}
          {countries.length > 0 && mics.length > 0 && ' et '}
          {mics.length > 0 && (
            <>
              <span className="font-mono font-tabular">{formatNumber(mics.length, 0)}</span>{' '}
              places de cotation
            </>
          )}{' '}
          sont atteignables. Le pays est celui du SIÈGE et non celui de la place : une société
          japonaise cotée à New York sort sous « Japan ».
        </p>
      )}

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
