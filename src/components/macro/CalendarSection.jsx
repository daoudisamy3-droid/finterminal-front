import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroCalendar } from '../../hooks/useMacroExtended';
import { calendarView } from '../../utils/macroExtended';
import SectionShell, { Card, SectionFooter } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Panneau « Prochaines publications ».
 *
 * AUCUNE HEURE. L'API FRED `releases/dates` n'en sert pas — le calendrier web
 * de FRED, si, mais ce n'est pas ce que le back lit. Afficher « 14:30 » à côté
 * du CPI serait une affirmation que rien dans le payload ne soutient, et un
 * lecteur à Paris la lirait dans son fuseau. La colonne s'arrête donc à la
 * date et à « dans N jours ».
 *
 * `days_ahead` VIENT DU BACK et n'est pas recalculé côté client : recompter
 * depuis `new Date()` ferait diverger les deux d'un jour selon le fuseau du
 * navigateur, exactement comme `data_age_days` du short interest.
 *
 * `truncated` EST DIT. Le back lit trois pages FRED au plus (~870 lignes par
 * mois toutes releases confondues) ; au-delà, des publications plus lointaines
 * manquent, et un panneau silencieux se lirait comme un calendrier complet.
 *
 * Le FOMC N'EST PAS LÀ, et c'est une absence décidée côté back : la release
 * « FOMC Press Release » apparaît chaque jour du calendrier FRED, donc
 * inexploitable. Ne pas l'ajouter par une autre source sans la mesurer.
 */
export default function CalendarSection({ id, title, visible, days = 30 }) {
  const query = useMacroCalendar(days, { enabled: visible });
  const view = useMemo(() => (query.data ? calendarView(query.data) : null), [query.data]);

  return (
    <SectionShell
      id={id}
      title={title}
      hint={view?.windowText ? `Fenêtre ${view.windowText}` : null}
      visible={visible}
      query={query}
      view={view}
      skeletonHeight={280}
      emptyReason="Aucune publication annoncée dans la fenêtre."
    >
      {view && (
        <Card padding="6px 0">
          <ul>
            {view.rows.map((row, index) => (
              <li
                key={`${row.date}-${row.releaseId}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2 sm:flex-nowrap"
                style={{
                  borderTop: index === 0 ? 'none' : `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                  fontFamily: SANS,
                }}
              >
                <span
                  className="font-mono font-tabular text-[12px] shrink-0"
                  style={{ color: SEMANTIC_COLORS.textPrimary, minWidth: '82px' }}
                >
                  {row.dateText}
                </span>
                <span
                  className="text-[12px] flex-1 min-w-0"
                  style={{ color: SEMANTIC_COLORS.textSecondary }}
                  title={row.fredName ?? undefined}
                >
                  {row.label}
                </span>
                <span
                  className="text-[11px] shrink-0 text-right"
                  style={{ color: SEMANTIC_COLORS.textTertiary, minWidth: '92px' }}
                >
                  {row.daysAheadText}
                </span>
              </li>
            ))}
          </ul>

          {view.truncatedText && (
            <div className="px-4 pt-2 text-[11px]" style={{ color: SEMANTIC_COLORS.amber }}>
              {view.truncatedText}
            </div>
          )}

          <div className="px-4">
            <SectionFooter
              source={view.source}
              extra={`${view.trackedCount} publications suivies · aucune heure servie par FRED · les réunions du FOMC ne sont pas dans ce calendrier`}
            />
          </div>
        </Card>
      )}
    </SectionShell>
  );
}
