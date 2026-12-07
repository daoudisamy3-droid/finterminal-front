import { useParams } from 'react-router-dom';
import { useTickerRiskMetrics } from '../../hooks/useTickerRiskMetrics';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../../components/ui';
import VolatilityCard from '../../components/prices/VolatilityCard';
import ImpliedVolatilityCard from '../../components/risk/ImpliedVolatilityCard';
import VolatilityConesCard from '../../components/risk/VolatilityConesCard';
import IntradayVolatilityCard from '../../components/risk/IntradayVolatilityCard';
import LazySection from '../../components/macro/LazySection';
import SessionCloseLines from '../../components/portfolio/SessionCloseLines';
import {
  BenchmarkStrip,
  DrawdownBlock,
  RegressionBlock,
  TrailingBlock,
  VarBlock,
} from '../../components/risk/RiskBlocks';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { truncatedDetail } from '../../utils/truncatedHistory';

/**
 * Onglet Risque — `/risk-metrics` (back PR #102) et la volatilité GARCH.
 *
 * ## Pourquoi un onglet, et pas une section de « Prix & Graphique »
 *
 * Le payload porte cinq blocs (courbe sous l'eau sur 10 ans, VaR/CVaR, bêta
 * quotidien ET hebdomadaire, rendements glissants, hypothèses) : ajoutés sous
 * le graphique de prix, ils doublaient la hauteur d'un onglet dont la question
 * est « où en est le cours ». Ici la question est « combien ce titre peut-il
 * perdre, et comment bouge-t-il avec son marché ». La carte GARCH y a sa place
 * naturelle : la VaR historique et la volatilité conditionnelle H+1 sont deux
 * lectures du risque de la séance suivante, côte à côte.
 *
 * `VolatilityCard` garde son propre hook : une panne de `/risk-metrics` ne
 * l'emporte pas, et inversement.
 *
 * États, dans l'ordre maison : chargement → `unavailable` (404
 * `out_of_coverage`, moins de deux séances) → erreur (503 : source de prix en
 * panne, à retenter) → contenu.
 *
 * ## Deux vues (F2-a, tâche 1 du lot 2 du labo)
 *
 * La vue vient de l'adresse : `mesures` (`/risk-metrics` et la GARCH) ou
 * `volatilite` (cône, amplitude par heure, implicite). La seconde ne lit plus
 * `/risk-metrics` ; une clé absente ou inconnue ouvre les mesures.
 */
export default function RiskTab({ view }) {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  if (view === 'volatilite') return <VolatilityView upperSymbol={upperSymbol} />;
  return <MeasuresView upperSymbol={upperSymbol} />;
}

function MeasuresView({ upperSymbol }) {
  const { data: view, isLoading, isError, error } = useTickerRiskMetrics(upperSymbol);

  let body;
  if (isLoading) {
    body = (
      <div className="space-y-4">
        <LoadingSkeleton className="h-16" />
        <LoadingSkeleton className="h-72" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LoadingSkeleton className="h-40" />
          <LoadingSkeleton className="h-40" />
        </div>
      </div>
    );
  } else if (view?.state === 'unavailable') {
    body = (
      <DataUnavailable
        reason={
          view.reason ??
          'Historique de cours trop court pour mesurer un risque (moins de deux séances).'
        }
      />
    );
  } else if (isError || !view) {
    body = (
      <DataUnavailable
        reason={
          truncatedDetail(error) ??
          'Les mesures de risque n’ont pas pu être calculées (source de prix injoignable). Réessaie plus tard.'
        }
      />
    );
  } else {
    body = (
      <div className="space-y-4">
        <BenchmarkStrip view={view} />
        <SessionCloseLines lines={view.sessionLines} />
        <DrawdownBlock view={view} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2">
            <VarBlock view={view} />
          </div>
          <VolatilityCard symbol={upperSymbol} />
        </div>
        <RegressionBlock view={view} />
        <TrailingBlock view={view} />
        <div className="text-xxs text-text-tertiary space-y-1">
          <p>
            Calculé le {formatDateShort(view.computedAt)} sur la séance close du {formatDateShort(view.asOf)} ·{' '}
            {formatNumber(view.coverage?.sessions, 0)} séances chargées depuis le{' '}
            {formatDateShort(view.coverage?.first_session)} · estimateurs sur les{' '}
            {formatNumber(view.estimationYears, 0)} dernières années · {formatNumber(view.dividendsLoaded, 0)}{' '}
            coupons relus · devise {view.currency ?? '—'}
          </p>
          {/* Hypothèses servies VERBATIM : les reformuler ferait diverger deux
              descriptions du même compromis (même règle que `fx.approximation`). */}
          <ExpandableNote
            label={`Hypothèses de calcul (${formatNumber(view.assumptions.length, 0)})`}
            items={view.assumptions}
          />
        </div>
      </div>
    );
  }

  // Même condition que la branche « contenu » ci-dessus.
  const content = !isLoading && view?.state !== 'unavailable' && !isError && Boolean(view);
  return (
    <div className="p-4 sm:p-6 space-y-4">
      {body}
      {/* Hors contenu, la GARCH reste affichée seule : elle a son propre hook
          et ne dépend pas de /risk-metrics. */}
      {!content && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <VolatilityCard symbol={upperSymbol} />
        </div>
      )}
    </div>
  );
}

function VolatilityView({ upperSymbol }) {
  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* LES DEUX CASES DE FRONT #72, HORS DE `body` ET DANS CET ORDRE.
          Chacune a son propre hook : une panne de `/risk-metrics` ne les
          emporte pas, et inversement — même arbitrage que `VolatilityCard`.
          Elles sont donc rendues dans les quatre états de l'onglet, et pas
          seulement dans la branche « contenu » ; depuis F2-a elles forment
          leur propre vue, qui ne lit pas `/risk-metrics` du tout.

          L'ORDRE EST UNE DÉCISION. Le cône vient d'abord : il décrit la même
          grandeur que la carte GARCH juste au-dessus — une volatilité calculée
          sur des clôtures DÉJÀ observées — et les deux se lisent ensemble, le
          modèle projetant la séance suivante là où le cône situe la fenêtre
          courante dans son propre historique. La volatilité implicite vient
          ensuite, et en dernier, parce qu'elle n'est pas de la même nature :
          c'est un PRIX, extrait du prix auquel un contrat se négocie
          aujourd'hui. L'intercaler entre les deux mesures du passé inviterait
          à la lire comme une troisième version de la même chose. */}
      <VolatilityConesCard symbol={upperSymbol} />
      {/* Amplitude par heure de séance (R48-2) : une mesure du passé, donc
          avant la volatilité implicite, qui reste la dernière. Montée au
          défilement : la route relit cinq mois de barres horaires. */}
      <LazySection id="risk-intraday-volatility">
        {(visible) => <IntradayVolatilityCard symbol={upperSymbol} enabled={visible} />}
      </LazySection>
      <ImpliedVolatilityCard symbol={upperSymbol} />
    </div>
  );
}
