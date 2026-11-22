import { useMarketColors } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function SatelliteRow({ label, value, format }) {
  const C = useMarketColors();
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-[12px]" style={{ color: C.textSecondary }}>
        {label}
      </span>
      <span
        className="font-mono font-tabular text-[13px] font-medium"
        style={{ color: C.textPrimary }}
      >
        {formatMacroValue(value, format)}
      </span>
    </div>
  );
}

export default function PolicyCard({
  bankLabel,
  rateLabel,
  mainRate,
  satellites,
  seriesId,
  footnote,
}) {
  const C = useMarketColors();
  const value = mainRate?.value;
  const change1yAbs = mainRate?.change_1y_abs;

  return (
    <div
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '12px',
        padding: '16px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: C.textSecondary }}
      >
        {bankLabel}
      </div>
      {/* Le libellé vient du back : c'est LUI qui sait quelle série il sert. */}
      <div
        className="text-[14px] font-medium mt-0.5"
        style={{ color: C.textPrimary }}
      >
        {rateLabel}
      </div>

      <div
        className="font-mono font-tabular text-[26px] font-semibold leading-tight mt-2"
        style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(value, 'percent')}
      </div>

      <div className="mt-1 flex items-baseline gap-2 flex-wrap">
        <span className="text-[11px]" style={{ color: C.textTertiary }}>
          {formatObservationDate(mainRate?.date)}
        </span>
        {/* AUCUNE COULEUR sur la variation d'un taux directeur. La version
            précédente peignait une hausse en rouge et une baisse en vert, ce
            qui est un avis : un resserrement n'est ni bon ni mauvais en soi, et
            la convention s'inverse selon qu'on détient des obligations ou des
            actions. Le signe suffit. */}
        {change1yAbs !== null && change1yAbs !== undefined && (
          <span className="text-[11px]" style={{ color: C.textSecondary }}>
            {formatMacroValue(change1yAbs, 'percent_pts')} vs 1 an
          </span>
        )}
        {seriesId && (
          <span className="font-mono text-[10px]" style={{ color: C.textMuted }}>
            {seriesId}
          </span>
        )}
      </div>

      <div
        className="mt-4 pt-3"
        style={{ borderTop: `0.5px solid ${C.cardBorder}` }}
      >
        {satellites.map((s) => (
          <SatelliteRow
            key={s.key}
            label={s.label}
            value={s.entry?.value}
            format={s.format}
          />
        ))}
      </div>

      {footnote && (
        <div
          className="mt-3 pt-2.5 text-[10px] leading-relaxed"
          style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textTertiary }}
        >
          {footnote}
        </div>
      )}
    </div>
  );
}
