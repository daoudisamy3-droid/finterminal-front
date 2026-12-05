import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { TrendingUp, Award, Shield, Coins } from 'lucide-react';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerRatios } from '../../hooks/useTickerRatios';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerDividendStats } from '../../hooks/useTickerDividendStats';
import { useTickerDcf } from '../../hooks/useTickerDcf';
import { useTickerValuationBands } from '../../hooks/useTickerValuationBands';
import { useTickerRelativeValuation } from '../../hooks/useTickerRelativeValuation';
import { useTickerShareholderReturns } from '../../hooks/useTickerShareholderReturns';
import { useTickerQuality } from '../../hooks/useTickerQuality';
import SolvencyBlock from '../../components/valuation/SolvencyBlock';
import InfoAmountsBlock from '../../components/valuation/InfoAmountsBlock';
import AlsoViewedBlock from '../../components/valuation/AlsoViewedBlock';
import { useTickerAlsoViewed } from '../../hooks/useTickerAlsoViewed';
import EquityValuationBlock from '../../components/valuation/EquityValuationBlock';
import JustifiedMultiplesBlock from '../../components/valuation/JustifiedMultiplesBlock';
import { useTickerEquityValuation } from '../../hooks/useTickerEquityValuation';
import { SOLVENCY_YEARS } from '../../components/valuation/solvencyLabels';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import LazySection from '../../components/macro/LazySection';
import ValuationCard from '../../components/valuation/ValuationCard';
import {
  DcfDirectBlock,
  FreeCashFlowBlock,
  NotApplicableBlock,
  ReverseDcfBlock,
  ValueCreationSpreadBlock,
  WaccBlock,
} from '../../components/valuation/IntrinsicValueBlocks';
import {
  PeersBlock,
  SectorBlock,
  ValuationBandsBlock,
} from '../../components/valuation/RelativeValuationBlocks';
import ShareholderReturnsBlock from '../../components/valuation/ShareholderReturnsBlock';
import { ModelSelectors, YearsSelector } from '../../components/valuation/ValuationSelectors';
import CoverageRefusal from '../../components/coverage/CoverageRefusal';
import {
  DEFAULT_HORIZON,
  DEFAULT_TERMINAL_GROWTH,
  VALUATION_DEFAULT_YEARS,
} from '../../components/valuation/labels';
import { formatNumber, formatPercent, formatCurrency } from '../../utils/format';
import { evEbitdaMultiple } from '../../utils/infoAmounts';
import { formatDateShort } from '../../utils/date';

const num = (v, decimals = 1) =>
  v !== null && v !== undefined && !isNaN(v) ? formatNumber(v, decimals) : '—';

const pct = (v, opts = {}) =>
  v !== null && v !== undefined && !isNaN(v)
    ? formatPercent(v, {
        alreadyPercent: false,
        withSign: false,
        decimals: 1,
        ...opts,
      })
    : '—';

/**
 * Coquille commune aux quatre blocs additifs : chargement, non-couverture,
 * erreur, contenu. La non-couverture passe AVANT l'erreur — un émetteur hors
 * du champ de la SEC n'est pas une panne, et l'annoncer comme telle enverrait
 * retenter quelque chose qui ne changera jamais.
 */
function Section({ query, title, skeletonClass = 'h-72', children }) {
  const { data: view, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className={skeletonClass} />;
  // LE REFUS DIT SA RAISON, ET ELLE DIFFÈRE D'UNE FAMILLE À L'AUTRE.
  // Ces cinq blocs partagent le code `out_of_coverage` avec les huit familles
  // réellement adossées à la SEC, mais plus la justification : hors US, quatre
  // d'entre eux invoquent la PROFONDEUR et `/relative-valuation` la taxonomie
  // de l'API `frames`. Un cadre maison parlant de couverture SEC contredirait le
  // `detail` rendu juste en dessous.
  if (view?.state === 'unavailable') {
    return <CoverageRefusal view={view} title={title} />;
  }
  if (isError || !view || view.state === 'error') {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        <DataUnavailable reason="Bloc non chargé (source ou serveur injoignable). Réessaie plus tard." />
      </div>
    );
  }
  return children(view);
}

/**
 * Onglet Valorisation.
 *
 * ## CE QUI PART, ET QUAND
 *
 * Quatre requêtes s'ajoutent aux trois cartes historiques, et AUCUNE ne part
 * avant que l'onglet soit ouvert : chaque onglet est une route, donc ce
 * composant n'est monté qu'ici. À l'intérieur, les trois blocs lourds sont
 * montés au défilement (`LazySection`), comme les sections de la page Macro,
 * pour ne pas payer quatre requêtes d'un coup à l'ouverture de l'onglet. Le
 * DCF part tout de suite, parce que c'est lui qu'on vient lire.
 *
 * ## L'ORDRE DES BLOCS EST UNE DÉCISION, PAS UNE MISE EN PAGE
 *
 * DCF inversé, puis coût du capital, puis DCF direct. Le DCF inversé n'affirme
 * aucune valeur : il dit quelle croissance le cours suppose, et c'est la
 * lecture par défaut. Le mettre après le DCF direct ferait du second la
 * réponse et du premier une nuance.
 *
 * ## POURQUOI LE RENDEMENT POUR L'ACTIONNAIRE EST ICI
 *
 * Cinq de ses colonnes sont un rapport au cours. Ce sont des grandeurs de
 * valorisation, pas des grandeurs comptables — l'onglet Fondamentaux sert des
 * séries publiées, sans prix. Et la carte « Dividendes » ci-dessus sert déjà un
 * taux de distribution TTM venu d'une autre source : les mettre sur le même
 * écran est ce qui les rend comparables plutôt que concurrentes. Depuis F2-a,
 * il a sa propre vue, et c'est la carte « Dividendes » des multiples qu'on
 * ouvre à côté.
 *
 * ## UNE VUE, SES SEULES REQUÊTES (F2-a, tâche 1 du lot 2 du labo)
 *
 * La vue vient de l'adresse (`view`, clé du manifeste) : `multiples` (les
 * quatre cartes, les montants des comptes, la solidité), `intrinseque` (DCF
 * inversé, coût du capital, DCF direct), `bandes`, `pairs` (et les
 * « consultés aussi », puis les multiples justifiés), `rendement-actionnaire`. Chacune est un
 * composant à part, avec ses hooks : ouvrir les bandes ne lit plus ni
 * `/ratios`, ni `/dcf`, ni `/quality`. Une clé absente ou inconnue ouvre les
 * multiples. Les blocs lourds gardent leur `LazySection`.
 */
export default function ValuationTab({ view }) {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  switch (view) {
    case 'intrinseque':
      return <IntrinsicView symbol={upperSymbol} />;
    case 'bandes':
      return <BandsView symbol={upperSymbol} />;
    case 'pairs':
      return <PeersView symbol={upperSymbol} />;
    case 'rendement-actionnaire':
      return <ShareholderReturnsView symbol={upperSymbol} />;
    default:
      return <MultiplesView upperSymbol={upperSymbol} />;
  }
}

function MultiplesView({ upperSymbol }) {
  const { data: profile } = useTickerProfile(upperSymbol);
  // Devise de COTATION : ces cartes portent des prix. Plus de dollar par
  // défaut — une devise absente rend un montant nu, pas un montant en $.
  const currency = profile?.currency ?? null;

  const ratiosQuery = useTickerRatios(upperSymbol);
  const { data: ratios, isLoading: ratiosLoading, isError: ratiosError } = ratiosQuery;
  const { data: quote } = useTickerQuote(upperSymbol);
  const { data: divStats } = useTickerDividendStats(upperSymbol);

  // Dernier exercice seul : le bloc de solidité ne lit que lui (R3-2).
  const solvencyQuery = useTickerQuality(upperSymbol, SOLVENCY_YEARS);

  if (ratiosLoading) {
    return (
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <LoadingSkeleton className="h-72" />
        <LoadingSkeleton className="h-72" />
        <LoadingSkeleton className="h-72" />
        <LoadingSkeleton className="h-72" />
      </div>
    );
  }

  // CARTE 1 — Valorisation
  const evEbitda = evEbitdaMultiple(ratios);
  const valuationMetrics = ratios
    ? [
        { label: 'P/E TTM', value: num(ratios.peTtm) },
        { label: 'P/E Forward', value: num(ratios.peForward) },
        { label: 'P/B', value: num(ratios.pb) },
        { label: 'P/S', value: num(ratios.ps) },
        {
          label: 'PEG',
          value: num(ratios.peg, 2),
          color:
            ratios.peg !== null && !isNaN(ratios.peg)
              ? ratios.peg < 1
                ? 'text-semantic-positive'
                : ratios.peg > 2
                ? 'text-semantic-negative'
                : undefined
              : undefined,
        },
        { label: 'EV/EBITDA', value: num(evEbitda.value), note: evEbitda.note },
        { label: 'EV/Revenue', value: num(ratios.evRevenue) },
        { label: 'Beta (5A)', value: num(quote?.beta || ratios.beta, 2) },
      ]
    : [];

  // CARTE 2 — Rentabilité
  const profitabilityMetrics = ratios
    ? [
        {
          label: 'ROE',
          value: pct(ratios.roe),
          color:
            ratios.roe !== null && !isNaN(ratios.roe)
              ? ratios.roe > 0.15
                ? 'text-semantic-positive'
                : ratios.roe < 0
                ? 'text-semantic-negative'
                : undefined
              : undefined,
        },
        { label: 'ROA', value: pct(ratios.roa) },
        // ROIC : lu dans `/quality` par le bloc « Solidité financière — comptes
        // publiés » ci-dessous (R3-2). La case lisait ici un nom FMP absent de
        // la source servie et restait « — » sur toute cotation.
        { label: 'Marge brute', value: pct(ratios.grossMargin) },
        { label: 'Marge opérationnelle', value: pct(ratios.operatingMargin) },
        {
          label: 'Marge nette',
          value: pct(ratios.netMargin),
          color:
            ratios.netMargin !== null && !isNaN(ratios.netMargin)
              ? ratios.netMargin > 0.1
                ? 'text-semantic-positive'
                : ratios.netMargin < 0
                ? 'text-semantic-negative'
                : undefined
              : undefined,
        },
      ]
    : [];

  // CARTE 3 — Solidité
  const normalizeDebtEquity = (v) => {
    if (v === null || v === undefined || isNaN(v)) return null;
    return v > 5 ? v / 100 : v;
  };
  const debtEquityNorm = normalizeDebtEquity(ratios?.debtEquity);

  const solidityMetrics = ratios
    ? [
        {
          label: 'Debt/Equity',
          value: num(debtEquityNorm, 2),
          color:
            debtEquityNorm !== null
              ? debtEquityNorm < 0.5
                ? 'text-semantic-positive'
                : debtEquityNorm > 2
                ? 'text-semantic-negative'
                : undefined
              : undefined,
        },
        {
          label: 'Current Ratio',
          value: num(ratios.currentRatio, 2),
          color:
            ratios.currentRatio !== null && !isNaN(ratios.currentRatio)
              ? ratios.currentRatio > 1.5
                ? 'text-semantic-positive'
                : ratios.currentRatio < 1
                ? 'text-semantic-negative'
                : undefined
              : undefined,
        },
        { label: 'Quick Ratio', value: num(ratios.quickRatio, 2) },
        // Dette / EBITDA et couverture des intérêts : lues dans `/quality`
        // (bloc `solvency`, back #259) par le bloc sous les cartes (R3-2), avec
        // statut et raison. Elles lisaient ici `netDebtToEBITDA` et
        // `interestCoverage`, que la source servie ne porte pas.
      ]
    : [];

  // CARTE 4 — Dividendes
  const dividendMetrics = ratios
    ? [
        {
          label: 'Rendement',
          value:
            ratios.dividendYield !== null &&
            ratios.dividendYield !== undefined &&
            !isNaN(ratios.dividendYield)
              ? formatPercent(ratios.dividendYield, {
                  alreadyPercent: true,
                  withSign: false,
                  decimals: 2,
                })
              : '—',
          color:
            ratios.dividendYield !== null &&
            ratios.dividendYield !== undefined &&
            !isNaN(ratios.dividendYield)
              ? ratios.dividendYield > 3
                ? 'text-semantic-positive'
                : undefined
              : undefined,
        },
        { label: 'Payout Ratio', value: pct(ratios.payoutRatio) },
        {
          label: 'Croissance 5A',
          value:
            divStats?.growthRate5Y !== null && divStats?.growthRate5Y !== undefined
              ? formatPercent(divStats.growthRate5Y, {
                  alreadyPercent: false,
                  withSign: true,
                  decimals: 1,
                }) + '/an'
              : '—',
          color:
            divStats?.growthRate5Y !== null && divStats?.growthRate5Y !== undefined
              ? divStats.growthRate5Y > 0.05
                ? 'text-semantic-positive'
                : divStats.growthRate5Y < 0
                ? 'text-semantic-negative'
                : undefined
              : undefined,
        },
        {
          label: 'Années consécutives',
          value: divStats?.yearsConsecutive ? `${divStats.yearsConsecutive} ans` : '—',
        },
        {
          label: 'Dernier dividende',
          value: divStats?.lastAmount ? formatCurrency(divStats.lastAmount, currency) : '—',
        },
        {
          label: 'Date ex-div',
          value: divStats?.lastExDate ? formatDateShort(divStats.lastExDate) : '—',
        },
      ]
    : [];

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {ratiosError || !ratios ? (
        <DataUnavailable reason="Aucun ratio disponible pour les quatre cartes de synthèse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ValuationCard title="Valorisation" icon={TrendingUp} metrics={valuationMetrics} />
          <ValuationCard title="Rentabilité" icon={Award} metrics={profitabilityMetrics} />
          <ValuationCard title="Solidité financière" icon={Shield} metrics={solidityMetrics} />
          <ValuationCard title="Dividendes" icon={Coins} metrics={dividendMetrics} />
        </div>
      )}

      {/* Les montants d'où dérivent EV/EBITDA et EV/Revenue (R9-2) : même
          requête `/ratios` que les cartes, aucun appel de plus. */}
      <InfoAmountsBlock query={ratiosQuery} />

      {/* Hors de la branche des ratios : une panne de `/ratios` n'éteint pas
          les comptes publiés, et inversement. */}
      <SolvencyBlock query={solvencyQuery} />
    </div>
  );
}

function IntrinsicView({ symbol }) {
  const [horizonYears, setHorizonYears] = useState(DEFAULT_HORIZON);
  const [terminalGrowth, setTerminalGrowth] = useState(DEFAULT_TERMINAL_GROWTH);
  const [equityRiskPremium, setEquityRiskPremium] = useState(null);
  const dcfQuery = useTickerDcf(symbol, { horizonYears, terminalGrowth, equityRiskPremium });

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* ===================== VALEUR INTRINSÈQUE ===================== */}
      <h2 className="text-xxs uppercase tracking-wider text-text-tertiary">
        Valeur intrinsèque — modèle sous hypothèses servies
      </h2>

      <ModelSelectors
        horizonYears={horizonYears}
        onHorizonYears={setHorizonYears}
        terminalGrowth={terminalGrowth}
        onTerminalGrowth={setTerminalGrowth}
        equityRiskPremium={equityRiskPremium}
        onEquityRiskPremium={setEquityRiskPremium}
        dimmed={dcfQuery.isPlaceholderData}
      />

      <Section query={dcfQuery} title="Valeur intrinsèque" skeletonClass="h-96">
        {(view) => (
          <div className={`space-y-4 ${dcfQuery.isPlaceholderData ? 'opacity-60' : ''}`}>
            {/* Phrase du serveur rendue telle quelle. */}
            {view.notice && (
              <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
                {view.notice}
              </p>
            )}

            {view.notApplicable ? (
              <NotApplicableBlock view={view} />
            ) : (
              <>
                {/* Le DCF inversé PASSE DEVANT. */}
                <ReverseDcfBlock view={view} />
                <WaccBlock view={view} />
                {/* L'écart ROIC − WACC vient JUSTE APRÈS le coût du capital :
                    il en est la soustraction, et le lecteur doit avoir les deux
                    jambes sous les yeux avant leur différence. */}
                <ValueCreationSpreadBlock view={view} />
                <FreeCashFlowBlock view={view} />
                <DcfDirectBlock view={view} />
              </>
            )}

            <p className="text-xxs text-text-tertiary">
              Exercice de référence {view.fiscalYear ?? '—'}, clos le{' '}
              {formatDateShort(view.fiscalPeriodEnd)} · séance de référence{' '}
              {formatDateShort(view.asOfSession)} · comptes {view.taxonomy ?? '—'} en{' '}
              {view.currency ?? '—'}
              {view.cik ? ` · CIK ${view.cik}` : ''}
            </p>
          </div>
        )}
      </Section>

      {/* DDM et résultat résiduel (R36-2) : APRÈS le DCF, monté au défilement,
          sa propre route et ses propres sélecteurs. Une panne de `/dcf`
          n'éteint pas ce bloc, et inversement. */}
      <LazySection id="valuation-equity-models">
        {(visible) => <EquityModelsSection symbol={symbol} visible={visible} />}
      </LazySection>
    </div>
  );
}

function EquityModelsSection({ symbol, visible }) {
  const [d0Basis, setD0Basis] = useState('ttm');
  const [stageOneYears, setStageOneYears] = useState(5);
  const query = useTickerEquityValuation(symbol, { d0Basis, stageOneYears }, visible);
  if (!visible) return <LoadingSkeleton className="h-96" />;
  return (
    <EquityValuationBlock
      query={query}
      d0Basis={d0Basis}
      onD0Basis={setD0Basis}
      stageOneYears={stageOneYears}
      onStageOneYears={setStageOneYears}
    />
  );
}

// ===================== VALORISATION RELATIVE =====================
// Deux vues, et chacune son propre `years` : la profondeur choisie pour les
// bandes ne règle plus en silence celle du rendement pour l'actionnaire.
function RelativeHeading({ children }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <h2 className="text-xxs uppercase tracking-wider text-text-tertiary">
        Valorisation relative — coordonnées, sans hypothèse
      </h2>
      {children}
    </div>
  );
}

function BandsView({ symbol }) {
  const [years, setYears] = useState(VALUATION_DEFAULT_YEARS);
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <RelativeHeading>
        <YearsSelector years={years} onYears={setYears} />
      </RelativeHeading>
      <LazySection id="valuation-bands">
        {(visible) => <BandsSection symbol={symbol} years={years} visible={visible} />}
      </LazySection>
    </div>
  );
}

function PeersView({ symbol }) {
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <RelativeHeading />
      <LazySection id="valuation-relative">
        {(visible) => <RelativeSection symbol={symbol} visible={visible} />}
      </LazySection>

      {/* À côté des pairs, jamais dedans (R37-2) : un comportement de lecteurs,
          pas une industrie — aucune de ces lignes n'entre dans une médiane. */}
      <LazySection id="valuation-also-viewed">
        {(visible) => <AlsoViewedSection symbol={symbol} visible={visible} />}
      </LazySection>

      {/* Multiples justifiés (R38-2) : après les pairs, sa croissance
          implicite d'abord. Même route et même clé que les modèles de fonds
          propres d'Intrinsèque (paramètres par défaut). */}
      <LazySection id="valuation-justified-multiples">
        {(visible) => <JustifiedMultiplesSection symbol={symbol} visible={visible} />}
      </LazySection>
    </div>
  );
}

function JustifiedMultiplesSection({ symbol, visible }) {
  const query = useTickerEquityValuation(symbol, {}, visible);
  if (!visible) return <LoadingSkeleton className="h-72" />;
  return <JustifiedMultiplesBlock query={query} />;
}

function ShareholderReturnsView({ symbol }) {
  const [years, setYears] = useState(VALUATION_DEFAULT_YEARS);
  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* ===================== RENDEMENT ACTIONNAIRE ===================== */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-xxs uppercase tracking-wider text-text-tertiary">
          Rendement pour l’actionnaire
        </h2>
        <YearsSelector years={years} onYears={setYears} />
      </div>

      <LazySection id="valuation-shareholder-returns">
        {(visible) => (
          <ShareholderReturnsSection symbol={symbol} years={years} visible={visible} />
        )}
      </LazySection>
    </div>
  );
}

// Les trois sections lourdes, chacune avec son hook, monté seulement quand la
// section entre à l'écran. Écrites hors du composant principal pour que le
// hook ne soit pas appelé conditionnellement.
function BandsSection({ symbol, years, visible }) {
  const query = useTickerValuationBands(symbol, years, visible);
  if (!visible) return <LoadingSkeleton className="h-96" />;
  return (
    <Section query={query} title="Bandes historiques de multiples" skeletonClass="h-96">
      {(view) => (
        <div className={query.isPlaceholderData ? 'opacity-60' : ''}>
          <ValuationBandsBlock view={view} symbol={symbol} />
        </div>
      )}
    </Section>
  );
}

function RelativeSection({ symbol, visible }) {
  const query = useTickerRelativeValuation(symbol, visible);
  if (!visible) return <LoadingSkeleton className="h-64" />;
  return (
    <Section query={query} title="Comparaison aux pairs" skeletonClass="h-64">
      {(view) => (
        <div className="space-y-4">
          <PeersBlock view={view} />
          <SectorBlock view={view} />
        </div>
      )}
    </Section>
  );
}

function AlsoViewedSection({ symbol, visible }) {
  const query = useTickerAlsoViewed(symbol, visible);
  if (!visible) return <LoadingSkeleton className="h-48" />;
  return <AlsoViewedBlock query={query} />;
}

function ShareholderReturnsSection({ symbol, years, visible }) {
  const query = useTickerShareholderReturns(symbol, years, visible);
  if (!visible) return <LoadingSkeleton className="h-64" />;
  return (
    <Section query={query} title="Rendement pour l’actionnaire" skeletonClass="h-64">
      {(view) => (
        <div className={query.isPlaceholderData ? 'opacity-60' : ''}>
          <ShareholderReturnsBlock view={view} />
        </div>
      )}
    </Section>
  );
}
