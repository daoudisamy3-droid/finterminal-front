import InflationCard from './InflationCard';
import { useMarketColors } from '../markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function InflationSection({ euData, usData }) {
  const C = useMarketColors();
  return (
    <section>
      <h2
        className="text-[16px] font-medium mb-3"
        style={{ color: C.textPrimary, fontFamily: SANS }}
      >
        Inflation
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <InflationCard
          label="HICP Zone Euro"
          entry={euData?.hicp}
          format="percent"
          targetNote="Cible BCE : 2,00 %"
          highlightProximityTo2
        />
        <InflationCard label="CPI US (indice)" entry={usData?.cpi} format="index" />
        <InflationCard label="Core CPI US" entry={usData?.core_cpi} format="index" />
        <InflationCard
          label="PCE US (cible Fed)"
          entry={usData?.pce}
          format="index"
          targetNote="Cible Fed : 2,00 %"
        />
      </div>
    </section>
  );
}
