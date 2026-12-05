import { DataUnavailable, LoadingSkeleton, ExpandableNote } from '../ui';
import Panel from '../panel/Panel';
import { usePortfolioHistoricalStress } from '../../hooks/usePortfolioHistoricalStress';
import { baseCurrencyLabel } from './labels';
import { formatDateShort } from '../../utils/date';
import SessionCloseLines from './SessionCloseLines';

/**
 * Section « Stress tests historiques » — `/portfolio/stress/historical`.
 *
 * Section AUTONOME, comme `RiskSection` et `PerformanceCard` : son propre
 * hook, ses propres états, donc une panne de cette route n'emporte pas la
 * page.
 *
 * ## L'ARBITRAGE QUI COMMANDE TOUT L'ÉCRAN
 *
 * C'est une **mesure d'exposition hypothétique**, jamais un rendement
 * réellement obtenu. L'en-tête le dit avant le premier chiffre, l'étiquette
 * servie par le back est rendue verbatim, et le renvoi vers la route qui
 * mesure l'histoire RÉELLE du portefeuille (`/portfolio/performance`, son
 * `twr`) est sur l'écran. Les deux ne se réconcilient pas.
 *
 * Le mot interdit sur ce bloc n'apparaît ici que dans ce chemin de route —
 * `check:stress-historical` le vérifie mécaniquement, comme le fait déjà un
 * test du back sur son propre payload.
 *
 * ## LA COUVERTURE EST IMPOSSIBLE À CONTOURNER
 *
 * Deux barres en PLEINE LARGEUR, au-dessus du tableau, dans chaque carte
 * d'épisode. On ne peut pas atteindre un rendement de ligne sans les avoir
 * traversées.
 *
 * 1. **Couverte contre non couverte.** Largeurs posées par `flexGrow` sur les
 *    POIDS SERVIS (`weight_covered`, `weight_uncovered`), donc un poids
 *    couvert nul produit un segment de largeur nulle — règle de front #70. La
 *    part non couverte est HACHURÉE depuis `currentColor` : une hachure se lit
 *    comme une absence, pas comme une donnée (grammaire de front #66).
 * 2. **À l'intérieur de la part couverte, un segment par ligne.** Les lignes
 *    d'un même symbole de cotation sont contiguës et teintées à part. C'est ce
 *    qui fait VOIR qu'en 2008 deux lignes sur quatre portent le même émetteur
 *    pour près de la moitié du poids couvert — sans qu'aucun quotient ne soit
 *    calculé ici, puisque ce quotient n'est pas servi.
 *
 * ## LES DEUX GRANDEURS, JAMAIS L'UNE SANS L'AUTRE
 *
 * L'impact au niveau du portefeuille est mécaniquement SOUS-ESTIMÉ (la part
 * non couverte n'apporte aucun rendement à la somme, et son absence n'est pas
 * un zéro mesuré) ; le même ramené à la part couverte ne l'est pas. Les deux
 * tuiles sont côte à côte, chacune avec son étiquette SERVIE, et la phrase de
 * sous-estimation du back est rendue verbatim sous la première.
 *
 * ## AUCUN JUGEMENT, AUCUNE TEINTE DE SIGNE
 *
 * Un drawdown n'est ni bon ni mauvais ; une hausse dans un épisode de crise
 * n'est pas une bonne nouvelle. Aucune teinte sémantique, aucune flèche, aucun
 * `TrendBadge` : le signe est écrit dans le nombre.
 */
export default function StressHistoricalSection() {
  const { data: view, isLoading, isError } = usePortfolioHistoricalStress();

  if (isLoading) {
    return (
      <Panel title="Stress tests historiques">
        <LoadingSkeleton className="h-64" />
      </Panel>
    );
  }

  // Portefeuille vide : il n'y a aucune exposition à stresser, et le tableau
  // des positions dit déjà « Aucune position ouverte ». La section disparaît
  // au lieu d'annoncer une donnée indisponible — même règle que `RiskSection`.
  if (view?.state === 'unavailable') return null;

  if (isError || !view) {
    return (
      <Panel title="Stress tests historiques">
        <DataUnavailable reason="Stress tests historiques indisponibles" />
      </Panel>
    );
  }

  const accountCurrency = baseCurrencyLabel(view.accountCurrency);
  const baseCurrency = baseCurrencyLabel(view.baseCurrency);

  // Cadre commun (F3-c) : il porte le titre et la vue agrandie.
  return (
    <Panel title="Stress tests historiques">
      <div className="space-y-4">
        {/* CE QUE LA MESURE EST, AVANT LE PREMIER CHIFFRE. */}
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h4 className="text-sm font-semibold text-text-primary">
              Une exposition hypothétique, pas une histoire vécue
            </h4>
            <span className="text-xxs text-text-tertiary">
              poids de la {view.measure.weightsPricedAt ?? 'clôture servie'} du{' '}
              {view.asOfText}
              {accountCurrency ? ` · impacts lus en ${accountCurrency}` : ''}
            </span>
          </div>
          {/* Sous la date des poids, qu'une ligne en retard dément (F64). */}
          <SessionCloseLines lines={view.sessionLines} />
          <p className="text-xs text-text-secondary leading-relaxed max-w-4xl">
            Ces trois épisodes appliquent les poids d’aujourd’hui aux rendements du passé,
            sur une histoire où ce portefeuille n’existait pas. Ils répondent à « ce que
            l’exposition d’aujourd’hui aurait subi pendant cet épisode », et à rien d’autre.
          </p>
          {/* L'étiquette du back, verbatim : elle nomme la mesure et ce qu'elle
              n'est pas. La reformuler ferait diverger deux descriptions d'un
              même compromis. */}
          {view.measure.label && (
            <p className="text-xxs text-text-tertiary leading-relaxed max-w-4xl">
              {view.measure.kind ? `${view.measure.kind} — ` : ''}
              {view.measure.label}
            </p>
          )}
          {view.measure.realHistoryServedBy && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              L’histoire réelle du portefeuille est mesurée ailleurs, par{' '}
              <span className="font-mono">{view.measure.realHistoryServedBy}</span> —
              réconciliation : {view.measure.reconciliation ?? '—'}.
            </p>
          )}
          {view.measure.weightsRenormalized === false && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              Les poids ne sont <strong>jamais renormalisés</strong> sur les lignes
              couvertes : ils somment à la part couverte, jamais à 100 %. L’affichage ne
              les renormalise pas non plus.
            </p>
          )}
        </div>

        {view.episodes.map((episode) => (
          <EpisodeCard
            key={episode.key}
            episode={episode}
            accountCurrency={accountCurrency}
            baseCurrency={baseCurrency}
          />
        ))}

        <div className="text-xxs text-text-tertiary space-y-1 leading-relaxed">
          {view.priceSeries.note && <p>{view.priceSeries.note}</p>}
          {view.weightsCaveat && <p>{view.weightsCaveat}</p>}
          {view.fx && (
            <p>
              Change {view.fx.pair} — {view.fx.source} ({view.fx.series}),{' '}
              {view.fx.rule}. {view.fx.gap_rule}. Série depuis le{' '}
              {formatDateShort(view.fx.series_starts)}.
            </p>
          )}
        </div>

        {view.note && (
          <ExpandableNote
            label="Comment les épisodes sont datés, et ce que le choix de la série ne déplace pas"
            items={[view.note]}
            numbered={false}
          />
        )}
      </div>
    </Panel>
  );
}

function EpisodeCard({ episode, accountCurrency, baseCurrency }) {
  const { reference: ref, coverage: cov } = episode;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border space-y-1">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h4 className="text-sm font-semibold text-text-primary">{episode.label}</h4>
          <span className="text-xxs text-text-tertiary">
            fenêtre de recherche {episode.searchWindow.startText} →{' '}
            {episode.searchWindow.endText}
          </span>
        </div>
        {ref.dated ? (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Pic et creux <strong>mesurés</strong> sur {ref.name ?? '—'} (
            <span className="font-mono">{ref.series ?? '—'}</span>,{' '}
            {ref.priceSeries ?? '—'}, {ref.sessionsText} séances dans la fenêtre) :{' '}
            {ref.peakDateText} à{' '}
            <span className="font-mono font-tabular">{ref.peakCloseText}</span> →{' '}
            {ref.troughDateText} à{' '}
            <span className="font-mono font-tabular">{ref.troughCloseText}</span>, drawdown
            de référence{' '}
            <span className="font-mono font-tabular text-text-secondary">
              {ref.drawdownText}
            </span>
            . Aucune de ces dates n’est écrite dans le code.
          </p>
        ) : (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            {ref.reason ?? 'L’épisode n’a pas pu être daté.'}
          </p>
        )}
        {ref.peakOnWindowEdge === true && (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Le pic tombe sur le <strong>bord</strong> de la fenêtre de recherche :
            l’épisode commence peut-être avant elle, et l’amplitude mesurée est alors un
            minorant.
          </p>
        )}
      </div>

      <div className="p-4 space-y-4">
        <CoverageBars coverage={cov} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ImpactTile
            title="Impact sur le portefeuille entier"
            impact={episode.whole}
            currency={accountCurrency}
          />
          <ImpactTile
            title="Impact sur la part couverte"
            impact={episode.onCovered}
            currency={accountCurrency}
          />
        </div>

        {/* LE MÊME IMPACT DANS L'AUTRE BLOC SERVI. Deux chiffres, chacun avec
            sa devise, aucun écart calculé — et l'écart est loin d'être
            cosmétique : la devise de mesure déplace l'impact de plusieurs
            dizaines de points sur un épisode de dix-sept mois. */}
        {baseCurrency && accountCurrency && baseCurrency !== accountCurrency && (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Mesurés en {baseCurrency}, les deux mêmes impacts valent{' '}
            <span className="font-mono font-tabular">{episode.baseWhole?.text ?? '—'}</span>{' '}
            et{' '}
            <span className="font-mono font-tabular">
              {episode.baseOnCovered?.text ?? '—'}
            </span>
            . Les deux blocs sont servis symétriquement ; celui affiché au-dessus est celui
            du compte, en {accountCurrency}.
          </p>
        )}

        {episode.linesWithoutReturn.length > 0 && (
          <p className="text-xxs text-text-secondary leading-relaxed">
            Lignes couvertes sans rendement exploitable :{' '}
            <span className="font-mono font-tabular">
              {episode.linesWithoutReturn.join(', ')}
            </span>
            .
          </p>
        )}

        <LinesTable episode={episode} accountCurrency={accountCurrency} />
      </div>
    </div>
  );
}

/**
 * LES DEUX BARRES. Toujours rendues, et avant le tableau.
 *
 * Les largeurs viennent des compteurs et des poids SERVIS via `flexGrow` :
 * aucun pourcentage n'est calculé ici, et un compteur à zéro produit un
 * segment de largeur nulle. C'est ce qui fait qu'un épisode sans aucune ligne
 * couverte rend une barre entièrement hachurée.
 *
 * Mesuré le 2026-10-10 : `weight_covered` et `weight_covered_eur` ne diffèrent
 * que de 1,11e-16 — les poids sont INVARIANTS par changement de devise, parce
 * qu'un seul taux de clôture s'applique à toutes les lignes. La barre ne
 * dépend donc pas du bloc de devise choisi, et ce fait est mesuré, pas supposé.
 */
function CoverageBars({ coverage: cov }) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1.5">
        <div className="flex h-5 w-full rounded-btn overflow-hidden border border-border">
          <div
            className="bg-semantic-info h-full"
            style={{ flexGrow: cov.weightCovered }}
            title={`Part du portefeuille couverte par cet épisode : ${cov.weightCoveredText}`}
          />
          {/* Les hachures sont tirées de `currentColor`, donc du token posé
              juste à côté : aucune couleur n'est écrite en dur, et la teinte
              suit le thème. */}
          <div
            className="h-full bg-bg-hover text-border-hover"
            style={{
              flexGrow: cov.weightUncovered,
              backgroundImage:
                'repeating-linear-gradient(135deg, transparent 0 4px, currentColor 4px 6px)',
            }}
            title={`Part non couverte, sans rendement mesurable : ${cov.weightUncoveredText}`}
          />
        </div>
        <p className="text-xs text-text-primary font-medium">
          {cov.linesCoveredText} ligne{cov.linesCovered === 1 ? '' : 's'} couverte
          {cov.linesCovered === 1 ? '' : 's'} sur {cov.linesTotalText}, soit{' '}
          <span className="font-mono font-tabular">{cov.weightCoveredText}</span> du poids
          — et {cov.distinctCoveredText} sous-jacent
          {cov.distinctCovered === 1 ? '' : 's'} distinct
          {cov.distinctCovered === 1 ? '' : 's'} sur {cov.distinctTotalText}.
        </p>
        <p className="text-xxs text-text-secondary leading-relaxed">
          <span className="font-mono font-tabular">{cov.weightUncoveredText}</span> du poids
          n’apporte aucun rendement à cet épisode : ces lignes ne cotaient pas, et leur
          absence n’est pas un zéro.
          {cov.isComplete === false
            ? ' L’épisode ne couvre donc pas le portefeuille entier.'
            : cov.isComplete === true
              ? ' L’épisode couvre le portefeuille entier.'
              : ''}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xxs text-text-tertiary">
          <LegendItem label="couverte, rendement mesuré">
            <span className="inline-block h-2.5 w-4 rounded-sm bg-semantic-info align-middle" />
          </LegendItem>
          <LegendItem label="non couverte : une absence, pas une donnée">
            <span
              className="inline-block h-2.5 w-4 rounded-sm bg-bg-hover text-border-hover align-middle border border-border"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(135deg, transparent 0 3px, currentColor 3px 4px)',
              }}
            />
          </LegendItem>
        </div>
      </div>

      {/* LA SECONDE BARRE : le découpage de la part COUVERTE, ligne par ligne.
          C'est elle qui montre le chiffre que personne ne compte — deux lignes
          d'un même émetteur voisines, occupant la place qu'elles occupent. */}
      {cov.coveredSegments.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            La part couverte, ligne par ligne
          </div>
          <div className="flex h-4 w-full rounded-btn overflow-hidden border border-border">
            {cov.coveredSegments.map((segment) => {
              const shared = cov.duplicated.some(
                (group) => group.quote === segment.quoteTicker
              );
              return (
                <div
                  key={segment.key}
                  className={`h-full border-r border-bg last:border-r-0 ${
                    shared ? 'bg-semantic-premium' : 'bg-semantic-info'
                  }`}
                  style={{ flexGrow: segment.weight }}
                  title={`${segment.ticker} — poids ${segment.weightText} du portefeuille, symbole ${segment.quoteTicker}`}
                />
              );
            })}
          </div>
          {cov.duplicated
            .filter((group) => group.tickers.length > 1)
            .map((group) => (
              <p key={group.key} className="text-xxs text-text-secondary leading-relaxed">
                <span className="font-mono font-tabular text-text-primary">
                  {group.tickersText}
                </span>{' '}
                sont {group.linesText} lignes d’un seul symbole de cotation (
                <span className="font-mono font-tabular">{group.quote}</span>) et pèsent
                ensemble{' '}
                <span className="font-mono font-tabular text-text-primary">
                  {group.weightText}
                </span>{' '}
                du portefeuille
                {group.covered === true
                  ? ', toutes couvertes par cet épisode : deux segments voisins ci-dessus, un seul émetteur.'
                  : group.covered === false
                    ? ', et cet épisode ne les couvre pas.'
                    : '.'}
              </p>
            ))}
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Largeurs posées sur les poids servis à l’intérieur de la seule part couverte :
            la place d’un segment est sa part de cette portion, et aucun quotient n’est
            calculé pour l’obtenir.
          </p>
        </div>
      )}

      {cov.uncovered.length > 0 && (
        <ul className="space-y-1">
          {cov.uncovered.map((entry) => (
            <li key={entry.key} className="text-xxs text-text-secondary leading-relaxed">
              <span className="font-mono font-tabular text-text-primary">
                {entry.ticker}
              </span>{' '}
              — poids <span className="font-mono font-tabular">{entry.weightText}</span> —{' '}
              {entry.reason ?? 'raison non servie'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LegendItem({ label, children }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      {label}
    </span>
  );
}

/**
 * Une des DEUX grandeurs, avec SON étiquette servie.
 *
 * La tuile ne porte jamais un chiffre sans son étiquette : « −27,52 % » et
 * « −51,01 % » sont deux impacts du même épisode, et ce qui les distingue est
 * écrit par le back, pas ici. Une valeur absente porte sa raison, jamais un
 * zéro.
 */
function ImpactTile({ title, impact, currency }) {
  if (!impact) return null;
  return (
    <div className="border border-border rounded-card bg-bg p-3 flex flex-col gap-1 min-w-0">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">{title}</div>
      <div className="font-mono font-tabular text-xl font-semibold text-text-primary">
        {impact.text}
      </div>
      {/* L'étiquette du back, verbatim. */}
      {impact.label && (
        <div className="text-xxs text-text-secondary leading-relaxed">{impact.label}</div>
      )}
      {impact.missing && impact.reason && (
        <div className="text-xxs text-text-secondary leading-relaxed">{impact.reason}</div>
      )}
      {impact.understated && impact.understatement && (
        <div className="text-xxs text-text-tertiary leading-relaxed">
          {impact.understatement}
        </div>
      )}
      <div className="text-xxs text-text-tertiary">
        {impact.understated ? (
          <>
            poids servis sommant à{' '}
            <span className="font-mono font-tabular">{impact.weightsSumText}</span>
          </>
        ) : (
          <>
            part couverte{' '}
            <span className="font-mono font-tabular">{impact.coveredWeightText}</span>
          </>
        )}
        {currency ? ` · en ${currency}` : ''}
      </div>
    </div>
  );
}

/**
 * Les lignes de l'épisode.
 *
 * **Deux colonnes de rendement, et c'est une mesure qui l'exige** : le signe
 * d'un rendement CHANGE avec la devise de mesure. Mesuré le 2026-10-10 sur
 * 2022, RIO fait −7,44 % dans sa devise de cotation et +8,28 % en euros. La
 * colonne native n'est servie que là où la ligne ne cote pas déjà dans la
 * devise de compte : une ligne en euros n'a pas deux vues, et afficher deux
 * fois la même valeur suggérerait un défaut là où il y a une identité.
 *
 * Un rendement `null` sur une ligne non couverte s'affiche comme une ABSENCE
 * NOMMÉE, jamais « 0,00 % ».
 */
function LinesTable({ episode, accountCurrency }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <th className="px-2 py-1.5 text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium">
              Ligne
            </th>
            <th className="px-2 py-1.5 text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium">
              Poids
            </th>
            <th className="px-2 py-1.5 text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium">
              Rendement {accountCurrency ? `(${accountCurrency})` : ''}
            </th>
            <th className="px-2 py-1.5 text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium">
              Dans sa devise de cotation
            </th>
            <th className="px-2 py-1.5 text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium">
              Séances retenues
            </th>
          </tr>
        </thead>
        <tbody>
          {episode.lines.map((line) => (
            <tr key={line.key} className="border-b border-border last:border-b-0">
              <td className="px-2 py-1.5 text-left">
                <span className="font-mono font-tabular text-xs text-text-primary">
                  {line.ticker}
                </span>
                {line.quoteTicker && line.quoteTicker !== line.ticker && (
                  <span className="text-xxs text-text-tertiary ml-2">
                    symbole {line.quoteTicker}
                  </span>
                )}
                <p className="text-xxs text-text-tertiary">
                  cote en {line.currency ?? '—'} · premier cours{' '}
                  {line.firstSessionText} · {line.sessionsText} séances
                </p>
              </td>
              <td className="px-2 py-1.5 text-right font-mono font-tabular text-xs text-text-primary">
                {line.weightText}
              </td>
              <td className="px-2 py-1.5 text-right font-mono font-tabular text-xs text-text-primary">
                {line.accountReturnText}
              </td>
              <td className="px-2 py-1.5 text-right font-mono font-tabular text-xs text-text-secondary">
                {line.showNative ? (
                  <>
                    {line.nativeReturnText}
                    <span className="block text-xxs text-text-tertiary font-sans">
                      {line.currency}
                    </span>
                  </>
                ) : (
                  <span className="text-xxs text-text-tertiary font-sans">
                    cote déjà dans la devise de compte
                  </span>
                )}
              </td>
              <td className="px-2 py-1.5 text-left">
                {line.covered ? (
                  <>
                    <span className="text-xxs text-text-secondary">
                      {line.peakSessionText} → {line.troughSessionText}
                    </span>
                    {line.sessionsAligned === false && (
                      <p className="text-xxs text-text-tertiary leading-relaxed">
                        Pas de séance aux dates exactes de l’épisode : la clôture retenue
                        est la précédente.
                      </p>
                    )}
                    {line.fxReason && (
                      <p className="text-xxs text-text-tertiary leading-relaxed">
                        {line.fxReason}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xxs text-text-secondary leading-relaxed">
                    {line.reason ?? 'Raison non servie'}
                  </p>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
