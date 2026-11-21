import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import {
  KPICard,
  TrendBadge,
  DataTable,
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
import PortfolioTabs from '../components/portfolio/PortfolioTabs';
import WatchlistSection from '../components/portfolio/WatchlistSection';
import BenchmarkSection from '../components/portfolio/BenchmarkSection';
import OrderTicketSection from '../components/portfolio/OrderTicketSection';
import SizingSection from '../components/portfolio/SizingSection';
import { usePortfolioSummary } from '../hooks/usePortfolioSummary';
import { useState } from 'react';
import { GitCompare, Plus, Receipt, Scale, Star, Wallet } from 'lucide-react';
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
    <span className="text-xxs text-text-tertiary font-sans normal-case">
      {[when, state].filter(Boolean).join(' · ')}
    </span>
  );
}

// Les QUATRE onglets de la page. L'ordre est celui de la lecture : on vient ici
// pour son portefeuille, le benchmark est ce contre quoi on le lit, la
// watchlist est ce qu'on consulte ensuite.
//
// « Benchmark » se place donc en DEUXIÈME et pas en dernier : ses deux
// panneaux décrivent le fonds contre lequel les cartes de performance de
// l'onglet Portefeuille se mesurent déjà (`PerformanceHeader`,
// `PortfolioValueChart`). La watchlist, elle, ne parle pas du portefeuille.
// La fiche d'ordre (F9a) vient en dernier : elle ne décrit pas le
// portefeuille, elle calcule le coût d'un ordre à partir de son historique.
// La taille selon la volatilité (F9b) la suit : elle répartit un montant sur
// les lignes actuelles, et son panier se lit à côté du coût d'un ordre.
const PORTFOLIO_TABS = [
  { id: 'portefeuille', label: 'Portefeuille', icon: Wallet },
  { id: 'benchmark', label: 'Benchmark', icon: GitCompare },
  { id: 'watchlist', label: 'Watchlist', icon: Star },
  { id: 'fiche-ordre', label: 'Fiche d’ordre', icon: Receipt },
  { id: 'taille', label: 'Taille selon la volatilité', icon: Scale },
];

// `panel` : le sous-onglet local qu'ouvre l'adresse (`/portefeuille/watchlist`, F1-c).
export default function PortfolioPage({ panel = 'portefeuille' }) {
  const { data, isLoading, isError } = usePortfolioSummary();
  const [tab, setTab] = useState(panel);

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mb-4">
            <PortfolioTabs
              tabs={PORTFOLIO_TABS}
              active={tab}
              onChange={setTab}
            />
          </div>

          {/* La watchlist est HORS de la garde de `/summary`, à dessein : elle
              a son propre hook et son propre endpoint. Une panne de la
              valorisation ne doit pas emporter une liste qui n'en dépend pas —
              c'est la même règle que `RiskSection`, qui porte déjà ses propres
              états.

              Le benchmark est hors de cette garde pour la MÊME raison, et une
              de plus : `/benchmark/composition` ne touche pas la base côté
              back, donc il décrit le fonds même quand `/summary` est muet.
              `active` câble le `enabled` de ses deux hooks : ouvrir la page
              Portefeuille ne coûte aucun des deux appels. */}
          {tab === 'benchmark' ? (
            <BenchmarkSection active={tab === 'benchmark'} />
          ) : tab === 'watchlist' ? (
            <WatchlistSection />
          ) : tab === 'fiche-ordre' ? (
            <OrderTicketSection active={tab === 'fiche-ordre'} />
          ) : tab === 'taille' ? (
            <SizingSection active={tab === 'taille'} />
          ) : isLoading ? (
            <PortfolioSkeleton />
          ) : isError || !data ? (
            <DataUnavailable reason="Impossible de charger le portefeuille" />
          ) : (
            <PortfolioContent data={data} />
          )}
        </main>
      </div>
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

function PortfolioContent({ data }) {
  // Ouvert d'emblee si l'URL porte l'ancre `#nouvelle` — c'est celle que le
  // bouton du tableau de bord vise depuis la PR front #38, qui l'avait
  // preparee sans que rien ne la serve encore.
  const [creating, setCreating] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#nouvelle'
  );

  const {
    base_currency,
    fx_rate_eurusd,
    fx_source,
    fx_as_of,
    pricing,
    open_positions,
    closed_positions,
    totals,
  } = data;

  const positionColumns = [
    {
      key: 'ticker',
      label: 'Position',
      align: 'left',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-text-primary font-semibold">{row.ticker}</span>
          <span className="text-xxs text-text-tertiary font-sans normal-case">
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
      render: (row) => formatNumber(row.quantity, row.quantity < 10 ? 4 : 2),
    },
    {
      key: 'pru_native',
      label: 'PRU',
      align: 'right',
      render: (row) => formatCurrency(row.pru_native, row.currency),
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
      render: (row) => formatCurrency(row.current_value_eur, 'EUR'),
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
      // Le montant ET son rendement sur prix de revient, servi par l'API et
      // jamais lu. Les deux suivent la MÊME règle d'affichage, à dessein :
      // aujourd'hui le back ne distingue pas « aucun dividende perçu » de
      // « zéro », donc afficher « 0,00 % » sous un « — » mettrait deux
      // cellules voisines en contradiction. L'ambiguïté reste à UN endroit et
      // se lèvera d'un coup quand le back servira `null` (item 2).
      render: (row) => {
        const perçu = row.dividends_native > 0;
        if (!perçu) return <span className="text-text-tertiary">—</span>;
        return (
          <div className="flex flex-col items-end">
            <span>{formatCurrency(row.dividends_native, row.currency)}</span>
            <span className="text-xxs text-text-tertiary font-sans normal-case">
              {formatPercent(row.dividend_yield_on_cost_pct, { withSign: false })} du
              prix de revient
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
        if (row.total_pnl_eur === null || row.total_pnl_eur === undefined) {
          return <span className="text-text-tertiary">—</span>;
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
          EN TÊTE DE PAGE, avant la saisie et avant les totaux : c'est la
          question qu'on vient poser à cette page. Les deux blocs sont
          AUTONOMES — leurs propres hooks, leurs propres états — donc une panne
          de /history ou de /benchmark ne peut pas emporter le portefeuille
          lui-même, exactement comme <RiskSection/> plus bas. */}
      <PerformanceHeader />
      <PortfolioValueChart />
      {/* Juste sous la courbe de valeur : c'est elle que la carte dit ne PAS
          être une performance (versements compris). Autonome, comme les deux
          blocs au-dessus. */}
      <PerformanceCard />

      {/* SAISIE — le premier chemin d'écriture de l'application.
          Le formulaire n'est pas une page à part : la saisie se fait en
          regardant le portefeuille qu'elle modifie, et le tableau se
          rafraîchit sous les yeux (toute mutation invalide `['portfolio']`). */}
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

      {/* BLOC RÉSUMÉ GLOBAL

          QUATRE cartes KPI sur la première ligne, et « Détail du P&L » sur la
          seconde. La rangée en portait trois plus le détail ; les liquidités
          sont un TOTAL au même titre que la valeur ou l'investi, donc elles
          prennent la quatrième place et le détail descend. C'est lui qui y
          gagne : quatre `MetricRow` sur un quart de largeur étaient serrés,
          ils tiennent sur une demie. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard
          label="Valeur actuelle"
          value={formatCurrency(totals?.current_value_eur, 'EUR')}
        />
        <KPICard
          label="Investi total"
          value={formatCurrency(totals?.invested_eur, 'EUR')}
        />
        <KPICard
          label="P&L total"
          value={
            <span className={pnlColor(totals?.total_pnl_eur)}>
              {totals?.total_pnl_eur > 0 ? '+' : ''}
              {formatCurrency(totals?.total_pnl_eur, 'EUR')}
            </span>
          }
          footer={<TrendBadge value={totals?.total_pnl_pct} />}
        />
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
            label="Dividendes perçus"
            value={formatCurrency(totals?.dividends_eur, 'EUR')}
          />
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
              <span className={pnlColor(totals?.realized_pnl_eur)}>
                {formatCurrency(totals?.realized_pnl_eur, 'EUR')}
              </span>
            }
          />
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
            <DataTable columns={positionColumns} rows={open_positions} />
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
        {totals?.unpriced_lines > 0 && (
          <p className="text-xxs text-text-tertiary mt-2 leading-relaxed">
            {totals.unpriced_lines === 1
              ? 'Une ligne n’est pas valorisée : les poids ci-dessus se rapportent aux seules lignes valorisées, et sont donc surévalués.'
              : `${totals.unpriced_lines} lignes ne sont pas valorisées : les poids ci-dessus se rapportent aux seules lignes valorisées, et sont donc surévalués.`}
          </p>
        )}
      </div>

      {/* RISQUE — section autonome : son propre hook, ses propres états.
          Une panne de /risk ne peut pas emporter la page. */}
      <RiskSection />

      {/* STRESS TESTS HISTORIQUES — juste après le risque, et c'est le même
          sujet vu par l'autre bout : le risque mesure la dispersion des
          rendements RÉCENTS, les épisodes montrent ce que l'exposition
          d'aujourd'hui aurait subi dans trois marchés passés. Les deux partent
          des MÊMES poids (le back le déclare : `weights.same_basis_as` vaut
          `/portfolio/risk`), donc les lire à la suite n'oblige à changer
          d'hypothèse nulle part.

          Section AUTONOME, comme le risque au-dessus : son propre hook, ses
          propres états, et c'est la route la plus chère de la page à froid
          côté back. Une panne n'emporte pas le portefeuille. */}
      <StressHistoricalSection />

      {/* TRANSACTIONS — la source de vérité, jamais affichée jusqu'ici.
          Placée APRÈS le risque et AVANT les clôturées : c'est de la donnée
          brute, on la consulte pour vérifier ou corriger, pas pour lire son
          portefeuille. */}
      <TransactionsTable />

      {/* POSITIONS CLÔTURÉES */}
      {closed_positions && closed_positions.length > 0 && (
        <div>
          <SectionHeader title="Positions clôturées (P&L réalisé)" />
          <div className="bg-bg-card border border-border rounded-card divide-y divide-border">
            {closed_positions.map((pos, idx) => (
              <div
                key={`${pos.ticker}-${idx}`}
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
                  {formatCurrency(pos.realized_pnl_eur, 'EUR')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
