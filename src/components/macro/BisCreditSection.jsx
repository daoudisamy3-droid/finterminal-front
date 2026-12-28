import { Fragment, useMemo, useState } from 'react';

import { useMarketColors } from '../markets/colors';
import { useBisCredit } from '../../hooks/useMacroBis';
import { CREDIT_PERIODS, creditHistoryView, creditView } from '../../utils/macroBis';
import SectionShell, { Card } from './SectionShell';
import IndicatorTile from './IndicatorTile';
import { BisFreshness, DetailState, PeriodButtons, ServedNote } from './BisParts';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Crédit privé et écart crédit/PIB (BRI) » — `/macro/bis/credit`
 * (back #1450), sous-onglet Taux. Le tableau donne le dernier trimestre de
 * chaque zone : crédit au secteur privé non financier en % du PIB (tous
 * prêteurs, banques) et écart crédit/PIB en points. Au clic, une tuile par
 * mesure servie, avec son historique. Une mesure que la BRI ne publie pas
 * pour la zone est nommée, jamais mise à zéro ; aucun seuil, aucune teinte.
 */
export default function BisCreditSection({ id, title, visible }) {
  const C = useMarketColors();
  const query = useBisCredit(null, { enabled: visible });
  const view = useMemo(() => (query.data ? creditView(query.data) : null), [query.data]);
  const [area, setArea] = useState(null);

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Crédit au secteur privé non financier en % du PIB, et écart du ratio à sa tendance longue — trimestriel"
      visible={visible}
      query={query}
      view={view}
      skeletonHeight={360}
      emptyReason="Aucune zone servie par la BRI."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          {area && <CreditDetail area={area} visible={visible} onClose={() => setArea(null)} />}
          <Card padding="12px 16px">
            {!area && (
              <div className="mb-2 text-[11px]" style={{ color: C.textTertiary }}>
                Choisissez une zone pour voir chaque mesure et son historique.
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]" style={{ fontFamily: SANS, minWidth: '560px' }}>
                <thead>
                  <tr style={{ color: C.textTertiary }} className="text-[10px] uppercase tracking-[0.06em]">
                    <th className="text-left font-medium py-1.5 pr-3">Zone</th>
                    <th className="text-right font-medium py-1.5 px-3">Crédit privé</th>
                    <th className="text-right font-medium py-1.5 px-3">dont banques</th>
                    <th className="text-right font-medium py-1.5 px-3">Écart crédit/PIB</th>
                    <th className="text-right font-medium py-1.5 pl-3">Trimestre</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => (
                    <Fragment key={r.area}>
                      <tr style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                        <td className="py-1.5 pr-3">
                          <button
                            type="button"
                            onClick={() => setArea(r.area)}
                            aria-pressed={area === r.area}
                            aria-label={`Détail du crédit — ${r.name}`}
                            className="text-left underline-offset-2 hover:underline"
                            style={{ color: area === r.area ? C.textPrimary : C.textSecondary }}
                          >
                            {r.name}
                          </button>
                          {r.isAggregate && (
                            <span className="ml-1.5 text-[10px]" style={{ color: C.textTertiary }}>
                              agrégat
                            </span>
                          )}
                        </td>
                        {['all', 'banks', 'gap'].map((k) => {
                          const cell = r.cells[k];
                          return (
                            <td
                              key={k}
                              className="py-1.5 px-3 text-right font-mono font-tabular"
                              style={{ color: cell.value === null ? C.textTertiary : C.textPrimary }}
                              title={cell.missing ?? undefined}
                            >
                              {cell.text}
                              {cell.olderPeriod && (
                                <span className="block text-[10px]" style={{ color: C.textTertiary }}>
                                  {cell.olderPeriod}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-1.5 pl-3 text-right font-mono font-tabular" style={{ color: C.textTertiary }}>
                          {r.periodText}
                        </td>
                      </tr>
                      {r.areaNote && (
                        <tr>
                          <td colSpan={5} className="pb-2">
                            <ServedNote prefix="Note" text={r.areaNote} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-2 text-[10px] leading-relaxed" style={{ color: C.textTertiary }}>
              « — » : mesure non publiée par la BRI pour cette zone (survol pour la raison). L’écart est
              la différence entre le ratio crédit/PIB et sa tendance (filtre HP), en points de PIB.
            </div>
            <BisFreshness freshness={view.freshness} />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function CreditDetail({ area, visible, onClose }) {
  const C = useMarketColors();
  const [period, setPeriod] = useState('10a');
  const query = useBisCredit(area, { enabled: visible });
  const view = useMemo(() => (query.data ? creditHistoryView(query.data, period) : null), [query.data, period]);

  return (
    <DetailState query={query} view={view}>
      {view?.state === 'ready' && (
        <Card padding="14px 16px">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-medium" style={{ color: C.textPrimary }}>
              {view.name}
            </div>
            <div className="flex items-center gap-3">
              <PeriodButtons
                periods={CREDIT_PERIODS}
                value={period}
                onChange={setPeriod}
                label={`Période de l’historique — ${view.name}`}
              />
              <button type="button" onClick={onClose} className="text-[11px]" style={{ color: C.textTertiary }}>
                Fermer
              </button>
            </div>
          </div>
          <div className="mt-2.5 grid gap-2.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {view.tiles.map((t) => (
              <IndicatorTile key={t.key} indicator={t} dense />
            ))}
          </div>
          {view.missing.length > 0 && (
            <div className="mt-2.5 text-[11px]" style={{ color: C.textTertiary }}>
              Non publié par la BRI pour cette zone : {view.missing.join(', ')}.
            </div>
          )}
          {view.areaNote && (
            <div className="mt-2">
              <ServedNote prefix="Note" text={view.areaNote} />
            </div>
          )}
        </Card>
      )}
    </DetailState>
  );
}
