import {
  KPICard,
  TrendBadge,
  MetricRow,
  SectionHeader,
  DataUnavailable,
  LoadingSkeleton,
} from '../components/ui';
import RiskSection from '../components/portfolio/RiskSection';
import StressHistoricalSection from '../components/portfolio/StressHistoricalSection';
import PerformanceHeader from '../components/portfolio/PerformanceHeader';
import PortfolioValueChart from '../components/portfolio/PortfolioValueChart';
import PerformanceCard from '../components/portfolio/PerformanceCard';
import CashCard from '../components/portfolio/CashCard';
import SectorExposureCard from '../components/portfolio/SectorExposureCard';
import TransactionForm from '../components/portfolio/TransactionForm';
import TransactionsTable from '../components/portfolio/TransactionsTable';
import WatchlistSection from '../components/portfolio/WatchlistSection';
import BenchmarkSection from '../components/portfolio/BenchmarkSection';
import HalalEtfCostsCard from '../components/portfolio/HalalEtfCostsCard';
import OrderTicketSection from '../components/portfolio/OrderTicketSection';
import SizingSection from '../components/portfolio/SizingSection';
import CapitalGainsCard from '../components/portfolio/CapitalGainsCard';
import DividendsByCountryCard from '../components/portfolio/DividendsByCountryCard';
import TaxSheetCard from '../components/portfolio/TaxSheetCard';
import DcaSection from '../components/portfolio/dca/DcaSection';
import DividendsCalendarCard from '../components/portfolio/dca/DividendsCalendarCard';
import EurUsdCard from '../components/portfolio/EurUsdCard';
import AllLinesDetails from '../components/portfolio/AllLinesDetails';
import RealizedNotes from '../components/portfolio/RealizedNotes';
import UnrecordedDividends from '../components/portfolio/UnrecordedDividends';
import TransactionImport from '../components/portfolio/TransactionImport';
import MacroContextCard from '../components/portfolio/MacroContextCard';
import CloseCheckCard from '../components/portfolio/CloseCheckCard';
import DataTable from '../components/table/DataTable';
import Panel from '../components/panel/Panel';
import BlockGroup from '../components/panel/BlockGroup';
import LazySection from '../components/macro/LazySection';
import { usePortfolioSummary } from '../hooks/usePortfolioSummary';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { allLinesView } from '../utils/allLines';
import { openLineRealizedText, realizedView } from '../utils/realizedPnl';
import { missingValueNote, soldLineNote, unvaluedLine, unvaluedNotes } from '../utils/unvaluedLine';
import { dividendCell, totalPnlMissingReason } from '../utils/dividendStatus';
import { RECEIVED_DIVIDENDS_LABEL, soldDividendsSentence } from '../utils/soldDividends';
import { formatCurrency, formatNumber, formatPercent } from '../utils/format';
import { formatRelativeTime } from '../utils/date';
import {
  fxSourceLabel,
  marketStateLabel,
  priceSourceLabel,
} from '../components/portfolio/labels';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

/**
 * Ce que vaut le prix affiché : son heure, et l'état de la place.
 *
 * Trois cas, et le troisième est le seul qui demandait de la réflexion :
 *
 * 1. Prix de séance horodaté → l'heure relative suffit, elle dit la fraîcheur.
 * 2. Prix de repli (clôture précédente) → le back met `price_priced_at` à
 *    `null` À DESSEIN : `regularMarketTime` horodate la séance en cours, pas
 *    la précédente, et servir cette heure-là désignerait le mauvais jour.
 *    L'absence d'heure est donc une information, pas un trou — d'où le
 *    libellé tiré de `price_source`.
 * 3. Ni l'un ni l'autre → rien. Une ligne non valorisée porte déjà « — » sur
 *    son prix ; ajouter un état sous un tiret n'apprendrait rien.
 */
function PriceStamp({ row }) {
  const state = marketStateLabel(row.market_state);
  const fallback = priceSourceLabel(row.price_source);

  const when = row.price_priced_at
    ? formatRelativeTime(row.price_priced_at)
    : fallback;

  if (!when && !state) return null;

  return (
    <span className="text-xxs text-text-tertiary font-sans normal-case whitespace-normal">
      {[when, state].filter(Boolean).join(' · ')}
    </span>
  );
}

/** La valeur d'une cellule, et une note dessous quand il y en a une. */
function NotedCell({ value, note }) {
  if (!note) return value;
  return (
    <div className="flex flex-col items-end">
      <span>{value}</span>
      <span className="text-xxs text-text-tertiary font-sans normal-case whitespace-normal">{note}</span>
    </div>
  );
}

// F103 : divisions non lues, la quantité et le PRU ne sont pas à l'échelle du cours.
const ordersNote = (row) => (unvaluedLine(row)?.fromOrders ? 'd’après les ordres' : null);

// Les NEUF sous-onglets de 3 PORTEFEUILLE, dans l'ordre du manifeste : la clé
// est le `panel` que l'adresse passe (`/portefeuille/risque` → `risque`). La
// barre est celle de la coquille (F1-f-2) ; la page n'en a plus, et ne garde
// aucune copie du sous-onglet dans un état local : elle lit `panel` à chaque
// rendu, la route ne la remontant pas d'un sous-onglet à l'autre.
//
// Chaque panneau ne monte QUE ses blocs, donc que leurs requêtes. Avant, les
// cinq premiers étaient une seule page : ouvrir le portefeuille lançait
// /summary, /history, /benchmark, /performance, /risk, /stress/historical et
// /transactions d'un coup, et une panne de /summary cachait aussi le
// formulaire de saisie et le registre, qui n'en dépendent pas. Désormais seuls
// Synthèse, Transactions (positions clôturées) et DCA lisent /summary.
const PANELS = [
  { id: 'synthese', Panel: SynthesePanel },
  { id: 'performance', Panel: PerformancePanel },
  { id: 'risque', Panel: RisquePanel },
  { id: 'transactions', Panel: TransactionsPanel },
  { id: 'dca', Panel: DcaPanel },
  // La watchlist, le benchmark, la fiche d'ordre et la taille sont HORS de la
  // garde de `/summary`, à dessein : chacun a son propre hook. `active` câble
  // le `enabled` des hooks du benchmark, de la fiche et de la taille.
  { id: 'watchlist', Panel: WatchlistSection },
  { id: 'fiche-ordre', Panel: () => <OrderTicketSection active /> },
  { id: 'taille', Panel: () => <SizingSection active /> },
  // F52 à F54 : la déclaration d'impôts, chaque bloc son hook, sans /summary.
  { id: 'fiscalite', Panel: FiscalitePanel },
];

function FiscalitePanel() {
  return (
    <div className="space-y-6">
      <CapitalGainsCard />
      <DividendsByCountryCard />
      <TaxSheetCard />
    </div>
  );
}

// `panel` : le sous-onglet qu'ouvre l'adresse ; inconnu ou absent → Synthèse.
export default function PortfolioPage({ panel = 'synthese' }) {
  const { Panel } = PANELS.find((p) => p.id === panel) ?? PANELS[0];
  return (
    <div className="p-6">
      <Panel />
    </div>
  );
}

/**
 * La garde de `/summary` pour les panneaux qui le lisent : chargement, panne,
 * puis le contenu. Les panneaux qui ne le lisent pas ne l'appellent pas.
 */
function SummaryGate({ children, skeleton = <PortfolioSkeleton />, reason = 'Impossible de charger le portefeuille' }) {
  const { data, isLoading, isError } = usePortfolioSummary();
  if (isLoading) return skeleton;
  if (isError || !data) return <DataUnavailable reason={reason} />;
  return children(data);
}

function SynthesePanel() {
  return (
    <div className="space-y-6">
      <SummaryGate>{(data) => <SyntheseContent data={data} />}</SummaryGate>
      {/* COURS VÉRIFIÉS (F176) — les clôtures qui valorisent ces lignes,
          recoupées par une seconde source. HORS de la garde de /summary :
          son propre hook, ses propres états. Au défilement : à froid la route
          lit deux sources ligne par ligne, en série. */}
      <LazySection id="synthese-cours-verifies">
        {(visible) => <CloseCheckCard enabled={visible} />}
      </LazySection>
    </div>
  );
}

// La carte de performance, puis le fonds contre lequel on la lit. Deux blocs
// AUTONOMES (leurs propres hooks, leurs propres états), donc hors de la garde.
// La carte dit elle-même que la courbe de valeur de la Synthèse n'est PAS une
// performance (versements compris).
function PerformancePanel() {
  return (
    <div className="space-y-6">
      <PerformanceCard />
      <BenchmarkSection active />
      {/* R52-2 : ce que coûtent et ont rendu les fonds halal US, d'après leurs
          rapports annuels ; monté au défilement, il ne lit rien du portefeuille. */}
      <LazySection id="performance-frais-fonds-halal">
        {(visible) => <HalalEtfCostsCard active={visible} />}
      </LazySection>
    </div>
  );
}

function PortfolioSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <LoadingSkeleton key={i} className="h-[100px]" />
        ))}
      </div>
      <LoadingSkeleton className="h-72" />
    </div>
  );
}

/**
 * Portefeuille › Synthèse : l'en-tête (taux, provenance), la performance et la
 * courbe de valeur, les totaux, l'exposition sectorielle, les positions
 * ouvertes. La saisie, le risque et les clôturées ont leur sous-onglet.
 */
function SyntheseContent({ data }) {
  const {
    base_currency,
    fx_rate_eurusd,
    fx_source,
    fx_as_of,
    pricing,
    open_positions,
    totals,
  } = data;
  // Lignes vendues comprises (F98) : `total_pnl_eur` ne compte que les ouvertes.
  const all = allLinesView(totals);
  const realized = realizedView(data);
  const missing = missingValueNote(data);
  const unvalued = unvaluedNotes(open_positions);

  const positionColumns = [
    {
      key: 'ticker',
      label: 'Position',
      align: 'left',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-text-primary font-semibold">{row.ticker}</span>
          <span className="text-xxs text-text-tertiary font-sans normal-case whitespace-normal">
            {row.company}
          </span>
        </div>
      ),
    },
    {
      key: 'currency',
      label: 'Devise',
      align: 'center',
      render: (row) => (
        <span className="inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-secondary text-xxs">
          {row.currency || '—'}
        </span>
      ),
    },
    {
      key: 'quantity',
      label: 'Qté',
      align: 'right',
      render: (row) => (
        <NotedCell value={formatNumber(row.quantity, row.quantity < 10 ? 4 : 2)} note={ordersNote(row)} />
      ),
    },
    {
      key: 'pru_native',
      label: 'PRU',
      align: 'right',
      // En devise de cotation, une par ligne (USD, EUR, GBp) : trier ces
      // montants rangerait 7 327 pence au-dessus de 158 $. Pas de tri sur les
      // trois colonnes natives ; les colonnes en euros, elles, se trient.
      sortable: false,
      render: (row) => (
        <NotedCell value={formatCurrency(row.pru_native, row.currency)} note={ordersNote(row)} />
      ),
    },
    {
      key: 'invested_eur',
      label: 'Investi €',
      align: 'right',
      render: (row) => formatCurrency(row.invested_eur, 'EUR'),
    },
    {
      // Le prix, ET ce qu'il vaut : son heure et l'état de la place. Servis par
      // l'API depuis la PR back #32, lus nulle part. En séance le prix bouge
      // encore ; hors séance il est figé, et un lecteur qui compare à son
      // courtier doit savoir lequel des deux il regarde.
      key: 'current_price_native',
      label: 'Prix actuel',
      align: 'right',
      sortable: false,
      render: (row) => (
        <div className="flex flex-col items-end">
          <span>{formatCurrency(row.current_price_native, row.currency)}</span>
          <PriceStamp row={row} />
        </div>
      ),
    },
    {
      key: 'current_value_eur',
      label: 'Valeur €',
      align: 'right',
      // F103 : pourquoi la valeur manque, dit là où elle manque.
      render: (row) => (
        <NotedCell value={formatCurrency(row.current_value_eur, 'EUR')} note={unvaluedLine(row)?.short} />
      ),
    },
    {
      // Le poids vient de `/summary`, PAS de `/risk`. Les deux existent et
      // diffèrent : `/risk` calcule les siens à la clôture `as_of`, mesuré
      // jusqu'à 0,90 point d'écart sur AIXA. Afficher celui de `/risk` ici
      // mélangerait les deux valorisations, et le recalculer côté écran
      // rouvrirait le défaut que cette PR ferme.
      key: 'weight',
      label: 'Poids',
      align: 'right',
      render: (row) => formatPercent(row.weight, { withSign: false }),
    },
    {
      key: 'capital_pnl_pct',
      label: 'Perf actif',
      align: 'right',
      render: (row) => <TrendBadge value={row.capital_pnl_pct} />,
    },
    {
      key: 'fx_effect_eur',
      label: 'Effet devise €',
      align: 'right',
      render: (row) => {
        if (row.fx_effect_eur === null || row.fx_effect_eur === undefined) {
          return <span className="text-text-tertiary">—</span>;
        }
        if (row.fx_effect_eur === 0) {
          return <span className="text-text-tertiary">{formatCurrency(0, 'EUR')}</span>;
        }
        return (
          <span className={pnlColor(row.fx_effect_eur)}>
            {row.fx_effect_eur > 0 ? '+' : ''}
            {formatCurrency(row.fx_effect_eur, 'EUR')}
          </span>
        );
      },
    },
    {
      key: 'dividends_native',
      label: 'Dividendes',
      align: 'right',
      sortable: false,
      // F168-1 (Z3-2) : lu avec `dividends_status`, servi depuis la v7. Un
      // zéro MESURÉ (`none_detached`) s'écrit à zéro avec sa raison ; un
      // dividende non saisi ou un calendrier non lu reste « — », avec la
      // sienne. Le montant perçu garde son rendement sur prix de revient.
      render: (row) => {
        const cell = dividendCell(row);
        if (!cell.sub) {
          return <span className={cell.text === '—' ? 'text-text-tertiary' : undefined}>{cell.text}</span>;
        }
        return (
          <div className="flex flex-col items-end">
            <span className={cell.text === '—' ? 'text-text-tertiary' : undefined}>{cell.text}</span>
            <span className="text-xxs text-text-tertiary font-sans normal-case whitespace-normal">
              {cell.sub}
            </span>
          </div>
        );
      },
    },
    {
      // SERVI par le back depuis la PR #62, plus recalculé ici.
      //
      // L'écran assemblait `(capital ?? 0) + (dividendes ?? 0) + (change ?? 0)`
      // : trois `?? 0` qui traitent un terme MANQUANT comme un terme NUL, sur
      // la colonne la plus lue de la page. Le résultat n'était pas approximatif,
      // il était faux d'un montant inconnu. Un total nul se dit « — ».
      //
      // Le pourcentage en dessous est `total_pnl_pct_eur`, PAS
      // `total_return_pct` : ce dernier est en devise native et hors change,
      // et le poser sous un montant en euros ferait se contredire deux
      // cellules voisines de 0,6 point. L'identité qui les sépare est
      //     total_pnl_pct_eur = total_return_pct + fx_effect_eur / invested_eur
      // et elle est verrouillée par un test côté back.
      key: 'total_pnl_eur',
      label: 'P&L total €',
      align: 'right',
      render: (row) => {
        // F99 : une ligne allégée porte le résultat de ses ventes (D132), qui
        // n'est PAS dans le montant au-dessus — et reste dit quand ce montant
        // manque (mesuré sur la fixture : RIO, dividende non saisi, « — »).
        const sold = openLineRealizedText(row);
        const soldLine = sold && (
          <span className="text-xxs text-text-tertiary font-sans normal-case whitespace-normal">
            {sold}
          </span>
        );
        if (row.total_pnl_eur === null || row.total_pnl_eur === undefined) {
          // F168-1 : la raison du « — » quand c'est le dividende qui manque.
          const missing = totalPnlMissingReason(row);
          if (!soldLine && !missing) return <span className="text-text-tertiary">—</span>;
          return (
            <div className="flex flex-col items-end">
              <span className="text-text-tertiary">—</span>
              {missing && (
                <span className="text-xxs text-text-tertiary font-sans normal-case whitespace-normal">
                  {missing}
                </span>
              )}
              {soldLine}
            </div>
          );
        }
        return (
          <div className="flex flex-col items-end">
            <span className={pnlColor(row.total_pnl_eur)}>
              {row.total_pnl_eur > 0 ? '+' : ''}
              {formatCurrency(row.total_pnl_eur, 'EUR')}
            </span>
            <span className="text-xxs text-text-tertiary font-sans normal-case">
              {formatPercent(row.total_pnl_pct_eur)}
            </span>
            {soldLine}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* EN-TÊTE — le taux, sa PROVENANCE et son heure.
          Le taux était servi seul : un chiffre sans source ni horodatage, que
          le lecteur ne pouvait ni recouper ni dater. `fx_source` et `fx_as_of`
          étaient servis par l'API et n'étaient lus nulle part. */}
      <div>
        <h1 className="text-xl font-semibold text-text-primary">Portefeuille</h1>
        <p className="text-xs text-text-secondary mt-1">
          Devise de base : {base_currency || 'EUR'} · Taux EUR/USD :{' '}
          <span className="font-mono font-tabular">
            {formatNumber(fx_rate_eurusd, 4)}
          </span>
          {fxSourceLabel(fx_source) && <> ({fxSourceLabel(fx_source)})</>}
          {fx_as_of && (
            <>
              {' '}
              · relevé {formatRelativeTime(fx_as_of)}
            </>
          )}
        </p>
        {/* La phrase du back est servie TELLE QUELLE. Elle explique pourquoi
            cette page et /risk affichent deux prix différents pour la même
            ligne pendant une séance. La reformuler ici ferait diverger deux
            descriptions du même compromis — même règle que la note
            d'approximation de change dans RiskSection. */}
        {pricing?.note && (
          <p className="text-xxs text-text-tertiary mt-1 max-w-3xl leading-relaxed">
            {pricing.note}
          </p>
        )}
      </div>

      {/* PERFORMANCE — les deux taux, leur écart, et les deux courbes.
          EN TÊTE DE LA SYNTHÈSE, avant les totaux : c'est la question qu'on
          vient poser à cette page. Les deux blocs sont AUTONOMES — leurs
          propres hooks, leurs propres états — donc une panne de /history ou
          de /benchmark ne peut pas emporter le portefeuille lui-même. */}
      <PerformanceHeader unpricedLines={totals?.unpriced_lines} />
      <PortfolioValueChart />

      {/* BLOC RÉSUMÉ GLOBAL

          QUATRE cartes KPI sur la première ligne, et « Détail du P&L » sur la
          seconde. La rangée en portait trois plus le détail ; les liquidités
          sont un TOTAL au même titre que la valeur ou l'investi, donc elles
          prennent la quatrième place et le détail descend. C'est lui qui y
          gagne : quatre `MetricRow` sur un quart de largeur étaient serrés,
          ils tiennent sur une demie. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="grid" data-testid="portfolio-value">
          <KPICard
            label="Valeur actuelle"
            value={formatCurrency(totals?.current_value_eur, 'EUR')}
            footer={missing}
          />
        </div>
        <KPICard
          label="Investi total"
          value={formatCurrency(totals?.invested_eur, 'EUR')}
        />
        <div className="grid" data-testid="all-lines">
          <KPICard
            label="P&L total depuis l’origine"
            value={<span className={pnlColor(all.pnlEur)}>{all.pnlText}</span>}
            footer={<AllLinesDetails view={all} />}
          />
        </div>
        {/* LES TROIS CHAMPS CASH VIVENT DANS `totals`, PAS À LA RACINE —
            `fx_as_of`, lui, EST à la racine. Confondre les deux est un défaut
            RÉEL, mesuré le 2026-08-23 : lus à la racine, les trois arrivent en
            `undefined`, la carte prend sa branche « absente » sans raison ni
            diagnostic, et affiche une absence qui n'est plus nommée — ce que
            cette carte existe précisément pour éviter. Rien ne lève : trois
            `undefined` traversent en silence. `check:series` et `check:cash`
            échouent tous deux si on les relit au mauvais endroit.

            ET LE TAUX APPARAÎT DEUX FOIS SUR CETTE PAGE, sciemment. L'en-tête
            annonce `1 € = 1,1601 $` avec sa source et son âge : c'est le taux
            auquel les POSITIONS sont valorisées. La carte annonce
            `1 $ = 0,8620 €`, qui est `cash_diagnostics.spot_usd_to_eur` : le
            taux avec lequel le back a converti la poche dollar pour produire
            CE chiffre-là. Même nombre inversé, deux questions — et sans lui,
            `cash_eur` n'est pas recoupable. La SOURCE, elle, n'est nommée
            qu'une fois, en en-tête : la répéter ici serait la redite
            gratuite. */}
        <CashCard
          cashEur={totals?.cash_eur}
          unavailableReason={totals?.cash_unavailable_reason}
          diagnostics={totals?.cash_diagnostics}
          fxAsOf={fx_as_of}
        />

        <div className="bg-bg-card border border-border rounded-card p-4 md:col-span-2">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Détail du P&L
          </div>
          <MetricRow
            label="Plus-value capital"
            value={
              <span className={pnlColor(totals?.capital_pnl_eur)}>
                {formatCurrency(totals?.capital_pnl_eur, 'EUR')}
              </span>
            }
          />
          <MetricRow
            label={RECEIVED_DIVIDENDS_LABEL}
            value={formatCurrency(totals?.dividends_eur, 'EUR')}
          />
          {/* F168-2 : le total ne compte que les lignes détenues ; celles
              vendues qui ont perçu sont nommées, en devise. */}
          <SoldDividendsNote closed={data.closed_positions} />
          {/* F51 : le total au-dessus ne compte que ce qui est saisi. */}
          <UnrecordedDividends />
          <MetricRow
            label="Effet devise"
            value={
              <span
                className={pnlColor(totals?.fx_effect_eur)}
                title="Impact du change EUR/USD sur tes positions en USD"
              >
                {formatCurrency(totals?.fx_effect_eur, 'EUR')}
              </span>
            }
          />
          <MetricRow
            label="P&L réalisé (vendues)"
            value={
              <span className={pnlColor(realized.value)}>
                {formatCurrency(realized.value, 'EUR')}
              </span>
            }
          />
          {/* F99 : la règle de change du montant (D132 : chaque opération à
              son change), et les ventes de lignes encore détenues qu'il compte. */}
          <RealizedNotes view={realized} />
          {missing && (
            <p className="mt-2 text-xxs text-text-tertiary leading-relaxed">
              Plus-value et effet devise : {missing.charAt(0).toLowerCase() + missing.slice(1)}
            </p>
          )}
        </div>
      </div>

      {/* EXPOSITION SECTORIELLE — un bloc de `totals`, au rang des totaux.

          `currency_exposure` et `concentration` sont servis par le même
          `totals` et ne sont affichés NULLE PART sur cette page : il n'existe
          donc pas de « rang de l'exposition par devise » auquel s'aligner. La
          carte prend le rang que son payload lui donne — juste après les cartes
          de totaux et le détail du P&L, avant les lignes qu'elle répartit.

          AUCUN appel réseau : le bloc voyage dans le payload de `/summary` déjà
          chargé par la page. Rien à attendre, donc rien à retarder — et une
          forme antérieure à v11 n'y produit qu'une phrase. */}
      <SectorExposureCard totals={totals} />

      {/* POSITIONS OUVERTES */}
      <div>
        <SectionHeader title="Positions ouvertes" />
        {open_positions && open_positions.length > 0 ? (
          <div className="bg-bg-card border border-border rounded-card overflow-hidden">
            <DataTable columns={positionColumns} rows={open_positions} sortable compact />
          </div>
        ) : (
          <DataUnavailable reason="Aucune position ouverte" />
        )}
        {/* Le complément honnête de la colonne Poids. Une ligne non valorisée
            sort du dénominateur : les poids restants somment toujours à 100 %,
            mais sur un SOUS-ENSEMBLE, donc chacun est surévalué. Sans cette
            phrase, 100 % sur trois lignes de quatre se lit comme un
            portefeuille complet. Rien ne s'affiche quand tout est valorisé —
            un avertissement permanent finit par ne plus être lu. */}
        {unvalued.map((text) => (
          <p key={text} className="text-xxs text-text-secondary mt-2 leading-relaxed">
            {text}
          </p>
        ))}
        {totals?.unpriced_lines > 0 && (
          <p className="text-xxs text-text-tertiary mt-2 leading-relaxed">
            {totals.unpriced_lines === 1
              ? 'Une ligne n’est pas valorisée : les poids ci-dessus se rapportent aux seules lignes valorisées, et sont donc surévalués.'
              : `${totals.unpriced_lines} lignes ne sont pas valorisées : les poids ci-dessus se rapportent aux seules lignes valorisées, et sont donc surévalués.`}
          </p>
        )}
      </div>

    </div>
  );
}

/** Portefeuille › Risque : deux sections autonomes, sans /summary. */
function RisquePanel() {
  // Bascule « Tout / un seul » (F3-d) : chaque bloc garde son cadre et ses
  // états ; isolé, un bloc est seul à se monter, donc seul à lire sa route.
  const blocks = [
    {
      id: 'risque',
      label: 'Risque',
      // RISQUE — section autonome : son propre hook, ses propres états.
      render: () => <RiskSection />,
    },
    {
      id: 'stress',
      label: 'Stress tests historiques',
      // STRESS TESTS HISTORIQUES — juste après le risque, et c'est le même
      // sujet vu par l'autre bout : le risque mesure la dispersion des
      // rendements RÉCENTS, les épisodes montrent ce que l'exposition
      // d'aujourd'hui aurait subi dans trois marchés passés. Les deux partent
      // des MÊMES poids (le back le déclare : `weights.same_basis_as` vaut
      // `/portfolio/risk`). Section AUTONOME : son propre hook, ses propres
      // états, et c'est la route la plus chère de la page à froid côté back.
      render: () => <StressHistoricalSection />,
    },
    {
      id: 'macro',
      label: 'Contexte macro',
      // MES TITRES FACE AUX INDICES ET MATIÈRES (F2-f) — la variation du jour
      // de ce à quoi chaque ligne est rattachée. Au défilement : une requête de
      // plus, après les deux plus chères de la page. Cadre commun (F3-c).
      render: () => (
        <Panel title="Mes titres face aux indices et matières">
          <LazySection id="risque-indices-matieres">
            {(visible) => <MacroContextCard enabled={visible} />}
          </LazySection>
        </Panel>
      ),
    },
  ];
  return <BlockGroup id="portefeuille-risque" label="Blocs du risque" layout="stack" blocks={blocks} />;
}

/**
 * Portefeuille › Transactions : la saisie, le registre, puis les positions
 * clôturées. Le formulaire et le registre ont leurs propres hooks : seules les
 * clôturées lisent /summary, et sa panne n'emporte plus la saisie.
 */
function TransactionsPanel() {
  // Ouvert d'emblée si l'URL porte l'ancre `#nouvelle` — celle que le bouton
  // de l'accueil vise (PR front #38), et vers laquelle `/portfolio#nouvelle`
  // redirige depuis F1-f-2.
  const [creating, setCreating] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#nouvelle'
  );

  return (
    <div className="space-y-6">
      {/* SAISIE — le premier chemin d'écriture de l'application. Le registre
          se rafraîchit juste dessous (toute mutation invalide `['portfolio']`). */}
      <div id="nouvelle">
        {creating ? (
          <TransactionForm onDone={() => setCreating(false)} />
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-btn bg-bg-hover border border-border text-sm text-text-primary hover:border-border-hover transition-colors"
          >
            <Plus size={14} strokeWidth={1.5} />
            Ajouter une transaction
          </button>
        )}
      </div>

      {/* IMPORT EXCEL (F2-g) — aucune requête à l'ouverture : la route n'est
          appelée qu'au clic, et le remplacement exige une seconde action. */}
      <TransactionImport />

      {/* TAUX EUR/USD DU JOUR (F2-f) — aide à la saisie, à côté du formulaire.
          Pas en Synthèse : la route ne sert ni source ni date. */}
      <LazySection id="transactions-taux-eurusd">
        {(visible) => <EurUsdCard enabled={visible} />}
      </LazySection>

      {/* TRANSACTIONS — la source de vérité : de la donnée brute, qu'on
          consulte pour vérifier ou corriger. */}
      <TransactionsTable />

      <SummaryGate
        skeleton={<LoadingSkeleton className="h-24" />}
        reason="Impossible de charger les positions clôturées"
      >
        {(data) => <ClosedPositions positions={data.closed_positions} />}
      </SummaryGate>
    </div>
  );
}

/** F168-2 : les dividendes des lignes vendues, hors du total « perçus ». */
function SoldDividendsNote({ closed }) {
  const sentence = soldDividendsSentence(closed);
  if (!sentence) return null;
  return (
    <p data-testid="dividendes-lignes-vendues" className="text-xxs text-text-tertiary leading-relaxed mb-1">
      {sentence}
    </p>
  );
}

function ClosedPositions({ positions }) {
  if (!positions || positions.length === 0) return null;
  return (
    <div>
      <SectionHeader title="Positions clôturées (P&L réalisé)" />
      <div className="bg-bg-card border border-border rounded-card divide-y divide-border">
        {positions.map((pos, idx) => (
          <div
            key={`${pos.ticker}-${idx}`}
            data-testid="closed-line"
            className="flex items-center justify-between px-4 py-3 hover:bg-bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="text-text-primary font-mono font-semibold">
                {pos.ticker}
              </span>
              <span className="text-xs text-text-secondary">{pos.company}</span>
              <span className="inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
                {pos.currency || '—'}
              </span>
            </div>
            <span
              className={`font-mono font-tabular text-sm ${pnlColor(
                pos.realized_pnl_eur
              )}`}
            >
              {pos.realized_pnl_eur > 0 ? '+' : ''}
              <NotedCell value={formatCurrency(pos.realized_pnl_eur, 'EUR')} note={soldLineNote(pos)} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Portefeuille › DCA (F2-c) : l'objectif contre les versements (`/dca`, son
 * PUT), puis les dividendes perçus (`/summary`), puis les dividendes à venir
 * (`/dividends/calendar`, monté au défilement). Trois blocs, trois requêtes
 * indépendantes : une panne de l'une ne retire pas les deux autres — c'est
 * pourquoi la garde de `/summary` n'enveloppe que son propre bloc.
 */
function DcaPanel() {
  return (
    <div className="space-y-6">
      <DcaSection />
      <ReceivedDividends />
      <LazySection id="dca-dividendes-a-venir">
        {(visible) => <DividendsCalendarCard enabled={visible} />}
      </LazySection>
    </div>
  );
}

/**
 * Les dividendes perçus, lus dans /summary — le total, puis les lignes
 * ouvertes qui en ont perçu.
 *
 * Seules les lignes qui ont PERÇU quelque chose sont listées : une ligne à
 * zéro mesuré, ou dont le dividende n'est pas saisi, se lit avec sa raison
 * dans la colonne Dividendes de la Synthèse (F168-1), et les détachements non
 * saisis juste en dessous.
 */
function ReceivedDividends() {
  return (
    <div className="space-y-3">
    <SummaryGate skeleton={<LoadingSkeleton className="h-40" />} reason="Impossible de charger les dividendes perçus">
      {(data) => {
        const lines = (data.open_positions ?? []).filter((p) => p.dividends_native > 0);
        return (
          <div className="bg-bg-card border border-border rounded-card p-4 max-w-xl">
            <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
              Dividendes
            </div>
            <MetricRow
              label={RECEIVED_DIVIDENDS_LABEL}
              value={formatCurrency(data.totals?.dividends_eur, 'EUR')}
            />
            <SoldDividendsNote closed={data.closed_positions} />
            {lines.map((row) => (
              <MetricRow
                key={row.ticker}
                label={row.ticker}
                value={
                  <span className="flex flex-col items-end">
                    <span>{formatCurrency(row.dividends_native, row.currency)}</span>
                    <span className="text-xxs text-text-tertiary font-sans normal-case">
                      {formatPercent(row.dividend_yield_on_cost_pct, { withSign: false })} du
                      prix de revient
                    </span>
                  </span>
                }
              />
            ))}
          </div>
        );
      }}
    </SummaryGate>
    {/* F51 : hors de la garde, une panne de /summary ne le retire pas. */}
    <div className="bg-bg-card border border-border rounded-card px-4 py-2 max-w-xl">
      <UnrecordedDividends />
    </div>
    </div>
  );
}
