import { formatNumber } from '../../utils/format';
import { BRIDGE_FX_SOURCE } from './performanceBridgeLabels';

const TH = 'py-1 px-2 text-xxs font-normal uppercase tracking-wider text-text-tertiary';
const NUM = 'py-1.5 px-2 text-right font-mono font-tabular text-xs whitespace-nowrap';

function Reason({ reason }) {
  return reason.label ?? <span className="font-mono">{reason.code}</span>;
}

function Frame({ children }) {
  return (
    <div className="border border-border rounded-card bg-bg p-3 space-y-3">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        D’où vient la performance (TWR cumulé)
      </div>
      {children}
    </div>
  );
}

/**
 * Le pont du TWR (F44) : quatre TWR dans l'ordre servi. Une marche n'est jamais
 * seule — ses bornes selon l'ordre sont dans la colonne voisine. Aucune teinte
 * de sens : ni gain ni perte n'est coloré.
 */
export default function PerformanceBridgeBlock({ bridge }) {
  if (!bridge) return null;

  if (bridge.state === 'unavailable') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          <Reason reason={bridge.reason} />
        </p>
      </Frame>
    );
  }

  if (bridge.state === 'unreadable') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          Le détail servi contient une étape que cet écran ne connaît pas : il n’est pas affiché.
        </p>
      </Frame>
    );
  }

  const { ecb } = bridge;
  const ecbLines = ecb && !ecb.unavailable;

  return (
    <Frame>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Étape, dans cet ordre</th>
              <th className={`${TH} text-right`}>Marche</th>
              <th className={`${TH} text-right`}>TWR après l’étape</th>
              <th className={`${TH} text-right`}>Marche selon l’ordre</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {bridge.steps.map((s) => (
              <tr key={s.key} data-step={s.key}>
                <td className="py-1.5 px-2 text-xs text-text-secondary">{s.label}</td>
                <td className={`${NUM} text-text-primary`}>{s.stepText ?? 'départ'}</td>
                <td className={`${NUM} text-text-primary`}>{s.stateText}</td>
                <td className={`${NUM} text-text-tertiary`}>{s.rangeText ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xxs text-text-secondary leading-relaxed">
        La dernière ligne est le TWR cumulé affiché plus haut. La taille d’une marche dépend de
        l’ordre dans lequel on l’ajoute : la dernière colonne en donne les bornes, aucune marche ne
        se lit seule.
      </p>
      <p className="text-xxs text-text-secondary leading-relaxed">
        Frais observés : <span className="font-mono font-tabular">{bridge.feesText}</span>
        {bridge.ordersWithFees !== null && bridge.orders !== null && (
          <>
            {' '}
            sur {formatNumber(bridge.ordersWithFees, 0)} ordres sur {formatNumber(bridge.orders, 0)},
            lus sur les transactions saisies
          </>
        )}
        . Dividendes comptés : <span className="font-mono font-tabular">{bridge.dividendsText}</span>.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className={`${TH} text-left`}>Change par ligne</th>
                <th className={`${TH} text-right`}>Chaîne affichée</th>
                {ecbLines && <th className={`${TH} text-right`}>Fixing BCE</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bridge.lines.map((l) => (
                <tr key={l.ticker} data-line={l.ticker}>
                  <td className="py-1.5 px-2 font-mono text-xs text-text-secondary">{l.ticker}</td>
                  <td className={`${NUM} text-text-primary`}>{l.text}</td>
                  {ecbLines && <td className={`${NUM} text-text-tertiary`}>{l.ecbText}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {bridge.linkIsCarino && (
            <p className="text-xxs text-text-tertiary leading-relaxed mt-1">
              Parts quotidiennes liées par la méthode de Carino : leur somme redonne la marche de
              change.
            </p>
          )}
        </div>

        {ecb && (
          <div className="min-w-0 space-y-1">
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">
              Le même calcul au fixing BCE
            </div>
            {ecb.unavailable ? (
              <p className="text-xs text-text-secondary">
                <Reason reason={ecb.unavailable} />
              </p>
            ) : (
              <>
                <p className="text-xs text-text-secondary">
                  TWR cumulé <span className="font-mono font-tabular text-text-primary">{ecb.twrText}</span>,
                  écart au TWR affiché{' '}
                  <span className="font-mono font-tabular text-text-primary">{ecb.gapText}</span>, marche de
                  change <span className="font-mono font-tabular">{ecb.fxStepText}</span>.
                </p>
                <p className="text-xxs text-text-tertiary leading-relaxed">
                  Écart entre les deux taux de change
                  {ecb.daysCompared !== null && <> sur {formatNumber(ecb.daysCompared, 0)} séances</>} :
                  médiane {ecb.medianGapText}, au plus {ecb.maxGapText}. Il ne remplace pas le TWR
                  affiché.
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* `bridge.note` n'est pas recopiée : elle cite un nom de champ (F45). Elle seule
          disait quel change sert la chaîne. */}
      <p className="text-xxs text-text-tertiary leading-relaxed">{BRIDGE_FX_SOURCE}</p>
    </Frame>
  );
}
