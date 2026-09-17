import { SEMANTIC_COLORS } from '../markets/colors';
import Sparkline from './Sparkline';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Tuile d'un indicateur de groupe étendu.
 *
 * TROIS RÈGLES D'AFFICHAGE, chacune tirée d'une mesure du back :
 *
 * 1. La variation d'un taux est en POINTS et celle d'un niveau en POURCENTAGE.
 *    Le back met `change_*_pct` à `null` sur les 39 séries `rate_like`, et
 *    `changeView` choisit le suffixe sur cette absence — pas sur une liste de
 *    clés tenue à la main, qui se périmerait à la première série ajoutée.
 * 2. AUCUNE COULEUR DIRECTIONNELLE sur la variation. La page d'avant colorait
 *    en vert une hausse et en rouge une baisse, ce qui est un avis : un spread
 *    de crédit qui monte, un VIX qui monte et un emploi qui monte ne se lisent
 *    pas dans le même sens, et il n'existe pas de convention qui vaille pour
 *    les soixante-quatre séries. Le SIGNE est rendu (le « + »), la valeur
 *    aussi ; le jugement reste au lecteur.
 * 3. La légende de la sparkline dit l'ÉCHANTILLONNAGE, jamais la fréquence de
 *    publication : « dernier point de chaque semaine » sur une série
 *    quotidienne, parce que c'est ce que la courbe montre.
 *
 * `series_id` est affiché : c'est ce qui permet d'aller lire la fiche FRED, et
 * c'est le seul identifiant machine qu'on assume à l'écran — il DÉSIGNE la
 * série plutôt que de se substituer à son nom.
 */
export default function IndicatorTile({ indicator, dense = false }) {
  if (!indicator) return null;
  const { label, fullLabel, valueText, dateText, changes, historyLegend, history, seriesId, note } = indicator;
  const missing = indicator.value === null;

  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '10px',
        padding: dense ? '10px 12px' : '12px 14px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.06em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
        title={fullLabel ?? undefined}
      >
        {label}
      </div>

      <div
        className="mt-1.5 font-mono font-tabular text-[19px] font-semibold leading-none"
        style={{ color: missing ? SEMANTIC_COLORS.textTertiary : SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
      >
        {valueText}
      </div>

      <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        {dateText}
        {indicator.frequencyText ? ` · publication ${indicator.frequencyText}` : ''}
      </div>

      {history.length >= 2 && (
        <div className="mt-2">
          <Sparkline points={history} ariaLabel={`Historique 12 mois — ${label}`} />
          <div className="mt-0.5 text-[9px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
            {historyLegend}
          </div>
        </div>
      )}

      <div
        className="mt-2 pt-2 flex flex-wrap gap-x-3 gap-y-0.5"
        style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
      >
        {changes.map((change) => (
          <span key={change.key} className="text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            <span style={{ color: SEMANTIC_COLORS.textMuted }}>{change.label} </span>
            <span
              className="font-mono font-tabular"
              style={{ color: change.text ? SEMANTIC_COLORS.textSecondary : SEMANTIC_COLORS.textMuted }}
            >
              {change.text ?? '—'}
            </span>
          </span>
        ))}
      </div>

      {(seriesId || note) && (
        <div className="mt-1.5 text-[9px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
          {seriesId && <span className="font-mono">FRED {seriesId}</span>}
          {note && <span title={note}> · historique limité</span>}
        </div>
      )}
    </div>
  );
}
