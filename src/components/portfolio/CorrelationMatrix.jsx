import { useMarketColors, heatmapColors } from '../markets/colors';
import { formatNumber } from '../../utils/format';
import { veil } from '../../theme/useThemeColors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * `heatmapColors(C, )` est calibrée pour des variations en points de pourcentage :
 * ses paliers sont à ±1 et ±2, soit trois teintes par signe. Une corrélation vit
 * dans [-1, 1] — passée telle quelle, TOUTE valeur de [0, 1) tomberait dans un
 * seul palier et la heatmap serait aveugle.
 *
 * Le facteur 4 place les coupures à **0,25 et 0,50**, c'est-à-dire les seuils
 * usuels faible / modérée / forte d'une corrélation. Mesuré sur le portefeuille
 * réel (ρ de 0,00 à 0,32), un facteur 2 aurait rendu les six cases de la même
 * teinte : une heatmap plate est un graphique qui ment par omission.
 *
 * C'est une mise à l'échelle d'AFFICHAGE : le chiffre imprimé reste ρ tel que
 * servi par l'API.
 */
const CORRELATION_TO_HEATMAP_SCALE = 4;

function sessionsForPair(pairwise, a, b) {
  if (!pairwise) return null;
  // Le back ne sert qu'un sens par paire ("RIO|AIXA", jamais "AIXA|RIO").
  return pairwise[`${a}|${b}`] ?? pairwise[`${b}|${a}`] ?? null;
}

export default function CorrelationMatrix({ portfolio }) {
  const C = useMarketColors();
  const tickers = portfolio?.tickers;
  const matrix = portfolio?.correlation;

  if (!tickers || !matrix || tickers.length === 0) return null;

  return (
    <div
      className="overflow-x-auto rounded-card"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
      }}
    >
      <table className="w-full border-collapse" style={{ fontFamily: SANS }}>
        <thead>
          <tr style={{ borderBottom: `0.5px solid ${C.cardBorder}` }}>
            <th
              className="text-[10px] uppercase tracking-[0.08em] font-medium py-2 px-3 text-left"
              style={{ color: C.textSecondary }}
            >
              Corrélation
            </th>
            {tickers.map((ticker) => (
              <th
                key={ticker}
                className="text-[10px] uppercase tracking-[0.08em] font-medium py-2 px-3 text-right"
                style={{ color: C.textSecondary }}
              >
                {ticker}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickers.map((rowTicker, i) => (
            <tr
              key={rowTicker}
              style={{ borderBottom: `0.5px solid ${C.cardBorder}` }}
            >
              <td
                className="py-2 px-3 text-[11px] uppercase tracking-[0.08em] font-medium"
                style={{ color: C.textSecondary }}
              >
                {rowTicker}
              </td>
              {tickers.map((colTicker, j) => {
                // La diagonale se repère par l'INDICE : le back sert
                // 0,9999999999999999 et 1,0000000000000002, un test sur la
                // valeur en raterait trois sur quatre.
                if (i === j) {
                  return (
                    <td
                      key={colTicker}
                      className="py-2 px-3 text-right font-mono font-tabular text-[12px]"
                      style={{
                        color: C.textMuted,
                        backgroundColor: veil(4),
                      }}
                    >
                      1,00
                    </td>
                  );
                }

                const value = matrix?.[i]?.[j] ?? null;
                const { bg, fg } = heatmapColors(C, 
                  value === null ? null : value * CORRELATION_TO_HEATMAP_SCALE
                );
                const sessions = sessionsForPair(
                  portfolio.pairwise_sessions,
                  rowTicker,
                  colTicker
                );

                return (
                  <td
                    key={colTicker}
                    className="py-2 px-3 text-right font-mono font-tabular text-[12px]"
                    style={{ backgroundColor: bg, color: fg }}
                    title={
                      sessions === null
                        ? `${rowTicker} / ${colTicker}`
                        : `${rowTicker} / ${colTicker} — ${formatNumber(
                            sessions,
                            0
                          )} séances communes`
                    }
                  >
                    {value === null ? '—' : formatNumber(value, 2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
