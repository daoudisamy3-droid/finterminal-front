import PolicyCard from './PolicyCard';
import { SEMANTIC_COLORS } from '../markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function PolicySection({ euData, usData }) {
  return (
    <section>
      <h2
        className="text-[16px] font-medium mb-3"
        style={{ color: SEMANTIC_COLORS.textPrimary, fontFamily: SANS }}
      >
        Politique monétaire
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <PolicyCard
          bankLabel="Banque Centrale Européenne"
          rateLabel="Taux directeur"
          mainRate={euData?.ecb_main_rate}
          satellites={[
            { key: 'euribor_3m', label: 'Euribor 3M', entry: euData?.euribor_3m, format: 'percent' },
            { key: 'estr', label: '€STR (au jour le jour)', entry: euData?.estr, format: 'percent' },
          ]}
        />
        <PolicyCard
          bankLabel="Federal Reserve"
          rateLabel="Fed Funds Rate"
          mainRate={usData?.fed_funds_rate}
          satellites={[
            { key: 'dxy', label: 'Indice du dollar (DXY)', entry: usData?.dxy, format: 'index' },
            { key: 'm2', label: 'Masse monétaire M2', entry: usData?.m2, format: 'billions_usd' },
          ]}
        />
      </div>
    </section>
  );
}
