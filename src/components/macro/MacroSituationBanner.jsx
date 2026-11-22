import { SEMANTIC_COLORS } from '../markets/colors';
import { veil } from '../../theme/useThemeColors';
import { formatMacroValue } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function policyRegime(rate) {
  if (rate === null || rate === undefined || Number.isNaN(rate)) {
    return { label: '—', color: SEMANTIC_COLORS.textSecondary };
  }
  if (rate >= 4.0) return { label: 'Restrictif', color: SEMANTIC_COLORS.redMid };
  if (rate >= 2.0) return { label: 'Neutre', color: SEMANTIC_COLORS.textSecondary };
  return { label: 'Accommodant', color: SEMANTIC_COLORS.greenMid };
}

function inflationJudgement(hicp) {
  if (hicp === null || hicp === undefined || Number.isNaN(hicp)) {
    return { tag: '', color: SEMANTIC_COLORS.textSecondary };
  }
  if (hicp < 2.0) return { tag: 'sous cible', color: SEMANTIC_COLORS.greenMid };
  if (hicp < 3.0) return { tag: 'proche cible', color: SEMANTIC_COLORS.greenMid };
  if (hicp < 5.0) return { tag: 'au-dessus', color: SEMANTIC_COLORS.amber };
  return { tag: 'élevée', color: SEMANTIC_COLORS.redMid };
}

function recessionSignal(spread) {
  if (spread === null || spread === undefined || Number.isNaN(spread)) {
    return { label: '—', color: SEMANTIC_COLORS.textSecondary };
  }
  if (spread >= 0) return { label: 'Spread normal', color: SEMANTIC_COLORS.greenMid };
  return { label: 'Spread inversé', color: SEMANTIC_COLORS.redMid };
}

function Kpi({ label, primary, primaryColor, secondary, borderColor }) {
  return (
    <div
      className="flex flex-col gap-1"
      style={{
        padding: '14px 16px',
        backgroundColor: veil(3),
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderLeft: `3px solid ${borderColor}`,
        borderRadius: '10px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        {label}
      </div>
      <div
        className="text-[18px] font-semibold leading-tight"
        style={{ color: primaryColor || SEMANTIC_COLORS.textPrimary }}
      >
        {primary}
      </div>
      {secondary && (
        <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {secondary}
        </div>
      )}
    </div>
  );
}

export default function MacroSituationBanner({ euData, usData }) {
  const ecb = euData?.ecb_main_rate;
  const fed = usData?.fed_funds_rate;
  const hicp = euData?.hicp;
  const spread = usData?.spread_10y_2y;

  const ecbRegime = policyRegime(ecb?.value);
  const fedRegime = policyRegime(fed?.value);
  const hicpJ = inflationJudgement(hicp?.value);
  const recSignal = recessionSignal(spread?.value);

  return (
    <section
      style={{
        backgroundColor: veil(4),
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '12px',
        padding: '16px 18px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium mb-3"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        Situation macro globale
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi
          label="Régime BCE"
          primary={<span style={{ color: ecbRegime.color }}>{ecbRegime.label}</span>}
          secondary={ecb?.value !== undefined ? `Taux directeur : ${formatMacroValue(ecb?.value, 'percent')}` : null}
          borderColor={ecbRegime.color}
        />
        <Kpi
          label="Régime Fed"
          primary={<span style={{ color: fedRegime.color }}>{fedRegime.label}</span>}
          secondary={fed?.value !== undefined ? `Fed Funds : ${formatMacroValue(fed?.value, 'percent')}` : null}
          borderColor={fedRegime.color}
        />
        <Kpi
          label="Inflation EU"
          primary={
            <span>
              {formatMacroValue(hicp?.value, 'percent')}
              {hicpJ.tag && (
                <span
                  className="text-[12px] font-normal ml-1.5"
                  style={{ color: hicpJ.color }}
                >
                  ({hicpJ.tag})
                </span>
              )}
            </span>
          }
          secondary="Cible BCE : 2,00 %"
          borderColor={hicpJ.color}
        />
        <Kpi
          label="Récession US"
          primary={<span style={{ color: recSignal.color }}>{recSignal.label}</span>}
          secondary={
            spread?.value !== undefined
              ? `Spread 10Y-2Y : ${formatMacroValue(spread?.value, 'percent_signed')}`
              : null
          }
          borderColor={recSignal.color}
        />
      </div>
    </section>
  );
}
