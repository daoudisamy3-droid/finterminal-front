import { useMarketColors } from '../markets/colors';
import Sparkline from './Sparkline';
import MomentumBlock from './MomentumBlock';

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
export default function IndicatorTile({
  indicator,
  dense = false,
  onOpen = null,
  open = false,
  noteMark = 'historique limité',
}) {
  const C = useMarketColors();
  if (!indicator) return null;
  const { label, fullLabel, valueText, dateText, changes, historyLegend, history, seriesId, note } = indicator;
  const missing = indicator.value === null;
  // F183 : sur les groupes que la route de détail sert, le nom ouvre la série
  // sur tout son historique, sous la grille.
  const name = onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      aria-pressed={open}
      className="text-left uppercase underline decoration-dotted underline-offset-2"
      title={`Ouvrir le détail${fullLabel ? ` — ${fullLabel}` : ''}, sur tout l’historique FRED`}
    >
      {label}
    </button>
  ) : (
    label
  );

  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        padding: dense ? '10px 12px' : '12px 14px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.06em] font-medium"
        style={{ color: C.textSecondary }}
        title={onOpen ? undefined : fullLabel ?? undefined}
      >
        {name}
      </div>

      <div
        className="mt-1.5 font-mono font-tabular text-[19px] font-semibold leading-none"
        style={{ color: missing ? C.textTertiary : C.textPrimary, letterSpacing: '-0.02em' }}
      >
        {valueText}
      </div>

      <div className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
        {dateText}
        {indicator.frequencyText ? ` · publication ${indicator.frequencyText}` : ''}
      </div>

      {history.length >= 2 && (
        <div className="mt-2">
          <Sparkline points={history} ariaLabel={`Historique 12 mois — ${label}`} />
          <div className="mt-0.5 text-[9px]" style={{ color: C.textMuted }}>
            {historyLegend}
          </div>
        </div>
      )}

      <div
        className="mt-2 pt-2 flex flex-wrap gap-x-3 gap-y-0.5"
        style={{ borderTop: `0.5px solid ${C.cardBorder}` }}
      >
        {changes.map((change) => (
          <span key={change.key} className="text-[10px]" style={{ color: C.textTertiary }}>
            <span style={{ color: C.textMuted }}>{change.label} </span>
            <span
              className="font-mono font-tabular"
              style={{ color: change.text ? C.textSecondary : C.textMuted }}
            >
              {change.text ?? '—'}
            </span>
            {!change.text && change.reason && <span style={{ color: C.textMuted }}> ({change.reason})</span>}
          </span>
        ))}
      </div>

      <MomentumBlock momentum={indicator.momentum} />

      {/* Source nommée par la tuile quand ce n'est pas FRED (Trésor, OFR, Banque mondiale). */}
      {indicator.sourceText && (
        <div className="mt-1.5 text-[9px]" style={{ color: C.textMuted }}>
          {indicator.sourceText}
        </div>
      )}

      {(seriesId || note) && (
        <div className="mt-1.5 text-[9px]" style={{ color: C.textMuted }}>
          {seriesId && <span className="font-mono">FRED {seriesId}</span>}
          {note && <span title={note}> · {noteMark}</span>}
        </div>
      )}
    </div>
  );
}
