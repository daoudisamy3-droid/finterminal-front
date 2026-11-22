import { SEMANTIC_COLORS } from '../markets/colors';
import { veil } from '../../theme/useThemeColors';

/**
 * Jauge 0-100 du centile sur trois ans.
 *
 * UNE SEULE TEINTE, NEUTRE, SUR TOUTE LA COURSE. Pas de dégradé vert-rouge,
 * pas de zone « extrême » : un centile est une COORDONNÉE dans une fenêtre de
 * trois ans, pas un avis. Le centile 100 se produit réellement — le cuivre au
 * 2026-09-08, mesuré — et signifie « plus haut net de la fenêtre », pas
 * « saturation ». Colorer la fin de course en rouge dirait au lecteur ce qu'il
 * doit en penser, ce qui est exactement la ligne que le back a refusé de
 * franchir sur les initiés et le short interest.
 *
 * Les bornes de la fenêtre sont affichées à côté : un centile sans sa fenêtre
 * est un nombre sans échelle.
 */
export default function PercentileGauge({ gauge, label = 'Centile sur 3 ans' }) {
  if (!gauge) return null;
  const { fraction, text, reasonLabel, windowText, rangeText } = gauge;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] uppercase tracking-[0.06em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {label}
        </span>
        <span className="font-mono font-tabular text-[12px]" style={{ color: SEMANTIC_COLORS.textPrimary }}>
          {text}
        </span>
      </div>

      {fraction === null ? (
        <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {reasonLabel ?? 'Centile non servi.'}
        </div>
      ) : (
        <>
          <div
            className="mt-1.5 relative overflow-hidden"
            style={{
              height: '6px',
              borderRadius: '3px',
              backgroundColor: veil(7),
            }}
            role="meter"
            aria-valuenow={gauge.percentile}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={label}
          >
            <div
              style={{
                width: `${fraction * 100}%`,
                height: '100%',
                backgroundColor: SEMANTIC_COLORS.textSecondary,
                borderRadius: '3px',
              }}
            />
          </div>
          <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-[9px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
            {rangeText && <span>{rangeText}</span>}
            {windowText && <span>{windowText}</span>}
          </div>
        </>
      )}
    </div>
  );
}
