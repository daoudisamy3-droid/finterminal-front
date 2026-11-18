import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import { formatNumber } from '../../utils/format';
import {
  DISCOVERY_METRICS,
  coverageHint,
  discoveryBoundsHint,
} from '../../utils/discovery';
import {
  DISCOVERY_FILTER_GROUPS,
  sicDivisionLabel,
} from './discoveryLabels';
import FamaFrenchFilter from './FamaFrenchFilter';

const INPUT_CLASS =
  'w-full bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'font-mono font-tabular text-text-primary placeholder:text-text-disabled ' +
  'hover:border-border-hover focus:outline-none focus:border-semantic-info ' +
  'transition-colors';

const SELECT_CLASS =
  'w-full bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'text-text-primary hover:border-border-hover focus:outline-none ' +
  'focus:border-semantic-info transition-colors';

function NumberField({ field, value, bounds, onChange }) {
  // `showBounds: false` sur un champ dont le back ne sert pas les bornes :
  // emprunter celles d'une colonne voisine afficherait une plage juste
  // rapportée à la mauvaise grandeur.
  const hint =
    field.showBounds === false
      ? null
      : discoveryBoundsHint(field.metric, bounds?.[field.metric]);
  const coverage = coverageHint(field.metric, bounds);

  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
        {field.label}
        {field.screenUnit && (
          <span className="normal-case text-text-disabled"> ({field.screenUnit})</span>
        )}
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
      {/* Deux indications, et elles ne disent PAS la même chose : la plage est
          ce que le critère peut valoir, la couverture est sur combien de
          lignes il existe. La seconde est celle qui explique un résultat
          vide. */}
      {hint && (
        <span className="text-xxs text-text-disabled truncate" title={hint}>
          {hint}
        </span>
      )}
      {coverage && (
        <span className="text-xxs text-text-disabled truncate" title={coverage}>
          {coverage}
        </span>
      )}
    </label>
  );
}

/**
 * Les filtres de DÉCOUVERTE — ceux qui rendent l'univers cherchable.
 *
 * Ouvert au premier rendu, contrairement aux filtres financiers : c'est la
 * capacité que ce panneau ajoute, et la garder repliée reviendrait à livrer
 * une fonctionnalité que personne ne trouve.
 */
export default function ScreenerDiscoveryFilters({
  open,
  onToggle,
  values,
  bounds,
  sicDivisions = [],
  onChange,
  onReset,
  activeCount,
  coverage,
  marketCapCategory,
  onMarketCapCategoryChange,
  marketCapCategories = [],
  ff48Available = false,
  ff48Options = [],
  ff48Source = null,
}) {
  const weakest = coverage?.weakest ?? null;
  const rows = coverage?.rows ?? [];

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
          Filtres de découverte
        </span>
        <span className="flex items-center gap-3">
          {activeCount > 0 && (
            <span className="px-2 py-0.5 rounded-badge text-xxs font-semibold bg-bg-hover text-semantic-info">
              {activeCount} actif{activeCount > 1 ? 's' : ''}
            </span>
          )}
          <span className="text-xxs text-text-tertiary hidden sm:inline">
            Capitalisation en montant, rendement, qualité, SIC, Fama-French
          </span>
        </span>
      </button>

      {open && (
        <div className="border-t border-border p-4 space-y-5">
          {/* Le montant ET la catégorie, côte à côte, avec la différence dite
              en une phrase. La catégorie n'est PAS retirée : elle couvre des
              lignes que le montant ne couvrira jamais — un émetteur sans dépôt
              XBRL n'a pas de nombre d'actions, donc pas de capitalisation
              calculable. */}
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-secondary font-semibold mb-2">
              Capitalisation — deux filtres, deux périmètres
            </div>
            <p className="text-xxs text-text-tertiary leading-relaxed mb-2">
              Le <span className="text-text-secondary">montant</span> est calculé
              (cours × actions × facteur de splits) et n’existe que pour les
              émetteurs qui déposent auprès de la SEC ; la{' '}
              <span className="text-text-secondary">catégorie</span> vient du
              jeu d’univers et couvre aussi les autres, mais elle ne publie
              aucune borne chiffrée — sur les lignes « Mid Cap » dont le montant
              est connu, 81 % seulement sont réellement entre 2 et 10 Md$.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {DISCOVERY_FILTER_GROUPS[0].fields.map((field) => (
                <NumberField
                  key={field.param}
                  field={field}
                  value={values[field.param] ?? ''}
                  bounds={bounds}
                  onChange={onChange}
                />
              ))}
              <label className="flex flex-col gap-1 min-w-0">
                <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
                  Catégorie
                </span>
                <select
                  className={SELECT_CLASS}
                  value={marketCapCategory}
                  onChange={(event) => onMarketCapCategoryChange(event.target.value)}
                >
                  <option value="">Toutes les tailles</option>
                  {marketCapCategories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <span className="text-xxs text-text-disabled">
                  étiquette du jeu d’univers
                </span>
              </label>
            </div>
          </div>

          {DISCOVERY_FILTER_GROUPS.slice(1).map((group) => (
            <div key={group.title}>
              <div className="text-xxs uppercase tracking-wider text-text-secondary font-semibold mb-2">
                {group.title}
              </div>
              {group.hint && (
                <p className="text-xxs text-text-tertiary leading-relaxed mb-2">
                  {group.hint}
                </p>
              )}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {group.fields.map((field) => (
                  <NumberField
                    key={field.param}
                    field={field}
                    value={values[field.param] ?? ''}
                    bounds={bounds}
                    onChange={onChange}
                  />
                ))}
              </div>
            </div>
          ))}

          {/* Le classement SIC de la SEC, à côté du secteur approximé — les
              deux sont servis côte à côte et aucun ne remplace l'autre. Le
              menu n'énumère QUE les divisions réellement présentes en base,
              avec leur effectif : proposer les dix du manuel offrirait des
              filtres que rien ne peut satisfaire. */}
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-secondary font-semibold mb-2">
              Classement SIC de la SEC
            </div>
            <p className="text-xxs text-text-tertiary leading-relaxed mb-2">
              Le secteur du filtre au-dessus est un GICS approximé par la
              communauté ; le SIC est le classement que la SEC applique
              elle-même au déposant. Les deux coexistent, aucun ne remplace
              l’autre.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 min-w-0">
                <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
                  Division SIC
                </span>
                <select
                  className={SELECT_CLASS}
                  value={values.sic_division ?? ''}
                  onChange={(event) => onChange('sic_division', event.target.value)}
                >
                  <option value="">Toutes les divisions</option>
                  {sicDivisions.map((division) => {
                    const label = sicDivisionLabel(division.letter);
                    return (
                      <option key={division.letter} value={division.letter}>
                        {label
                          ? `${label} (${formatNumber(division.count, 0)})`
                          : `${division.letter} (${formatNumber(division.count, 0)})`}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="flex flex-col gap-1 min-w-0">
                <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
                  Code SIC exact
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  step="1"
                  min="0"
                  max="9999"
                  className={INPUT_CLASS}
                  placeholder="7372"
                  value={values.sic ?? ''}
                  onChange={(event) => onChange('sic', event.target.value)}
                />
                <span className="text-xxs text-text-disabled">
                  quatre chiffres, tel que la SEC le publie
                </span>
              </label>
            </div>
          </div>

          <FamaFrenchFilter
            served={ff48Available}
            industries={ff48Options}
            source={ff48Source}
            value={values.ff48}
            onChange={onChange}
          />

          {activeCount > 0 && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors"
              >
                <RotateCcw size={12} strokeWidth={1.5} />
                Réinitialiser les filtres de découverte
              </button>
            </div>
          )}
        </div>
      )}

      {/* LA DOUBLE RESTRICTION, dite à l'écran plutôt que subie.
          Un filtre actif restreint deux fois : par son critère, et par sa
          couverture. Les couvertures vont de 3 904 émetteurs (capitalisation)
          à 890 (ROIC) — activer le ROIC seul retire 87 % de l'univers AVANT
          d'avoir comparé quoi que ce soit, et ce vide se lirait comme une
          rareté du critère.

          Pas de dénominateur : le `total` de la réponse est le total APRÈS
          filtrage, et l'effectif de l'univers de base n'est pas exposé par
          l'API. Un compte absolu est exact ; un ratio inventé ne le serait
          pas. */}
      {activeCount > 0 && rows.length > 0 && (
        <div className="px-4 py-2.5 border-t border-border space-y-1.5">
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Chaque filtre actif restreint <span className="text-text-secondary">deux fois</span> :
            par son critère, et par le nombre d’émetteurs chez qui la donnée
            existe — une valeur absente n’est pas une valeur nulle, et elle est
            écartée par les deux bornes.
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {rows.map((row) => (
              <li
                key={row.metric}
                className={`text-xxs font-mono font-tabular ${
                  weakest && row.metric === weakest.metric
                    ? 'text-text-secondary'
                    : 'text-text-disabled'
                }`}
              >
                {row.label} : {formatNumber(row.count, 0)}
                {weakest && row.metric === weakest.metric && rows.length > 1 && (
                  <span className="font-sans"> — c’est elle qui borne</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export { DISCOVERY_METRICS };
