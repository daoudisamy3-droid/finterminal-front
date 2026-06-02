import { SEMANTIC_COLORS } from '../markets/colors';
import { GdpCard, UnemploymentCard, RetailSalesCard } from './ActivityCard';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function ActivitySection({ euData, usData }) {
  return (
    <section>
      <h2
        className="text-[16px] font-medium mb-3"
        style={{ color: SEMANTIC_COLORS.textPrimary, fontFamily: SANS }}
      >
        Activité économique
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
        <GdpCard euEntry={euData?.gdp_eur} usEntry={usData?.gdp} />
        <UnemploymentCard
          euEntry={euData?.unemployment_eur}
          usEntry={usData?.unemployment}
        />
        <RetailSalesCard entry={usData?.retail_sales} />
      </div>
    </section>
  );
}
