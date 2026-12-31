import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import Panel from '../../components/panel/Panel';
import PriceChart from '../../components/overview/PriceChart';
import BlockGroup from '../../components/panel/BlockGroup';
import ValuationBlock from '../../components/overview/ValuationBlock';
import ProfitabilityBlock from '../../components/overview/ProfitabilityBlock';
import HalalStatusCard from '../../components/halal/HalalStatusCard';
import ShariahRatiosCard from '../../components/halal/ShariahRatiosCard';
import AnalystTargetCard from '../../components/overview/AnalystTargetCard';
import KeyDatesCard from '../../components/calendar/KeyDatesCard';
import UpcomingEventsCard from '../../components/overview/UpcomingEventsCard';
import RecentNewsCard from '../../components/overview/RecentNewsCard';
import PeersCard from '../../components/overview/PeersCard';
import FilingAlertsBanner from '../../components/overview/FilingAlertsBanner';
import SecEntityCard from '../../components/overview/SecEntityCard';
import TearSheetCard from '../../components/overview/TearSheetCard';

export default function OverviewTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const [timeframe, setTimeframe] = useState('1A');
  const profileQuery = useTickerProfile(upperSymbol);
  const profile = profileQuery.data;
  // Devise de COTATION : ces écrans portent des prix. Plus de dollar par
  // défaut — une devise absente rend un montant nu, pas un montant en $.
  const currency = profile?.currency ?? null;

  return (
    <div className="p-6 space-y-4">
      {/* Faits datés tirés de l'index des dépôts SEC. Il est monté ici parce
          que l'appel ne coûte AUCUNE requête SEC de plus côté serveur :
          l'index `submissions` est déjà téléchargé et caché par la famille
          `filings`, et le jeu d'alertes est caché 6 h par-dessus. Hors
          couverture SEC, le bandeau ne rend rien du tout — le message du
          serveur vit dans News & Filings, à côté du détail. */}
      <FilingAlertsBanner symbol={upperSymbol} />

      {/* Cadre commun (F3-c) : agrandi, le graphique quitte la page pour le
          dialogue, et la période est tenue ICI pour survivre au remontage. */}
      <Panel title="Cours">
        {({ expanded }) => (
          <PriceChart
            symbol={upperSymbol}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            expanded={expanded}
          />
        )}
      </Panel>

      {/* Les quatre blocs de la fiche (F4-a, labo lot 3 vague 2 tâche 1), à
          parts égales sous le cours. La carte halal vit ICI et seulement ici :
          l'écran Halal monté ensuite par la Synthèse ne garde que les fonds
          islamiques. Un bloc non affiché n'est pas monté (BlockGroup). */}
      <BlockGroup
        id="fiche-blocs"
        label="Blocs de la fiche"
        layout="grid"
        blocks={[
          { id: 'valorisation', label: 'Valorisation', render: () => <ValuationBlock symbol={upperSymbol} currency={currency} /> },
          { id: 'rentabilite', label: 'Rentabilité', render: () => <ProfitabilityBlock symbol={upperSymbol} /> },
          {
            id: 'dates',
            label: 'Dates clés',
            // Dates clés (F2-d) : autre source que « Prochains événements »,
            // donc bloc distinct, sans fusion. Sa propre requête, sa panne isolée.
            render: () => (
              <Panel title="Dates clés" expandable={false}>
                <KeyDatesCard symbol={upperSymbol} variant="compact" framed />
              </Panel>
            ),
          },
          {
            id: 'halal',
            label: 'Statut halal',
            // Aucun seuil écrit dans ce bloc : les ratios MSCI et S&P vivent
            // dans leur propre carte juste dessous (F191).
            render: () => (
              <Panel title="Statut halal" expandable={false}>
                <HalalStatusCard symbol={upperSymbol} framed />
              </Panel>
            ),
          },
        ]}
      />

      {/* Ratios des filtres charia MSCI et S&P (F191), SOUS la carte halal :
          décision de Daoudi, ticket #1557, sans aucun verdict. Sa propre
          requête, sa panne isolée ; aucun seuil n'entre dans le bloc halal. */}
      <ShariahRatiosCard symbol={upperSymbol} />

      {/* Fiche synthèse (R31-2) : sa propre requête, sa propre devise (lue
          dans la fiche), et une panne qui ne retire que ce bloc. */}
      <TearSheetCard symbol={upperSymbol} />

      <div className="grid grid-cols-2 gap-4">
        <AnalystTargetCard symbol={upperSymbol} currency={currency} />
        <UpcomingEventsCard symbol={upperSymbol} currency={currency} />
      </div>

      <RecentNewsCard symbol={upperSymbol} />

      <PeersCard symbol={upperSymbol} />

      {/* Identité déclarée à la SEC (R7-2) : lue dans la réponse du profil
          déjà chargée pour l'en-tête, donc aucune requête de plus. */}
      <SecEntityCard query={profileQuery} />
    </div>
  );
}
