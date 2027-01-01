import { useMarketColors, pnlTextHex } from '../colors';
import { PS_MONTHLY_REASON } from '../../../utils/pinkSheetBadges';
import { PS_NOT_USD } from './pinkSheetLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export const PS_SOURCE_LINE = 'Banque mondiale, Pink Sheet';

function Horizon({ h }) {
  const C = useMarketColors();
  return (
    <div title={h.tip ?? undefined}>
      <div className="text-[10px]" style={{ color: C.textTertiary }}>
        {h.label}
      </div>
      <div
        className="font-mono font-tabular text-[12px]"
        style={{ color: h.value === null ? C.textTertiary : pnlTextHex(C, h.value * 100) }}
      >
        {h.text}
      </div>
    </div>
  );
}

/**
 * Badge d'une matière servie par la Banque mondiale seule : moyenne du
 * dernier mois publié, son unité, et ses variations contre 1, 3, 12 et 60 mois
 * plus tôt. Ni jour ni semaine : la série est mensuelle, et c'est dit.
 * `view` : `pinkBadgeView`. Le coin haut droit reste au bouton « Agrandir ».
 */
export default function PinkSheetCommodityCard({ view }) {
  const C = useMarketColors();
  return (
    <div
      className="flex flex-col gap-2"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        padding: '14px 16px',
        fontFamily: SANS,
      }}
    >
      <div className="flex items-start justify-between gap-2" style={{ paddingRight: '24px' }}>
        <div className="min-w-0">
          <div className="text-[14px] font-medium" style={{ color: C.textPrimary }}>
            {view.label}
          </div>
          <div className="text-[10px] mt-0.5" style={{ color: C.textTertiary }}>
            Moyenne mensuelle · {PS_SOURCE_LINE}
          </div>
        </div>
        <span className="text-[10px] font-medium text-right" style={{ color: C.textTertiary }}>
          {view.unit}
        </span>
      </div>
      <div>
        <span className="font-semibold leading-none" style={{ fontSize: '22px', letterSpacing: '-0.02em', color: C.textPrimary }}>
          {view.latestText}
        </span>
        <span className="ml-2 text-[11px]" style={{ color: C.textSecondary }}>
          moyenne mensuelle · {view.latestMonth}
        </span>
      </div>
      {view.lagging && (
        <div className="text-[11px]" style={{ color: C.amber }}>
          Dernier mois publié pour cette série : {view.latestMonth}. Les variations partent de ce mois.
        </div>
      )}
      {!view.isUsdPrice && (
        <div className="text-[11px]" style={{ color: C.amber }}>
          {PS_NOT_USD}
        </div>
      )}
      <div className="grid grid-cols-4 gap-2">
        {view.horizons.map((h) => (
          <Horizon key={h.months} h={h} />
        ))}
      </div>
      <div className="text-[10px]" style={{ color: C.textTertiary }} title={PS_MONTHLY_REASON}>
        Jour, semaine : — (série mensuelle)
      </div>
      <div className="text-[10px]" style={{ color: C.textTertiary }}>
        Source : {PS_SOURCE_LINE}
        {view.vintage ? ` · classeur du ${view.vintage}` : ''} · série depuis {view.firstMonth}
      </div>
    </div>
  );
}

/**
 * Seconde série d'une matière cotée : la moyenne mensuelle de la Banque
 * mondiale, sous le contrat à terme, étiquetée à part. Jamais raccordée.
 */
export function PinkMonthlyStrip({ view }) {
  const C = useMarketColors();
  if (!view) return null;
  const pick = view.horizons.filter((h) => h.months === 1 || h.months === 12);
  return (
    <div className="pt-2 text-[11px]" style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textTertiary }}>
      <div>
        Moyenne mensuelle ({PS_SOURCE_LINE}) · {view.label}
      </div>
      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
        <span>
          <span className="font-mono font-tabular" style={{ color: C.textPrimary }}>
            {view.latestText}
          </span>{' '}
          {view.unit} · {view.latestMonth}
        </span>
        {pick.map((h) => (
          <span key={h.months} title={h.tip ?? undefined}>
            {h.label} :{' '}
            <span
              className="font-mono font-tabular"
              style={{ color: h.value === null ? C.textTertiary : pnlTextHex(C, h.value * 100) }}
            >
              {h.text}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
