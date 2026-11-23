import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import Panel from '../../components/panel/Panel';
import PriceChart from '../../components/overview/PriceChart';
import OverviewKPIs from '../../components/overview/OverviewKPIs';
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
  // Le CA attendu est en devise de PUBLICATION, pas de cotation (RIO.L : GBp / USD).
  const reportingCurrency = profile?.financialCurrency ?? profile?.currency ?? null;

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

      <OverviewKPIs symbol={upperSymbol} currency={currency} />

      {/* Fiche synthèse (R31-2) : sa propre requête, sa propre devise (lue
          dans la fiche), et une panne qui ne retire que ce bloc. */}
      <TearSheetCard symbol={upperSymbol} />

      <div className="grid grid-cols-2 gap-4">
        <AnalystTargetCard symbol={upperSymbol} currency={currency} />
        <UpcomingEventsCard symbol={upperSymbol} currency={currency} />
      </div>

      {/* Dates clés (F2-d) : autre source que « Prochains événements », donc
          carte distincte, sans fusion. Sa propre requête, sa panne isolée. */}
      <KeyDatesCard symbol={upperSymbol} currency={reportingCurrency} variant="compact" />

      <RecentNewsCard symbol={upperSymbol} />

      <PeersCard symbol={upperSymbol} />

      {/* Identité déclarée à la SEC (R7-2) : lue dans la réponse du profil
          déjà chargée pour l'en-tête, donc aucune requête de plus. */}
      <SecEntityCard query={profileQuery} />
    </div>
  );
}
