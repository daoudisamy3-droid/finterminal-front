import { useMarketColors } from '../markets/colors';
import { veil } from '../../theme/useThemeColors';
import { formatMacroValue } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function policyRegime(C, rate) {
  if (rate === null || rate === undefined || Number.isNaN(rate)) {
    return { label: '—', color: C.textSecondary };
  }
  if (rate >= 4.0) return { label: 'Restrictif', color: C.redMid };
  if (rate >= 2.0) return { label: 'Neutre', color: C.textSecondary };
  return { label: 'Accommodant', color: C.greenMid };
}

function inflationJudgement(C, hicp) {
  if (hicp === null || hicp === undefined || Number.isNaN(hicp)) {
    return { tag: '', color: C.textSecondary };
  }
  if (hicp < 2.0) return { tag: 'sous cible', color: C.greenMid };
  if (hicp < 3.0) return { tag: 'proche cible', color: C.greenMid };
  if (hicp < 5.0) return { tag: 'au-dessus', color: C.amber };
  return { tag: 'élevée', color: C.redMid };
}

function recessionSignal(C, spread) {
  if (spread === null || spread === undefined || Number.isNaN(spread)) {
    return { label: '—', color: C.textSecondary };
  }
  if (spread >= 0) return { label: 'Spread normal', color: C.greenMid };
  return { label: 'Spread inversé', color: C.redMid };
}

function Kpi({ label, primary, primaryColor, secondary, borderColor }) {
  const C = useMarketColors();
  return (
    <div
      className="flex flex-col gap-1"
      style={{
        padding: '14px 16px',
        backgroundColor: veil(3),
        border: `0.5px solid ${C.cardBorder}`,
        borderLeft: `3px solid ${borderColor}`,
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
        className="text-[18px] font-semibold leading-tight"
        style={{ color: primaryColor || C.textPrimary }}
      >
        {primary}
      </div>
      {secondary && (
        <div className="text-[11px]" style={{ color: C.textTertiary }}>
          {secondary}
        </div>
      )}
    </div>
  );
}

export default function MacroSituationBanner({ euData, usData }) {
  const C = useMarketColors();
  const ecb = euData?.ecb_main_rate;
  const fed = usData?.fed_funds_rate;
  const hicp = euData?.hicp;
  const spread = usData?.spread_10y_2y;

  const ecbRegime = policyRegime(C, ecb?.value);
  const fedRegime = policyRegime(C, fed?.value);
  const hicpJ = inflationJudgement(C, hicp?.value);
  const recSignal = recessionSignal(C, spread?.value);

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
