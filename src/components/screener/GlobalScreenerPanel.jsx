import { useMemo, useState } from 'react';
import { Globe2, RotateCcw, SearchX, Ban } from 'lucide-react';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../ui';
import GlobalScreenerTable from './GlobalScreenerTable';
import YearRangeLine from '../prices/YearRangeLine';
import {
  useGlobalScreener,
  useGlobalScreenerOptions,
} from '../../hooks/useGlobalScreener';
import {
  SCOPE_FIELDS,
  SCOPE_FIELD_LABELS,
  contractView,
  coverageView,
  deadValuesLine,
  filtersAppliedView,
  itemsView,
  optionsView,
  paginationView,
  refusalView,
  refusedGroups,
  scopeView,
  unavailableView,
  zeroView,
} from '../../utils/globalScreener';
import {
  BANK_COVERAGE_MEASURE,
  CRITERION_VALUES_HEADING,
  SORT_LABELS,
  sortLabel,
} from './globalScreenerLabels';
import { formatNumber } from '../../utils/format';
import ActivityExclusionBlock from './ActivityExclusionBlock';
import {
  activityExclusionView,
  exclusionPaginationLine,
} from '../../utils/activityExclusion';
import {
  EXCLUSION_CONTROL_HINT,
  EXCLUSION_CONTROL_LABEL,
  METHODOLOGY_CHOICES,
  methodologyLabel,
} from './activityExclusionLabels';

/**
 * PRÉSÉLECTION MONDIALE — l'écran de `/api/v1/screener/global`.
 *
 * POURQUOI CET ÉCRAN EXISTE, mesuré côté back : notre propre base ne peut
 * poser une borne financière que sur une poignée de lignes hors États-Unis,
 * là où cette source en rend des dizaines de milliers avec une dette
 * nette/EBITDA. C'est l'outil du cap « décider sur les marchés où je n'ai pas
 * encore investi ».
 *
 * CE QU'IL NE FAIT PAS, ET AUCUN DE CES REFUS N'EST UN OUBLI :
 *
 * 1. **Il ne dessine aucune colonne de critère.** La source ne rend aucune
 *    valeur de critère et ne le fera pas (`criterion_values_served` vaut
 *    `false` sur chaque réponse, la clé `fields` du corps POST étant ignorée).
 *    Les critères sont des contrôles de FILTRE, et ce qui revient à l'écran est
 *    `filters_applied` — « voilà ce que j'ai demandé ». La phrase qui le dit est
 *    construite depuis `criterion_values_reason`, jamais écrite en dur : le
 *    jour où la source servirait les valeurs, l'écran changerait tout seul.
 * 2. **Il ne propose aucune borne monétaire.** Pas de plancher de
 *    capitalisation : les montants sont dans la devise de l'émetteur, un même
 *    nombre valant une unité de dollar, de yen ou de réal selon la ligne. Les
 *    dix-neuf bornes refusées sont affichées AVEC leur raison, parce qu'un
 *    refus qu'on ne lit nulle part se lit comme une fonction manquante.
 * 3. **Il ne classe rien.** Aucun score composite, aucun mot de jugement,
 *    aucune couleur sémantique, aucune flèche. Un screener présélectionne.
 *
 * ET LE CHIFFRE : tout ce qui s'affiche est construit depuis la donnée servie.
 * La SEULE phrase qui porte des nombres écrits à la main est
 * `BANK_COVERAGE_MEASURE`, et chacun des siens est littéralement dans
 * `docs/phase0/global-screener.md` §5.4 de la branche back.
 */

/** Les deux champs de tri qui n'ont PAS de colonne — et c'est dit à l'écran. */
const SORT_WITHOUT_COLUMN = new Set(['net_debt_to_ebitda', 'roe']);

const EMPTY_SCOPE = { region: '', exchange: '', sector: '', industry: '' };

const SELECT_CLASS =
  'w-full h-8 bg-bg border border-border rounded-badge px-2 text-xs text-text-primary focus:outline-none focus:border-semantic-premium';

const LABEL_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium';

/** Un déroulant de périmètre. Les valeurs MORTES y sont, désactivées. */
function ScopeSelect({ field, choices, value, onChange }) {
  const live = choices.filter((choice) => !choice.dead);
  const dead = choices.filter((choice) => choice.dead);
  return (
    <label className="block space-y-1">
      <span className={LABEL_CLASS}>{SCOPE_FIELD_LABELS[field]}</span>
      <select
        value={value}
        onChange={(event) => onChange(field, event.target.value)}
        className={SELECT_CLASS}
      >
        <option value="">Tous</option>
        {live.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
        {dead.length > 0 && (
          <optgroup label="Déclarées par la bibliothèque, muettes chez la source">
            {dead.map((choice) => (
              <option key={choice.value} value={choice.value} disabled>
                {choice.label}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}

/**
 * LA BARRE DE COUVERTURE D'UN CRITÈRE.
 *
 * Même grammaire que la barre du sous-onglet Benchmark : la part SERVIE est
 * pleine, la part manquante est HACHURÉE depuis `currentColor`. Une hachure
 * est une absence, pas une donnée — et elle est impossible à contourner, ce
 * qui est exactement le point.
 */
function CoverageBar({ row }) {
  if (row.barPct === null) return null;
  return (
    <div className="h-1.5 w-full rounded-full bg-bg overflow-hidden flex">
      <div
        className="h-full bg-semantic-premium"
        style={{ width: `${row.barPct * 100}%` }}
      />
      <div
        className="h-full flex-1 text-text-tertiary"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, currentColor 0, currentColor 1px, transparent 1px, transparent 4px)',
        }}
      />
    </div>
  );
}

export default function GlobalScreenerPanel() {
  const [scope, setScope] = useState(EMPTY_SCOPE);
  const [bounds, setBounds] = useState({});
  const [criteriaOpen, setCriteriaOpen] = useState(true);
  const [sorting, setSorting] = useState({ sort: 'market_cap', order: 'desc' });
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(50);
  // F175 : '' = case décochée ; sinon la méthodologie envoyée en
  // `exclude_activities`. Le plafond de page avec la case (100) n'est PAS
  // recopié ici : le back le refuse en 422 avec sa raison, que l'écran rend.
  const [excludeActivities, setExcludeActivities] = useState('');

  const { data: rawOptions } = useGlobalScreenerOptions();
  const options = useMemo(() => optionsView(rawOptions), [rawOptions]);

  const hasScope = Boolean(scope.region || scope.exchange);

  const params = useMemo(() => {
    const next = {};
    SCOPE_FIELDS.forEach((field) => {
      if (scope[field]) next[field] = scope[field];
    });
    // Une chaîne vide n'est pas une borne de 0 : elle ne part pas. Le back
    // refuse en 422 tout paramètre qu'il ne connaît pas, donc un champ vide
    // envoyé serait un refus, pas un filtre neutre.
    Object.entries(bounds).forEach(([name, value]) => {
      if (value !== '' && value !== null && value !== undefined) next[name] = value;
    });
    next.sort = sorting.sort;
    next.order = sorting.order;
    next.limit = limit;
    if (offset > 0) next.offset = offset;
    if (excludeActivities) next.exclude_activities = excludeActivities;
    return next;
  }, [scope, bounds, sorting, limit, offset, excludeActivities]);

  const { data, isLoading, isError, isFetching } = useGlobalScreener(params);

  const refusal = useMemo(() => refusalView(data), [data]);
  const payload = refusal.refused ? null : data;
  const contract = useMemo(() => contractView(payload), [payload]);
  const unavailable = useMemo(() => unavailableView(payload), [payload]);
  const scopeInfo = useMemo(() => scopeView(payload), [payload]);
  const applied = useMemo(
    () => filtersAppliedView(payload, options.criteria),
    [payload, options.criteria]
  );
  const coverage = useMemo(
    () => coverageView(payload, options.criteria),
    [payload, options.criteria]
  );
  const items = useMemo(() => itemsView(payload), [payload]);
  const zero = useMemo(() => zeroView(payload), [payload]);
  const pagination = useMemo(() => paginationView(payload), [payload]);
  const exclusion = useMemo(() => activityExclusionView(payload), [payload]);
  const exclusionLine = useMemo(() => exclusionPaginationLine(payload), [payload]);
  const deadLine = useMemo(() => deadValuesLine(options), [options]);
  const refused = useMemo(() => refusedGroups(options), [options]);

  const activeBounds = Object.entries(bounds).filter(([, value]) => value !== '');

  const handleScope = (field, value) => {
    setScope((current) => ({ ...current, [field]: value }));
    setOffset(0);
  };

  const handleBound = (name, value) => {
    setBounds((current) => ({ ...current, [name]: value }));
    setOffset(0);
  };

  const clearBounds = () => {
    setBounds({});
    setOffset(0);
  };

  // Le pied de page : la ligne de pagination (celle des lignes de la SOURCE
  // quand la case est cochée) et les deux boutons. Il reste là quand la case a
  // retiré toute la page, sinon on ne pourrait plus passer à la suivante.
  const pageFooter = (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <p className="text-xxs text-text-tertiary">
        {exclusionLine ?? pagination.line}
        {items.subUnitQuotes > 0 &&
          ` · ${formatNumber(items.subUnitQuotes, 0)} ligne(s) cotée(s) en sous-unité, dont la capitalisation porte l’unité majeure mesurée`}
        {items.unmeasuredCapUnits > 0 &&
          ` · ${formatNumber(items.unmeasuredCapUnits, 0)} ligne(s) dont l’unité de capitalisation est reprise de la devise de cotation, non mesurée`}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!pagination.hasPrevious}
          onClick={() => setOffset((current) => Math.max(0, current - limit))}
          className="px-2 py-1 rounded-badge text-xxs text-text-secondary border border-border disabled:opacity-40"
        >
          Précédent
        </button>
        <button
          type="button"
          disabled={!pagination.hasNext}
          onClick={() => setOffset((current) => current + limit)}
          className="px-2 py-1 rounded-badge text-xxs text-text-secondary border border-border disabled:opacity-40"
        >
          Suivant
        </button>
      </div>
    </div>
  );

  const handleSort = (field) => {
    setSorting((current) =>
      current.sort === field
        ? { sort: field, order: current.order === 'desc' ? 'asc' : 'desc' }
        : { sort: field, order: 'desc' }
    );
    setOffset(0);
  };

  return (
    <div className="space-y-4">
      {/* ===================================================================
          LE CONTRAT DE LA SOURCE — construit depuis les champs servis.
          =================================================================== */}
      <section className="bg-bg-card border border-border rounded-card p-3 space-y-2">
        <div className="flex items-start gap-2">
          <Globe2 size={14} className="text-text-tertiary mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-text-primary">
              {CRITERION_VALUES_HEADING}
            </p>
            {contract.served && contract.criterionValuesServed === false && (
              <p className="text-xxs text-text-secondary leading-relaxed">
                {contract.criterionValuesLabel ??
                  `Raison servie : ${contract.criterionValuesReason}`}{' '}
                Le tableau ne porte donc que de la cotation, et ce qui est
                rappelé sous les filtres est ce qui a été DEMANDÉ.
              </p>
            )}
            {contract.referentialLabel && (
              <p className="text-xxs text-text-tertiary leading-relaxed">
                {contract.referentialLabel}
              </p>
            )}
            {contract.sourceKindLabel && (
              <p className="text-xxs text-text-tertiary leading-relaxed">
                {contract.sourceKindLabel}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================
          LE PÉRIMÈTRE — obligatoire, et les valeurs mortes sont montrées.
          =================================================================== */}
      <section className="bg-bg-card border border-border rounded-card p-3 space-y-3">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className={LABEL_CLASS}>Périmètre</span>
          <span className="text-xxs text-text-tertiary">
            Région ou place obligatoire
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <ScopeSelect
            field="region"
            choices={options.regions}
            value={scope.region}
            onChange={handleScope}
          />
          <ScopeSelect
            field="exchange"
            choices={options.exchanges}
            value={scope.exchange}
            onChange={handleScope}
          />
          <ScopeSelect
            field="sector"
            choices={options.sectors}
            value={scope.sector}
            onChange={handleScope}
          />
          <ScopeSelect
            field="industry"
            choices={options.industries}
            value={scope.industry}
            onChange={handleScope}
          />
        </div>

        {deadLine && (
          <p className="text-xxs text-text-tertiary leading-relaxed">{deadLine}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className={LABEL_CLASS}>Tri</span>
            <select
              value={sorting.sort}
              onChange={(event) => {
                setSorting((current) => ({ ...current, sort: event.target.value }));
                setOffset(0);
              }}
              className={SELECT_CLASS}
            >
              {Object.keys(SORT_LABELS).map((field) => (
                <option key={field} value={field}>
                  {SORT_LABELS[field]}
                  {SORT_WITHOUT_COLUMN.has(field) ? ' (sans colonne)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={LABEL_CLASS}>Ordre</span>
            <select
              value={sorting.order}
              onChange={(event) => {
                setSorting((current) => ({ ...current, order: event.target.value }));
                setOffset(0);
              }}
              className={SELECT_CLASS}
            >
              <option value="desc">Décroissant</option>
              <option value="asc">Croissant</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className={LABEL_CLASS}>
              Lignes par page
              {options.pageSizeMax !== null
                ? ` (max ${formatNumber(options.pageSizeMax, 0)})`
                : ''}
            </span>
            <input
              type="number"
              min="1"
              max={options.pageSizeMax ?? undefined}
              value={limit}
              onChange={(event) => {
                setLimit(Number(event.target.value));
                setOffset(0);
              }}
              className={SELECT_CLASS}
            />
          </label>
        </div>

        {/* F175 — LA CASE DES ACTIVITÉS EXCLUES. Une méthodologie à la fois,
            jamais les deux mêlées : la route n'en accepte qu'une. */}
        <div className="space-y-1">
          <div className="flex items-center gap-3 flex-wrap">
            <label className="inline-flex items-center gap-2 text-xs text-text-primary">
              <input
                type="checkbox"
                checked={Boolean(excludeActivities)}
                onChange={(event) => {
                  setExcludeActivities(event.target.checked ? METHODOLOGY_CHOICES[0] : '');
                  setOffset(0);
                }}
              />
              {EXCLUSION_CONTROL_LABEL}
            </label>
            <select
              aria-label="Méthodologie des activités exclues"
              value={excludeActivities || METHODOLOGY_CHOICES[0]}
              disabled={!excludeActivities}
              onChange={(event) => {
                setExcludeActivities(event.target.value);
                setOffset(0);
              }}
              className="h-8 bg-bg border border-border rounded-badge px-2 text-xs text-text-primary disabled:opacity-40"
            >
              {METHODOLOGY_CHOICES.map((code) => (
                <option key={code} value={code}>
                  {methodologyLabel(code)}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xxs text-text-tertiary leading-relaxed">
            {EXCLUSION_CONTROL_HINT}
          </p>
        </div>

        {/* LE TRI PEUT PORTER SUR UN CRITÈRE DONT LA VALEUR N'EST PAS SERVIE.
            Deux des huit champs de tri — la dette nette/EBITDA et la
            rentabilité des capitaux propres — n'ont AUCUNE colonne, et ne
            peuvent pas en avoir. L'ordre vient de la source ; la valeur, non.
            Le taire laisserait croire à une colonne manquante. */}
        {SORT_WITHOUT_COLUMN.has(sorting.sort) && (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Le tri porte sur « {sortLabel(sorting.sort)} », un critère dont la
            source ne rend aucune valeur : l’ordre vient d’elle, et il n’y a pas
            de colonne à afficher en face.
          </p>
        )}
      </section>

      {/* ===================================================================
          LES BORNES — des FILTRES, et chacune porte son unité.
          =================================================================== */}
      <section className="bg-bg-card border border-border rounded-card">
        <button
          type="button"
          onClick={() => setCriteriaOpen((value) => !value)}
          aria-expanded={criteriaOpen}
          className="w-full flex items-center justify-between gap-2 p-3 text-left"
        >
          <span className={LABEL_CLASS}>
            Critères de filtre
            {options.criteria.length > 0
              ? ` — ${formatNumber(options.criteria.length, 0)} bornes servies`
              : ''}
          </span>
          <span className="text-xxs text-text-tertiary">
            {activeBounds.length > 0
              ? `${formatNumber(activeBounds.length, 0)} active(s)`
              : 'aucune'}
          </span>
        </button>

        {criteriaOpen && (
          <div className="px-3 pb-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {options.criteria.map((criterion) => (
                <label key={criterion.criterion} className="block space-y-1">
                  {/* Le libellé ENROULE plutôt que de se faire couper : mesuré
                      à 352 px de conteneur, « rentabilité du capital total ·
                      plancher · % » dépasse de 105 px, et un `truncate` le
                      clipperait juste après le mot « capital » — l'unité, qui
                      est l'information la plus facile à se tromper, serait la
                      première perdue. */}
                  <span className="text-xxs text-text-secondary block leading-snug">
                    {criterion.label}{' '}
                    <span className="text-text-tertiary">
                      · {criterion.operatorLabel}
                      {criterion.unitLabel ? ` · ${criterion.unitLabel}` : ''}
                    </span>
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={bounds[criterion.criterion] ?? ''}
                    placeholder={criterion.unitHint ?? ''}
                    title={
                      criterion.yahooField
                        ? `Champ amont : ${criterion.yahooField}`
                        : undefined
                    }
                    onChange={(event) =>
                      handleBound(criterion.criterion, event.target.value)
                    }
                    className={SELECT_CLASS}
                  />
                </label>
              ))}
            </div>

            {activeBounds.length > 0 && (
              <button
                type="button"
                onClick={clearBounds}
                className="inline-flex items-center gap-1 text-xxs text-semantic-info hover:underline"
              >
                <RotateCcw size={11} /> Retirer toutes les bornes
              </button>
            )}

            {/* LES BORNES REFUSÉES, AVEC LEUR RAISON. Celle qui coûte le plus
                est nommée la première par le back : il n'y a pas de plancher
                de capitalisation sur cette route. */}
            <ExpandableNote
              label={`Bornes refusées par cette route (${formatNumber(
                options.refused.length,
                0
              )})`}
              numbered={false}
              intro="Un refus qu’on ne lit nulle part se lit comme une fonction manquante. Chacun porte sa raison, servie par la route."
              items={refused.map(
                (group) =>
                  `${group.label ?? group.reason} — ${group.criteria.join(', ')}`
              )}
            />
          </div>
        )}
      </section>

      {/* ===================================================================
          LES ÉTATS. Ordre : périmètre absent, refus servi, chargement, erreur
          de transport, indisponibilité servie, puis contenu.
          =================================================================== */}
      {!hasScope ? (
        <div className="bg-bg-card border border-border rounded-card p-6 text-center space-y-1">
          <p className="text-sm text-text-secondary">
            Choisissez une région ou une place pour lancer la présélection.
          </p>
          <p className="text-xxs text-text-tertiary max-w-xl mx-auto leading-relaxed">
            Le périmètre est obligatoire côté source : sans lui, elle rend son
            univers actions entier — un annuaire, pas une présélection.
          </p>
        </div>
      ) : refusal.refused ? (
        // UN REFUS N'EST PAS UNE PANNE. Le back refuse par NOM, avec sa raison,
        // et c'est elle qui dit quoi corriger. L'afficher comme un incident
        // enverrait retenter une réponse qui ne changera pas.
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Ban size={14} className="text-text-tertiary" />
            <p className="text-sm text-text-secondary">
              Cette requête est refusée par la route
            </p>
          </div>
          {refusal.messages.map((message) => (
            <p
              key={message}
              className="text-xxs text-text-secondary leading-relaxed font-sans"
            >
              {message}
            </p>
          ))}
        </div>
      ) : isLoading ? (
        <div className="space-y-2">
          <LoadingSkeleton className="h-10" />
          <LoadingSkeleton className="h-[420px]" />
        </div>
      ) : isError ? (
        <DataUnavailable reason="La présélection mondiale n’a pas pu être chargée" />
      ) : !unavailable.available ? (
        <DataUnavailable
          reason={
            unavailable.label ??
            `Indisponibilité servie : ${unavailable.reason}`
          }
        />
      ) : (
        <div
          className={`space-y-4 transition-opacity ${
            isFetching ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {/* CE QUI A ÉTÉ DEMANDÉ — jamais « ce que ça vaut ». */}
          {applied.any && (
            <section className="bg-bg-card border border-border rounded-card p-3 space-y-2">
              <p className={LABEL_CLASS}>Ce qui a été demandé à la source</p>
              <div className="flex flex-wrap gap-1.5">
                {applied.rows.map((row) => (
                  <span
                    key={row.criterion}
                    title={row.yahooField ? `Champ amont : ${row.yahooField}` : undefined}
                    className="px-2 py-0.5 rounded-badge bg-bg text-xxs text-text-secondary border border-border"
                  >
                    {row.label ?? row.criterion} · {row.display}
                  </span>
                ))}
              </div>
              <p className="text-xxs text-text-tertiary leading-relaxed">
                Ces bornes sont ce que la requête portait. La source ne rend
                aucune des valeurs bornées : il n’y a donc pas de colonne en
                face, et il n’y en aura pas.
              </p>
            </section>
          )}

          {/* LA COUVERTURE DU CRITÈRE — TOUJOURS, pas seulement à zéro. */}
          {coverage.shown && (
            <section className="bg-bg-card border border-border rounded-card p-3 space-y-3">
              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                <span className={LABEL_CLASS}>
                  Couverture du critère dans le périmètre
                </span>
                <span className="text-xxs text-text-tertiary font-mono font-tabular">
                  périmètre : {scopeInfo.scopeTotalDisplay} lignes
                </span>
              </div>

              {coverage.rows.map((row) => (
                <div key={row.criterion} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="text-xs text-text-primary">
                      {row.label ?? row.criterion}
                    </span>
                    <span className="text-xxs text-text-tertiary font-mono font-tabular">
                      {row.withDisplay} / {scopeInfo.scopeTotalDisplay}
                    </span>
                  </div>
                  <CoverageBar row={row} />
                  <p className="text-xxs text-text-tertiary leading-relaxed">
                    {row.line}
                  </p>
                </div>
              ))}

              {/* POURQUOI CE BLOC EXISTE. Une borne de levier écarte les
                  financières sans qu'aucune de leurs valeurs ne soit fausse, et
                  rien dans la liste ne le dirait. Phrase MESURÉE. */}
              {coverage.anyExcluded && (
                <p className="text-xxs text-text-secondary leading-relaxed border-t border-border pt-2">
                  {BANK_COVERAGE_MEASURE}
                </p>
              )}

              {coverage.anyExcluded && activeBounds.length > 0 && (
                <button
                  type="button"
                  onClick={clearBounds}
                  className="inline-flex items-center gap-1 text-xxs text-semantic-info hover:underline"
                >
                  <RotateCcw size={11} /> Voir le même périmètre sans aucune
                  borne — les lignes écartées y reviennent
                </button>
              )}
            </section>
          )}

          {/* F175 — CE QUE LA CASE A RETIRÉ, NOMMÉ LIGNE À LIGNE. */}
          <ActivityExclusionBlock view={exclusion} />

          {/* LA LISTE, OU LA RAISON DE SON VIDE. */}
          {exclusion && exclusion.allRemoved ? (
            // La source a rendu des lignes et la case les a TOUTES retirées :
            // ni un zéro de la source, ni une page vide sans raison.
            <div className="space-y-3">
              <div className="bg-bg-card border border-border rounded-card p-6 text-center space-y-2">
                <SearchX size={22} className="text-text-tertiary mx-auto" />
                <p className="text-sm text-text-secondary">
                  Toutes les lignes de cette page ont été retirées par la case
                </p>
                <p className="text-xxs text-text-tertiary">
                  Elles sont nommées ci-dessus ; la page suivante reprend après elles.
                </p>
              </div>
              {pageFooter}
            </div>
          ) : items.count === 0 ? (
            <div className="bg-bg-card border border-border rounded-card p-6 text-center space-y-2">
              <SearchX size={22} className="text-text-tertiary mx-auto" />
              <p className="text-sm text-text-secondary">
                {zero.questionCouldNotBeAsked
                  ? 'La question n’a pas pu être posée sur ce périmètre'
                  : 'Aucune ligne dans cette page'}
              </p>
              {/* LA RAISON SERVIE, et rien d'inventé : une liste vide sans
                  raison n'est présentée ni comme un verdict ni comme une
                  panne. */}
              {zero.label ? (
                <p className="text-xxs text-text-secondary max-w-xl mx-auto leading-relaxed">
                  {zero.label}
                </p>
              ) : zero.reason ? (
                <p className="text-xxs text-text-tertiary max-w-xl mx-auto leading-relaxed font-mono">
                  Raison servie : {zero.reason}
                </p>
              ) : (
                <p className="text-xxs text-text-tertiary max-w-xl mx-auto leading-relaxed">
                  Aucune raison n’est servie pour cette page vide.
                </p>
              )}
              {zero.lever && (
                <p className="text-xxs text-text-tertiary">{zero.lever}</p>
              )}
            </div>
          ) : (
            <>
              <GlobalScreenerTable
                view={items}
                sort={sorting.sort}
                order={sorting.order}
                onSort={handleSort}
              />
              <YearRangeLine basis={contract.yearRangeBasis} reason={contract.yearRangeBasisReason} />

              {/* LES UNITÉS DE LA PAGE, COMPTÉES. Une capitalisation dont
                  l'unité majeure n'a pas été mesurée n'est pas une erreur :
                  c'est l'état de la mesure, et il se dit. */}
              {pageFooter}
            </>
          )}

          {/* LA NOTE DU BACK, VERBATIM. La reformuler ferait diverger deux
              descriptions du même compromis. */}
          {contract.note && (
            <ExpandableNote
              label="Ce que cette source est, et ce qu’elle ne sert pas"
              numbered={false}
              items={[contract.note]}
            />
          )}
        </div>
      )}
    </div>
  );
}
