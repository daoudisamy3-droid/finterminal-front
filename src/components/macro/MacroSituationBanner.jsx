import { useMarketColors } from '../markets/colors';
import { veil } from '../../theme/useThemeColors';
import { situationCards } from '../../utils/macroSituation';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Kpi({ cardKey, label, value, lines }) {
  const C = useMarketColors();
  return (
    <div
      data-testid={`situation-${cardKey}`}
      className="flex flex-col gap-1"
      style={{
        padding: '14px 16px',
        backgroundColor: veil(3),
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: C.textSecondary }}
      >
        {label}
      </div>
      <div
        className="text-[18px] font-semibold leading-tight font-mono font-tabular"
        style={{ color: C.textPrimary }}
      >
        {value}
      </div>
      {lines.map((line) => (
        <div key={line} className="text-[11px]" style={{ color: C.textTertiary }}>
          {line}
        </div>
      ))}
    </div>
  );
}

export default function MacroSituationBanner({ euData, usData }) {
  const C = useMarketColors();

  return (
    <section
      style={{
        backgroundColor: veil(4),
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '12px',
        padding: '16px 18px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium mb-3"
        style={{ color: C.textSecondary }}
      >
        Situation macro globale
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {situationCards(euData, usData).map(({ key, ...card }) => (
          <Kpi key={key} cardKey={key} {...card} />
        ))}
      </div>
    </section>
  );
}
