import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useTickerFundamentalsAsOf } from '../../hooks/useTickerFundamentalsAsOf';
import AsOfSection from '../../components/fundamentals/AsOfSection';
import { useAccountsCurrency } from '../../hooks/useAccountsCurrency';
import { useTickerFundamentals } from '../../hooks/useTickerFundamentals';
import { useTickerFundamentalsLong } from '../../hooks/useTickerFundamentalsLong';
import { useTickerFundamentalsTtm } from '../../hooks/useTickerFundamentalsTtm';
import {
  useTickerFundamentalsQuarters,
  useTickerFundamentalsQuarterly,
} from '../../hooks/useTickerFundamentalsQuarters';
import Quarters10qSection from '../../components/fundamentals/Quarters10qSection';
import { useTickerPresentedStatements } from '../../hooks/useTickerPresentedStatements';
import PresentedStatementsSection from '../../components/fundamentals/PresentedStatementsSection';
import { useTickerRevenueSegments } from '../../hooks/useTickerRevenueSegments';
import RevenueSegmentsSection from '../../components/fundamentals/RevenueSegmentsSection';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import FundamentalsTable from '../../components/fundamentals/FundamentalsTable';
import RevenueMarginsChart from '../../components/fundamentals/RevenueMarginsChart';
import DebtEquityChart from '../../components/fundamentals/DebtEquityChart';
import CashFlowChart from '../../components/fundamentals/CashFlowChart';
import LongHistoryChart from '../../components/fundamentals/LongHistoryChart';
import LongHistoryTable from '../../components/fundamentals/LongHistoryTable';
import DebtMaturitiesCard from '../../components/fundamentals/DebtMaturitiesCard';
import ProvenanceBanner from '../../components/coverage/ProvenanceBanner';
import CoverageRefusal from '../../components/coverage/CoverageRefusal';
import TtmSection from '../../components/fundamentals/TtmSection';
import EurEquivalentNote from '../../components/fundamentals/EurEquivalentNote';

// DEVISE DE PUBLICATION, PAS DE COTATION. Cet onglet n'affiche que des
// comptes publiés. Sur RIO.L, la devise de cotation est `GBp` et les
// comptes sont en `USD` : étiqueter un chiffre publié en dollars avec la
// devise de cotation serait faux d'une devise ET d'un facteur cent. Et sur NVO
// (profil FMP sans devise des comptes), le repli sur la cotation affichait des
// couronnes en dollars : `useAccountsCurrency` ne retombe plus jamais sur elle
// (F163).

// F1-e (tâche 7 du labo) : deux vues de 1 ACTIONS › Financiers montent cet
// écran, chacune sa part et ses seules requêtes. `etats` = l'agrégat glissant
// puis les trois états annuels (/fundamentals, /fundamentals/ttm) ;
// `historique-long` = la section longue seule (/fundamentals/long). L'onglet
// empilé d'avant lançait les trois à chaque ouverture. Clé absente ou
// inconnue : les états, la première vue.
export default function FundamentalsTab({ view }) {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  if (view === 'historique-long') return <LongHistoryView symbol={upperSymbol} />;
  if (view === 'trimestres') return <QuartersView symbol={upperSymbol} />;
  if (view === 'publies') return <PresentedView symbol={upperSymbol} />;
  if (view === 'segments') return <SegmentsView key={upperSymbol} symbol={upperSymbol} />;
  if (view === 'a-une-date') return <AsOfView key={upperSymbol} symbol={upperSymbol} />;
  return <StatementsView symbol={upperSymbol} />;
}

// F188 : les comptes tels que connus à une date (/fundamentals/as-of). La date
// vit dans l'adresse (`?date=2022-03-15`) : un lien copié rouvre la même
// lecture. Montée par titre (`key`) : une réponse n'est jamais celle d'un autre.
function AsOfView({ symbol }) {
  const [params, setParams] = useSearchParams();
  const date = params.get('date');
  const result = useTickerFundamentalsAsOf(symbol, date);
  const onDate = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set('date', value);
    else next.delete('date');
    setParams(next, { replace: true });
  };
  return (
    <div className="p-6 space-y-6">
      <AsOfSection date={date} onDate={onDate} result={result} today={localToday()} />
    </div>
  );
}

// La date du jour du poste, en AAAA-MM-JJ : borne du sélecteur seulement, le
// serveur reste juge (422 sur une date future).
function localToday() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// R35-2 : le chiffre d'affaires par segment et par zone (/revenue-segments).
// Montée par titre (`key`) : l'exercice choisi ne suit pas d'un titre à l'autre.
function SegmentsView({ symbol }) {
  const [selection, setSelection] = useState({ fiscalYearEnd: null, all: false });
  const result = useTickerRevenueSegments(symbol, selection);
  return (
    <div className="p-6 space-y-6">
      <RevenueSegmentsSection result={result} selection={selection} onSelect={setSelection} />
    </div>
  );
}

// R34-2 : les états tels que l'émetteur les présente (/presented-statements).
function PresentedView({ symbol }) {
  const result = useTickerPresentedStatements(symbol);
  return (
    <div className="p-6 space-y-6">
      <PresentedStatementsSection key={symbol} result={result} />
    </div>
  );
}

// R2-3 : le témoin 10-Q (/fundamentals/quarters) et, à côté, les trimestres
// Yahoo (/fundamentals?period=quarter). Yahoo n'est lu que si le témoin a
// des trimestres à mettre à côté : une cotation non US ne le lit pas.
function QuartersView({ symbol }) {
  const quartersResult = useTickerFundamentalsQuarters(symbol);
  const witness = quartersResult.data;
  const yahooResult = useTickerFundamentalsQuarterly(
    symbol,
    Boolean(witness && !witness.unavailable && witness.available)
  );
  return (
    <div className="p-6 space-y-6">
      <Quarters10qSection result={quartersResult} yahooResult={yahooResult} />
    </div>
  );
}

function LongHistoryView({ symbol }) {
  const currency = useAccountsCurrency(symbol);
  const longResult = useTickerFundamentalsLong(symbol);
  return (
    <div className="p-6 space-y-6">
      <LongHistorySection result={longResult} currency={currency} />
    </div>
  );
}

function StatementsView({ symbol: upperSymbol }) {
  const currency = useAccountsCurrency(upperSymbol);
  const {
    data: fundamentals,
    isLoading,
    isError,
  } = useTickerFundamentals(upperSymbol);
  const ttmResult = useTickerFundamentalsTtm(upperSymbol);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <LoadingSkeleton className="h-[320px]" />
        <LoadingSkeleton className="h-64" />
      </div>
    );
  }

  if (isError || !fundamentals) {
    return (
      <div className="p-6">
        <DataUnavailable reason="Aucune donnée fondamentale disponible pour ce ticker" />
      </div>
    );
  }

  const { years, income, balance, cashflow } = fundamentals;

  return (
    <div className="p-6 space-y-6">
      {/* L'AGRÉGAT GLISSANT EN TÊTE D'ONGLET, et c'est un arbitrage de lecture.
          C'est la grandeur la plus FRAÎCHE de la page — les trois états qui
          suivent sont annuels — et c'est aussi la seule dont la fenêtre peut
          être invérifiable. La mettre en bas l'aurait enterrée sous trois
          tableaux, alors que tout l'objet de ce bloc est qu'on ne puisse PAS
          lire « 61 793 M USD » sans voir du même coup que la fenêtre de RIO.L
          n'est démontrée sur aucun de ses postes.

          Son `equals_last_annual` ne dépend pas de cette proximité : la phrase
          NOMME l'arrêté de l'exercice clos, donc elle se lit seule. */}
      <TtmSection result={ttmResult} />

      <section className="space-y-4">
        <RevenueMarginsChart incomeRows={income} years={years} currency={currency} />
        <FundamentalsTable
          title="Compte de résultat"
          rows={income}
          years={years}
          currency={currency}
        />
      </section>

      <section className="space-y-4">
        <DebtEquityChart balanceRows={balance} years={years} currency={currency} />
        <FundamentalsTable
          title="Bilan"
          rows={balance}
          years={years}
          currency={currency}
        />
      </section>

      <section className="space-y-4">
        <CashFlowChart cashflowRows={cashflow} years={years} currency={currency} />
        <FundamentalsTable
          title="Flux de trésorerie"
          rows={cashflow}
          years={years}
          currency={currency}
        />
      </section>
    </div>
  );
}

function LongHistorySection({ result, currency }) {
  const { data, isLoading, isError } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-64" />;
  }
  // Hors couverture — et le refus dit SA raison, qui n'est plus la même selon
  // la famille depuis que le back a ouvert celle-ci hors US.
  if (data?.unavailable) {
    return <CoverageRefusal view={data.refusal} title="Historique long" />;
  }
  if (isError || !data || data.years.length === 0) {
    return <DataUnavailable reason="Historique long indisponible pour ce ticker" />;
  }

  // LA DEVISE VIENT DU PAYLOAD QUAND IL LA PORTE. `/fundamentals/long` sert sa
  // devise de publication ; la déduire du profil marchait, mais faisait
  // dépendre l'étiquette d'un chiffre publié d'une AUTRE réponse.
  const amountCurrency = data.currency ?? currency;

  return (
    <section className="space-y-4">
      <ProvenanceBanner
        provenance={data.provenance}
        depth={data.depth}
        currencyBasis={data.currencyBasis}
      />
      <DebtMaturitiesCard
        block={data.debtMaturities}
        debtByYear={data.concepts.find((c) => c.key === 'long_term_debt')?.byYear}
      />
      <LongHistoryChart data={data} currency={amountCurrency} />
      <EurEquivalentNote view={data.eurEquivalent} />
      <LongHistoryTable data={data} currency={amountCurrency} />
    </section>
  );
}
