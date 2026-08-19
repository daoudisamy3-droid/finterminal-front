import { formatLargeNumber, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  CHANGE_UNAVAILABLE_LABELS,
  MARKET_CLASS_LABELS,
} from './labels';

// `0` est une valeur, pas une absence. ABIT au 2025-12-31 porte un
// `short_interest` de 0 — position soldée, confirmée par un `change_percent`
// de -100 — et deux points de sa série portent `days_to_cover: 0.0`. Tout test
// de vérité (`!value`, `value ? … : '—'`) les confondrait avec `null` et
// afficherait « — » là où il faut « 0 ».
const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

function changeClass(value) {
  if (isMissing(value)) return 'text-text-tertiary';
  if (value > 0) return 'text-semantic-negative';
  if (value < 0) return 'text-semantic-positive';
  return 'text-text-secondary';
}

// Days to cover : le back sert le VRAI quotient `SI / ADV`. Celui de FINRA est
// borné à [1 ; 999,99] et écrase 40 % des lignes de marchés listés — AMC
// affiche « 1 » pour 0,79. On montre le recalculé, et la mention dit que
// FINRA publie autre chose.
function formatDaysToCover(value) {
  if (isMissing(value)) return '—';
  return `${formatNumber(value, 2)} j`;
}

export default function ShortInterestCard({ latest, coverage }) {
  if (!latest) return null;

  const {
    settlementDate,
    publishedDate,
    dataAgeDays,
    shortInterest,
    previousShortInterest,
    changePercent,
    changeShares,
    changeUnavailableReason,
    averageDailyVolume,
    daysToCover,
    daysToCoverFinra,
    daysToCoverIsClamped,
    marketClass,
    issueName,
    splitInCycle,
    previousCycleRevised,
  } = latest;

  const changeReasonLabel = changeUnavailableReason
    ? CHANGE_UNAVAILABLE_LABELS[changeUnavailableReason] ?? null
    : null;

  const arrow = isMissing(changePercent)
    ? null
    : changePercent > 0
    ? '▲'
    : changePercent < 0
    ? '▼'
    : null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Positions courtes (short interest)
          </div>
          {/* L'âge de la donnée est structurel : les positions sont publiées au
              7e jour ouvré après le settlement, donc ce qui s'affiche a entre
              11 et 25 jours. Le masquer laisserait croire à du temps réel. */}
          <div className="text-xs text-text-secondary mt-1">
            Positions au {formatDateShort(settlementDate)}
            {publishedDate && <>, publiées le {formatDateShort(publishedDate)}</>}
            {!isMissing(dataAgeDays) && (
              <span className="text-text-tertiary">
                {' '}
                — il y a {formatNumber(dataAgeDays, 0)} j
              </span>
            )}
          </div>
        </div>
        {marketClass && (
          <span
            className="text-xxs px-2 py-0.5 rounded-badge bg-bg-hover text-text-secondary whitespace-nowrap"
            title={issueName ?? undefined}
          >
            {MARKET_CLASS_LABELS[marketClass] ?? marketClass}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Actions vendues à découvert
          </div>
          <div className="font-mono font-tabular text-text-primary text-base">
            {isMissing(shortInterest)
              ? '—'
              : formatLargeNumber(shortInterest, 'act.')}
          </div>
          {!isMissing(previousShortInterest) && (
            <div className="text-xxs text-text-tertiary mt-1 font-mono font-tabular">
              cycle précédent {formatLargeNumber(previousShortInterest, 'act.')}
            </div>
          )}
        </div>

        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Variation
          </div>
          {/* Une variation neutralisée sort à « — » PLUS sa raison. Le chiffre
              de FINRA existe dans ces cas (un +1 031 % sur un changement
              d'émetteur, un +100 % conventionnel quand le cycle précédent
              manque) mais il ne mesure pas ce qu'il prétend. */}
          {isMissing(changePercent) ? (
            <>
              <div className="font-mono font-tabular text-text-tertiary text-base">
                —
              </div>
              {changeReasonLabel && (
                <div className="text-xxs text-text-tertiary mt-1">
                  {changeReasonLabel}
                </div>
              )}
            </>
          ) : (
            <>
              <div
                className={`font-mono font-tabular text-base inline-flex items-center gap-1 ${changeClass(
                  changePercent
                )}`}
              >
                {arrow && <span className="text-xs">{arrow}</span>}
                <span>
                  {formatPercent(changePercent, {
                    alreadyPercent: true,
                    decimals: 2,
                  })}
                </span>
              </div>
              {!isMissing(changeShares) && (
                <div className="text-xxs text-text-tertiary mt-1 font-mono font-tabular">
                  {changeShares > 0 ? '+' : ''}
                  {formatLargeNumber(changeShares, 'act.')}
                </div>
              )}
            </>
          )}
        </div>

        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Jours de couverture
          </div>
          <div className="font-mono font-tabular text-text-primary text-base">
            {formatDaysToCover(daysToCover)}
          </div>
          {/* Mention sur l'EN-TÊTE seulement : sur un OTC, 38 points sur 39
              sont clampés (mesuré sur ABIT), donc un marqueur par point
              deviendrait du bruit. La nuance point par point vit dans le
              tooltip du graphique. */}
          {daysToCoverIsClamped && !isMissing(daysToCoverFinra) && (
            <div
              className="text-xxs text-text-tertiary mt-1"
              title="FINRA borne cette valeur à l'intervalle [1 ; 999,99]. FinTerminal affiche le quotient réel actions vendues à découvert / volume quotidien moyen."
            >
              FINRA affiche {formatNumber(daysToCoverFinra, 2)}
            </div>
          )}
          {!isMissing(averageDailyVolume) && (
            <div className="text-xxs text-text-tertiary mt-1 font-mono font-tabular">
              vol. moyen {formatLargeNumber(averageDailyVolume, 'act.')}
            </div>
          )}
        </div>
      </div>

      {(splitInCycle || previousCycleRevised) && (
        <div className="mt-3 pt-3 border-t border-border text-xxs text-text-tertiary space-y-1">
          {splitInCycle && <div>Split intervenu dans ce cycle.</div>}
          {previousCycleRevised && (
            <div>Le cycle précédent a été révisé par FINRA.</div>
          )}
        </div>
      )}

      {coverage?.points > 0 && (
        <div className="mt-3 pt-3 border-t border-border text-xxs text-text-tertiary">
          {formatNumber(coverage.points, 0)} cycles déclarés sur{' '}
          {formatNumber(coverage.expectedPoints, 0)} attendus
          {coverage.gaps.length > 0 && (
            <> · {formatNumber(coverage.gaps.length, 0)} sans déclaration</>
          )}
        </div>
      )}
    </div>
  );
}
