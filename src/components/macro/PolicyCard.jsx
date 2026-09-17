import { SEMANTIC_COLORS } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function SatelliteRow({ label, value, format }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        {label}
      </span>
      <span
        className="font-mono font-tabular text-[13px] font-medium"
        style={{ color: SEMANTIC_COLORS.textPrimary }}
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
  const value = mainRate?.value;
  const change1yAbs = mainRate?.change_1y_abs;

  return (
    <div
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '12px',
        padding: '16px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        {bankLabel}
      </div>
      {/* Le libellé vient du back : c'est LUI qui sait quelle série il sert. */}
      <div
        className="text-[14px] font-medium mt-0.5"
        style={{ color: SEMANTIC_COLORS.textPrimary }}
      >
        {rateLabel}
      </div>

      <div
        className="font-mono font-tabular text-[26px] font-semibold leading-tight mt-2"
        style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(value, 'percent')}
      </div>

      <div className="mt-1 flex items-baseline gap-2 flex-wrap">
        <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {formatObservationDate(mainRate?.date)}
        </span>
        {/* AUCUNE COULEUR sur la variation d'un taux directeur. La version
            précédente peignait une hausse en rouge et une baisse en vert, ce
            qui est un avis : un resserrement n'est ni bon ni mauvais en soi, et
            la convention s'inverse selon qu'on détient des obligations ou des
            actions. Le signe suffit. */}
        {change1yAbs !== null && change1yAbs !== undefined && (
          <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
            {formatMacroValue(change1yAbs, 'percent_pts')} vs 1 an
          </span>
        )}
        {seriesId && (
          <span className="font-mono text-[10px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
            {seriesId}
          </span>
        )}
      </div>

      <div
        className="mt-4 pt-3"
        style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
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
          style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, color: SEMANTIC_COLORS.textTertiary }}
        >
          {footnote}
        </div>
      )}
    </div>
  );
}
