import {
  DataUnavailable,
  ExpandableNote,
  LoadingSkeleton,
  SectionHeader,
} from '../ui';
import {
  useBenchmarkComposition,
  useBenchmarkSectorGaps,
} from '../../hooks/useBenchmarkComposition';
import { plainNote, taxonomyNotice } from '../../utils/benchmarkComposition';
import { formatCurrency } from '../../utils/format';
import { formatDateShort, formatRelativeTime } from '../../utils/date';

/**
 * LE SOUS-ONGLET « Portefeuille › Benchmark » — deux panneaux, deux hooks.
 *
 * 1. **Principales positions d'ISDW** — et jamais « composition » : mesuré,
 *    les dix lignes servies pèsent **36,43 %** du fonds.
 * 2. **Écarts sectoriels** du portefeuille contre le fonds, sur les onze
 *    secteurs GICS.
 *
 * Contrat : `docs/benchmark-isdw-composition.md` §1 côté back. Toute la
 * lecture du payload vit dans `utils/benchmarkComposition.js`, en fonctions
 * PURES vérifiées par `npm run check:benchmark` — ce composant n'est qu'un
 * rendu au-dessus. C'est ce que la PR #65 a fait avec `snapshotSourceNote()`.
 *
 * ## DEUX HOOKS, PAS UN
 *
 * `/composition` ne lit pas la base ; `/sector-gaps` lit `/summary`. Un hook
 * unique ferait tomber la description du fonds avec une panne de la
 * valorisation — la règle que `RiskSection` et `WatchlistSection` appliquent
 * déjà sur cette page. Les deux portent donc leurs propres états.
 *
 * ## LES DEUX ROUTES RENDENT TOUJOURS 200
 *
 * Donc un seul chemin : lire `unavailable_reason`. Les six valeurs sont
 * disjointes, et **seule `source_unavailable` mérite un message de panne
 * réessayable** — `not_a_fund` est un défaut de CONFIGURATION, et le présenter
 * comme une panne ferait retenter trois fois une réponse figée.
 * `unavailabilityView` teste la valeur d'ÉCHEC elle-même, jamais l'inégalité
 * au cas nominal : c'est exactement le défaut que la PR #65 a corrigé sur
 * `ScreenerFooter` (`snapshotDateSource !== 'github_commit'`).
 *
 * ## AUCUN VERDICT, AUCUNE FLÈCHE
 *
 * Un écart sectoriel se MESURE. « +4,01 pt contre le fonds » est une mesure ;
 * « surpondéré » est déjà un jugement de gestion. Les barres d'écart portent
 * UNE SEULE teinte non sémantique (`semantic-premium`, celle du soulignement
 * d'onglet) et s'étendent de part et d'autre d'un axe central : la position
 * porte le signe. Deux teintes opposées, ou le vert et le rouge du P&L,
 * emprunteraient le vocabulaire du gain et de la perte.
 */
export default function BenchmarkSection({ active = true }) {
  const composition = useBenchmarkComposition({ enabled: active });
  const gaps = useBenchmarkSectorGaps({ enabled: active });

  return (
    <div className="space-y-6">
      <FundHeader query={composition} />
      <CompositionPanel query={composition} />
      <SectorGapsPanel query={gaps} />
    </div>
  );
}

/**
 * L'en-tête du fonds : son nom, son symbole, sa devise, et la raison pour
 * laquelle c'est LUI le benchmark — servie par le back
 * (`PORTFOLIO_BENCHMARK["rationale"]`, éditée par PR) et rendue verbatim.
 */
function FundHeader({ query }) {
  const { data, isLoading } = query;
  if (isLoading) return <LoadingSkeleton className="h-16" />;
  if (!data || !data.served) return null;

  return (
    <div>
      <h1 className="text-xl font-semibold text-text-primary">
        Benchmark — {data.name ?? data.symbol ?? '—'}
      </h1>
      <p className="text-xs text-text-secondary mt-1">
        {[
          data.symbol,
          data.currency,
          data.overview.legalType,
          data.overview.family,
        ]
          .filter(Boolean)
          .join(' · ') || '—'}
        {data.asOf && <> · relevé {formatRelativeTime(data.asOf)}</>}
      </p>
      {/* La phrase du back, VERBATIM : elle dit pourquoi ce fonds plutôt qu'un
          autre, et la reformuler ferait diverger deux descriptions d'un seul
          choix. */}
      {data.rationale && (
        <p className="text-xxs text-text-tertiary mt-1 max-w-3xl leading-relaxed">
          {data.rationale}
        </p>
      )}
    </div>
  );
}

/**
 * Une INDISPONIBILITÉ NOMMÉE, et le réessai n'est proposé que sur la valeur
 * d'échec qui le mérite.
 *
 * `retryable` vient de `unavailabilityView`, qui ne le met à `true` que sur
 * `source_unavailable`. Une raison inconnue — une septième valeur qu'un back
 * futur servirait — arrive ici sans libellé et sans réessai : l'écran dit
 * « indisponible » sans inventer de cause.
 */
function Unavailable({ state, onRetry }) {
  return (
    <div className="border border-dashed border-border rounded-card p-4 space-y-2">
      <p className="text-sm text-text-secondary">Panneau indisponible</p>
      {state.label && (
        <p className="text-xs text-text-tertiary leading-relaxed max-w-3xl">
          {state.label}
        </p>
      )}
      {state.retryable && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center h-8 px-3 rounded-btn bg-bg-hover border border-border text-xs text-text-primary hover:border-border-hover transition-colors"
        >
          Réessayer
        </button>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------
// PANNEAU 1 — LE FONDS
// --------------------------------------------------------------------------

function CompositionPanel({ query }) {
  const { data, isLoading, isError, refetch } = query;

  return (
    <div>
      <SectionHeader title="Le fonds de référence" />
      {isLoading ? (
        <div className="space-y-4">
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-64" />
        </div>
      ) : isError || !data || !data.served ? (
        <DataUnavailable reason="Impossible de charger la description du fonds" />
      ) : !data.available ? (
        <Unavailable state={data} onRetry={refetch} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <FeesCard fees={data.fees} composition={data} />
            <AssetClassesCard view={data.assetClasses} />
          </div>
          <TopHoldingsCard view={data.holdings} />
          <FundSectorsCard view={data.sectors} />
          <RefusedFieldsNote view={data.refused} />
          {/* Les réserves du back, VERBATIM et numérotées. Elles disent la même
              chose que ce panneau — top 10 ≠ composition, frais en fraction,
              zéro mesuré, somme à 1,000000004, aucun encours — et les
              paraphraser ferait deux descriptions d'une seule règle. */}
          {data.caveats.length > 0 && (
            <ExpandableNote
              label={`Ce que le back dit de ce panneau (${data.caveats.length})`}
              items={data.caveats.map(plainNote)}
            />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * LES FRAIS — 0,60 %, lus dans `expense_ratio_pct` et JAMAIS multipliés.
 *
 * Le payload sert les DEUX unités : `expense_ratio` = 0,006 (fraction) et
 * `expense_ratio_pct` = 0,6 (pourcentage), plus `unit` qui dit laquelle il
 * porte. On prend celle qui correspond au formateur et on ne calcule rien :
 * c'est la classe de défaut que ce dépôt a déjà payée deux fois (cotations en
 * pence ×100, capitalisation sans unité).
 *
 * La fraction est affichée EN DESSOUS, en petit, parce qu'elle est le chiffre
 * recoupable avec la source nommée. Les deux ne s'additionnent jamais, et la
 * `note` du back le dit.
 */
function FeesCard({ fees, composition }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        Frais annuels
      </div>
      <div className="text-xl font-mono font-tabular text-text-primary">
        {fees.pctDisplay}
      </div>
      {/* `expense_ratio: null` n'est JAMAIS `0,00 %` : un fonds sans ratio
          publié n'a pas des frais nuls. */}
      {!fees.available && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          Ce ratio n’est pas publié pour ce fonds. Un ratio absent n’est pas un
          fonds sans frais.
        </p>
      )}
      {fees.available && (
        <p className="text-xxs text-text-tertiary font-mono font-tabular">
          {fees.fractionDisplay} en fraction
        </p>
      )}
      {fees.source && (
        <p className="text-xxs text-text-tertiary leading-relaxed break-words">
          Source : {fees.source}
        </p>
      )}

      {/* LA ROTATION PORTE SON UNITÉ depuis back #146 : elle est servie en
          FRACTION, mesurée sur 24 fonds, et le bloc le dit comme celui des
          frais. Elle sortait auparavant en nombre nu, faute d'unité servie.
          AUCUN PLAFOND ET AUCUNE BARRE DE PROGRESSION : la fraction n'est pas
          bornée par 1 — la même ligne amont rend 6,35 sur BIL, soit 635 %, et
          une jauge bornée afficherait 100 %. Rendu exactement comme le ratio
          de frais : le pourcentage servi par le back, jamais dérivé ici. */}
      <div className="pt-2 border-t border-border">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Rotation annuelle des positions
        </div>
        <div className="text-sm font-mono font-tabular text-text-primary">
          {composition.holdingsTurnover.pctDisplay}
        </div>
        {!composition.holdingsTurnover.available && (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Ce taux n’est pas publié pour ce fonds. Une rotation absente n’est
            pas un fonds qui ne tourne pas.
          </p>
        )}
        {composition.holdingsTurnover.available && (
          <p className="text-xxs text-text-tertiary font-mono font-tabular">
            {composition.holdingsTurnover.fractionDisplay} en fraction
          </p>
        )}
        {composition.holdingsTurnover.source && (
          <p className="text-xxs text-text-tertiary leading-relaxed break-words">
            Source : {composition.holdingsTurnover.source}
          </p>
        )}
      </div>
      {plainNote(composition.holdingsTurnover.note) && (
        <ExpandableNote
          label="Ce que le back dit de ce taux"
          items={[plainNote(composition.holdingsTurnover.note)]}
          numbered={false}
        />
      )}
      {plainNote(fees.note) && (
        <ExpandableNote
          label="Ce que le back dit de ce ratio"
          items={[plainNote(fees.note)]}
          numbered={false}
        />
      )}
    </div>
  );
}

/**
 * LES CLASSES D'ACTIFS — six postes, dont quatre à zéro MESURÉ.
 *
 * Un fonds 99,68 % actions n'a ni obligations, ni convertibles : ces zéros
 * sont des mesures et s'affichent « 0,00 % ». Les masquer laisserait lire
 * « pas mesuré » là où la mesure dit « zéro ».
 */
function AssetClassesCard({ view }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-2 lg:col-span-2">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        Classes d’actifs
      </div>
      {!view.available ? (
        <p className="text-xs text-text-secondary">
          Aucune classe d’actifs n’est servie pour ce fonds.
        </p>
      ) : (
        <>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1">
            {view.rows.map((row) => (
              <li
                key={row.key}
                className="flex items-baseline justify-between gap-2 text-xs"
              >
                <span className="text-text-secondary truncate">
                  {row.label ?? row.key}
                </span>
                <span className="font-mono font-tabular text-text-primary shrink-0">
                  {row.pctDisplay}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xxs text-text-tertiary">
            Somme des postes servis : {view.sumDisplay}. Les postes à 0,00 %
            sont des zéros mesurés.
          </p>
        </>
      )}
    </div>
  );
}

/**
 * LES PRINCIPALES POSITIONS — et l'écart de couverture est LISIBLE, pas en
 * note de bas de page.
 *
 * Trois dispositifs, dans cet ordre de lecture :
 *
 * 1. le TITRE dit « principales positions » et jamais « composition » ;
 * 2. une BARRE DE COUVERTURE pleine largeur, juste sous le titre, montre que
 *    les dix lignes servies font 36,43 % et que 63,57 % du fonds n'est pas
 *    servi. C'est le dispositif principal : on ne peut pas lire le tableau
 *    sans l'avoir vue ;
 * 3. la phrase de couverture, construite depuis les deux champs servis.
 *
 * Et le tableau n'affiche AUCUN total : un « 100 % » en pied de colonne serait
 * le faux que `weight_covered` existe pour empêcher.
 */
function TopHoldingsCard({ view }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div>
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Principales positions du fonds
        </div>
        <p className="text-xxs text-text-tertiary mt-0.5">
          Les premières lignes servies par la source — pas la composition du
          fonds.
        </p>
      </div>

      {!view.available ? (
        <p className="text-xs text-text-secondary">
          Aucune ligne de position n’est servie pour ce fonds.
        </p>
      ) : (
        <>
          {/* LA BARRE DE COUVERTURE. Deux segments : la part servie et la part
              NON servie. Le second est hachuré et en teinte neutre — il ne
              représente pas une donnée, il représente son absence, et la même
              grammaire que la tranche « non classée » du camembert sectoriel
              (contour discontinu, hors palette) le dit. */}
          <div className="space-y-1.5">
            <div className="flex h-5 w-full rounded-btn overflow-hidden border border-border">
              <div
                className="bg-semantic-info h-full"
                style={{
                  width: `${(view.covered ?? 0) * 100}%`,
                }}
                title={`Part du fonds couverte par les lignes servies : ${view.coveredDisplay}`}
              />
              {/* Les hachures sont tirées de `currentColor`, donc du token
                  `text-border-hover` posé juste à côté : aucune couleur n'est
                  écrite en dur, et la teinte suit le thème. */}
              <div
                className="h-full flex-1 bg-bg-hover text-border-hover"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(135deg, transparent 0 4px, currentColor 4px 6px)',
                }}
                title={`Part du fonds NON servie : ${view.notCoveredDisplay}`}
              />
            </div>
            <div className="flex items-baseline justify-between gap-3 text-xxs">
              <span className="text-text-secondary">
                Lignes servies :{' '}
                <span className="font-mono font-tabular text-text-primary">
                  {view.coveredDisplay}
                </span>{' '}
                du fonds
              </span>
              <span className="text-text-tertiary text-right">
                Reste non servi :{' '}
                <span className="font-mono font-tabular">
                  {view.notCoveredDisplay}
                </span>
              </span>
            </div>
            {view.coverageLine && (
              <p className="text-xxs text-text-secondary leading-relaxed">
                {view.coverageLine}
              </p>
            )}
          </div>

          {/* Tableau dense → monospace tabulaire sur les nombres, sans-serif
              sur les libellés. */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
                  <th className="text-left font-medium py-2 pr-3">Position</th>
                  <th className="text-right font-medium py-2 pl-3">
                    Poids dans le fonds
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {view.rows.map((row) => (
                  <tr key={row.symbol ?? row.name}>
                    <td className="py-2 pr-3">
                      <div className="flex flex-col">
                        <span className="text-text-primary font-mono font-semibold">
                          {row.symbol ?? '—'}
                        </span>
                        {/* `name` peut manquer ; `symbol` est toujours servi. */}
                        {row.name && (
                          <span className="text-xxs text-text-tertiary font-sans">
                            {row.name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pl-3">
                      <div className="flex items-center justify-end gap-2">
                        <div className="hidden sm:block w-28 h-1.5 bg-bg-hover rounded-badge overflow-hidden">
                          <div
                            className="h-full bg-semantic-info"
                            style={{ width: `${row.barPct * 100}%` }}
                          />
                        </div>
                        <span className="font-mono font-tabular text-text-primary w-16 text-right">
                          {row.weightDisplay}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              {/* AUCUNE LIGNE DE TOTAL. La somme de cette colonne n'est pas le
                  fonds, et l'écrire en pied de tableau se lirait comme tel.
                  C'est la barre de couverture qui porte le chiffre. */}
            </table>
          </div>

          {plainNote(view.note) && (
            <ExpandableNote
              label="Ce que le back dit de ces lignes"
              items={[plainNote(view.note)]}
              numbered={false}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * LES POIDS SECTORIELS DU FONDS — référentiel YAHOO, distinct du GICS.
 *
 * Les barres portent une teinte NEUTRE unique et non la palette sectorielle de
 * `sector.js` : un aplat de cette palette affirmerait que la clé `technology`
 * de Yahoo EST le secteur GICS « Technologies de l'information ». Les deux
 * nomenclatures sont rapprochées par une table explicite du BACK, servie dans
 * l'autre panneau, et la rejouer ici produirait une seconde vérité.
 *
 * Les zéros MESURÉS sont nommés depuis `zero_weight_sectors` — jamais déduits
 * d'un test `pct === 0` — et portent « 0,00 % » plus une mention discrète.
 */
function FundSectorsCard({ view }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Poids sectoriels du fonds
          </div>
          {view.taxonomyLabel && (
            <p className="text-xxs text-text-tertiary mt-0.5">
              {view.taxonomyLabel} — distinct de la classification du
              portefeuille.
            </p>
          )}
        </div>
        <span className="text-xxs text-text-tertiary font-mono font-tabular shrink-0">
          {view.count} secteurs
        </span>
      </div>

      {!view.available ? (
        <p className="text-xs text-text-secondary">
          Aucun poids sectoriel n’est servi pour ce fonds.
        </p>
      ) : (
        <>
          <ul className="space-y-1.5">
            {view.rows.map((row) => (
              <li key={row.key} className="flex items-center gap-3 text-xs">
                <span className="w-44 shrink-0 text-text-secondary truncate">
                  {row.label ?? row.key}
                </span>
                <span className="flex-1 h-2 bg-bg-hover rounded-badge overflow-hidden min-w-0">
                  <span
                    className="block h-full bg-semantic-info"
                    style={{ width: `${row.barPct * 100}%` }}
                  />
                </span>
                <span className="font-mono font-tabular text-text-primary w-16 text-right shrink-0">
                  {row.pctDisplay}
                </span>
                {/* UN ZÉRO MESURÉ S'AFFICHE COMME UN ZÉRO, et on dit qu'il est
                    mesuré. Sans cette mention, « 0,00 % » et une donnée
                    manquante se liraient pareil. */}
                <span className="w-24 shrink-0 text-xxs text-text-tertiary">
                  {row.isMeasuredZero ? 'zéro mesuré' : ''}
                </span>
              </li>
            ))}
          </ul>

          {/* LA SOMME SERVIE, ET SA TOLÉRANCE SERVIE. Aucune égalité exacte
              n'est écrite, et la somme réelle (1,000000004) n'est jamais
              affichée à neuf décimales. */}
          {view.sumLine && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              {view.sumLine}
            </p>
          )}
          {view.zeroWeightLabels.length > 0 && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              {view.zeroWeightLabels.length === 1
                ? `Secteur mesuré à zéro : ${view.zeroWeightLabels.join(', ')}.`
                : `Secteurs mesurés à zéro : ${view.zeroWeightLabels.join(', ')}.`}
            </p>
          )}
          {plainNote(view.note) && (
            <ExpandableNote
              label="Ce que le back dit de ces poids"
              items={[plainNote(view.note)]}
              numbered={false}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * CE QUI N'EST PAS SERVI, AVEC LA RAISON DU PAYLOAD.
 *
 * Aucune valeur refusée n'apparaît : ni l'encours (deux témoins en désaccord
 * d'un facteur 7 345), ni les quatre multiples d'`equity_holdings` (un « P/E »
 * à 0,039). La raison est celle du back, verbatim — une phrase inventée ici
 * ferait deux descriptions d'un seul refus. Replié : le lecteur qui cherche
 * l'encours trouve pourquoi il n'y est pas, celui qui ne le cherche pas n'est
 * pas encombré.
 */
function RefusedFieldsNote({ view }) {
  if (view.count === 0) return null;
  return (
    <ExpandableNote
      label={`Champs volontairement non servis (${view.count})`}
      intro="Chaque refus est servi avec la mesure qui le justifie : un refus muet serait indiscernable d’un oubli. Aucune de ces valeurs n’est affichée ici, et aucune n’est allée chercher ailleurs."
      items={view.rows.map((row) => `${row.label} — ${row.reason ?? '—'}`)}
    />
  );
}

// --------------------------------------------------------------------------
// PANNEAU 2 — LES ÉCARTS SECTORIELS
// --------------------------------------------------------------------------

function SectorGapsPanel({ query }) {
  const { data, isLoading, isError, refetch } = query;

  return (
    <div>
      <SectionHeader title="Écarts sectoriels contre le fonds" />
      {isLoading ? (
        <LoadingSkeleton className="h-80" />
      ) : isError || !data || !data.served ? (
        <DataUnavailable reason="Impossible de charger les écarts sectoriels" />
      ) : !data.available ? (
        <Unavailable state={data} onRetry={refetch} />
      ) : (
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-4">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            {/* Les deux taxonomies sont SERVIES ; une absente laisse la phrase
                se taire plutôt que d'en nommer une seule. */}
            {taxonomyNotice(data) && (
              <p className="text-xxs text-text-tertiary leading-relaxed max-w-2xl">
                {taxonomyNotice(data)}
              </p>
            )}
            {data.valuationDate && (
              <span className="text-xxs text-text-tertiary font-mono font-tabular shrink-0">
                prix du {formatDateShort(data.valuationDate)}
              </span>
            )}
          </div>

          <GapsTable view={data} />
          <UnknownSectorBlock view={data.unknown} />
          <ClosureBlock view={data.closure} />

          {/* La phrase du back, VERBATIM : c'est elle qui explique le SIGNE,
              et c'est tout ce que le signe veut dire. Le requalifier par un
              libellé maison serait précisément le verdict qu'on refuse. */}
          {plainNote(data.note) && (
            <p className="text-xxs text-text-tertiary leading-relaxed max-w-4xl">
              {plainNote(data.note)}
            </p>
          )}
          {data.caveats.length > 0 && (
            <ExpandableNote
              label={`Ce que le back dit de cet écart (${data.caveats.length})`}
              items={data.caveats.map(plainNote)}
            />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * LES ONZE SECTEURS, dans l'ordre servi — y compris les sept que le
 * portefeuille ne détient pas.
 *
 * `portfolio_pct: 0.0` est un zéro MESURÉ : le dénominateur est connu et aucun
 * euro n'y est placé. Il s'affiche « 0,00 % ». Le distinguer d'une absence est
 * tout l'objet de la colonne.
 *
 * `gap_pct: null` est l'AUTRE cas, et il n'est pas zéro : un des deux termes
 * manque. La cellule porte alors « — » **et la raison**, pour qu'un lecteur ne
 * la confonde pas avec un écart nul.
 */
function GapsTable({ view }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
            <th className="text-left font-medium py-2 pr-3">Secteur</th>
            <th className="text-right font-medium py-2 px-3">Portefeuille</th>
            <th className="text-right font-medium py-2 px-3">Fonds</th>
            <th className="text-right font-medium py-2 pl-3">Écart</th>
            <th className="hidden md:table-cell text-left font-medium py-2 pl-3 w-40">
              Écart, à l’échelle
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {view.rows.map((row) => (
            <tr key={row.sector ?? row.benchmarkSectorKey}>
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2 min-w-0">
                  {row.color && (
                    <span
                      className="inline-block w-2.5 h-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: row.color }}
                    />
                  )}
                  <span className="text-text-secondary truncate">
                    {row.label}
                  </span>
                </div>
              </td>
              <td className="py-2 px-3 text-right font-mono font-tabular text-text-primary">
                {row.portfolioDisplay}
              </td>
              <td className="py-2 px-3 text-right font-mono font-tabular text-text-primary">
                {row.benchmarkDisplay}
              </td>
              <td className="py-2 pl-3 text-right">
                <span className="font-mono font-tabular text-text-primary">
                  {row.gapDisplay}
                </span>
                {/* `null` ≠ 0 : un des deux termes manque, et la cellule le
                    DIT au lieu de laisser un tiret muet à côté d'un zéro
                    mesuré dans la colonne voisine. */}
                {row.gapIncomplete && (
                  <span className="block text-xxs text-text-tertiary font-sans">
                    un des deux poids manque
                  </span>
                )}
              </td>
              <td className="hidden md:table-cell py-2 pl-3">
                <GapBar row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * UNE SEULE TEINTE, DE PART ET D'AUTRE D'UN AXE CENTRAL.
 *
 * La position porte le signe, et c'est tout. Pas de flèche, pas de vert ni de
 * rouge : ces deux teintes sont celles du gain et de la perte dans ce dépôt, et
 * un écart sectoriel ne porte aucun verdict. La teinte est
 * `semantic-premium` — celle du soulignement d'onglet, non sémantique.
 *
 * L'échelle est rapportée au plus grand écart ABSOLU servi : la barre est un
 * dispositif de lecture, pas une donnée.
 */
function GapBar({ row }) {
  if (row.barSide === null) {
    return <span className="text-xxs text-text-tertiary">—</span>;
  }
  return (
    <span className="flex items-center w-36 h-2" aria-hidden="true">
      <span className="flex-1 flex justify-end h-full">
        {row.barSide === 'left' && (
          <span
            className="block h-full bg-semantic-premium rounded-l-badge"
            style={{ width: `${row.barPct * 100}%` }}
          />
        )}
      </span>
      <span className="block w-px h-3 bg-border-hover shrink-0" />
      <span className="flex-1 h-full">
        {row.barSide === 'right' && (
          <span
            className="block h-full bg-semantic-premium rounded-r-badge"
            style={{ width: `${row.barPct * 100}%` }}
          />
        )}
      </span>
    </span>
  );
}

/**
 * LA PART SANS SECTEUR CONNU — HORS des onze, et TOUJOURS affichée.
 *
 * Elle n'est ni répartie au prorata — ce qui inventerait une exposition que
 * personne n'a mesurée — ni retirée du total — ce qui gonflerait toutes les
 * autres parts. Conséquence assumée : la somme des écarts ne ferme pas dès
 * qu'elle est non nulle, et c'est VOLONTAIRE. Masquer cette ligne pour que le
 * total tombe juste serait un faux.
 *
 * Mesurée à 0 € aujourd'hui : un ZÉRO MESURÉ, qui s'affiche. C'est ce qui fera
 * remarquer le jour où il cessera de l'être — la masquer sur `if (!pct)` la
 * ferait disparaître exactement ce jour-là.
 *
 * `benchmark_counterpart: null` est une INFORMATION et se rend par une phrase,
 * jamais par « — » : aucun poids du fonds ne répond à ce poste parce que « sans
 * secteur connu » n'est pas un secteur du référentiel Yahoo.
 */
function UnknownSectorBlock({ view }) {
  if (!view.served) return null;
  return (
    <div className="border border-dashed border-border-hover rounded-card p-3 space-y-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xxs uppercase tracking-wider text-text-tertiary">
          Hors des onze — part du portefeuille sans secteur connu
        </span>
        <span className="font-mono font-tabular text-text-primary shrink-0">
          {view.pctDisplay}
          {view.valueEur !== null && (
            <span className="text-text-tertiary ml-2">
              {formatCurrency(view.valueEur, 'EUR')}
            </span>
          )}
        </span>
      </div>
      <p className="text-xxs text-text-tertiary leading-relaxed">
        {view.linesDisplay} ligne{view.lines === 1 ? '' : 's'} concernée
        {view.lines === 1 ? '' : 's'}. Cette part n’est jamais répartie sur les
        onze secteurs, et jamais retirée du total.
      </p>
      {view.namedLine && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {view.namedLine}
        </p>
      )}
      {view.counterpartLine && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {view.counterpartLine}
        </p>
      )}
    </div>
  );
}

/**
 * L'IDENTITÉ DE CLÔTURE — les trois termes servis, et les causes NOMMÉES.
 *
 *     somme des écarts = part rapprochée du portefeuille − somme du fonds
 *
 * avec une somme du fonds à 1,000000004 et non à 1. Les trois termes sont
 * affichés pour être revérifiés, et `gap_sum_closes` est SERVI — on ne le
 * recalcule pas, et on n'écrit aucune égalité exacte.
 *
 * Quand il vaut `false`, les causes présentes sont dérivées des champs servis
 * (`unmapped.*`, `portfolio_unknown_pct` contre `tolerance`) : l'écran ne
 * devine jamais pourquoi la somme ne tombe pas juste. Et il ne s'en excuse
 * pas — un écart qui fermerait quand même aurait jeté une ligne en silence.
 */
function ClosureBlock({ view }) {
  return (
    <div className="bg-bg border border-border rounded-card p-3 space-y-2">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        Contrôle de clôture
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1 text-xs">
        <li className="flex items-baseline justify-between gap-2">
          <span className="text-text-secondary">Portefeuille rapproché</span>
          <span className="font-mono font-tabular text-text-primary">
            {view.mappedDisplay}
          </span>
        </li>
        <li className="flex items-baseline justify-between gap-2">
          <span className="text-text-secondary">Sans secteur connu</span>
          <span className="font-mono font-tabular text-text-primary">
            {view.unknownDisplay}
          </span>
        </li>
        <li className="flex items-baseline justify-between gap-2">
          <span className="text-text-secondary">Somme du fonds</span>
          <span className="font-mono font-tabular text-text-primary">
            {view.benchmarkDisplay}
          </span>
        </li>
        <li className="flex items-baseline justify-between gap-2">
          <span className="text-text-secondary">Somme des écarts</span>
          <span className="font-mono font-tabular text-text-primary">
            {view.gapSumDisplay}
          </span>
        </li>
      </ul>

      {view.closes === true && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          L’identité tient dans la tolérance servie
          {view.tolerance !== null && <> de {view.toleranceDisplay}</>}.
        </p>
      )}

      {/* LA SOMME NE FERME PAS, ET CHAQUE CAUSE EST NOMMÉE AVEC SA MESURE.
          Cette liste ne vient pas d'une déduction d'écran : elle est dérivée
          des champs que le back sert pour ça. */}
      {view.closes === false && (
        <div className="space-y-1">
          <p className="text-xxs text-text-secondary leading-relaxed">
            La somme des écarts ne ferme pas, et c’est volontaire — rien n’a été
            retiré pour qu’elle tombe juste.
            {view.causes.length === 0 &&
              ' Les trois causes servies sont nulles : l’écart résiduel dépasse la tolérance servie.'}
          </p>
          {view.causes.length > 0 && (
            <ul className="space-y-1">
              {view.causes.map((cause) => (
                <li
                  key={cause.kind}
                  className="text-xxs text-text-tertiary leading-relaxed"
                >
                  {cause.text}
                </li>
              ))}
            </ul>
          )}
          {view.unmappedBenchmarkKeys.length > 0 && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              Clés du fonds non rapprochées :{' '}
              {view.unmappedBenchmarkKeys
                .map((entry) => entry.label ?? entry.key)
                .join(', ')}
              .
            </p>
          )}
          {view.unmappedPortfolioSectors.length > 0 && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              Secteurs du portefeuille hors taxonomie :{' '}
              {view.unmappedPortfolioSectors
                .map((entry) => entry.label ?? entry.key)
                .join(', ')}
              .
            </p>
          )}
        </div>
      )}
    </div>
  );
}
