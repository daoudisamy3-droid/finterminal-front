import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerGrowthEstimates } from '../../hooks/useTickerGrowthEstimates';
import { formatDateShort } from '../../utils/date';
import { formatPercent } from '../../utils/format';
import { growthIndexNote, growthTone } from '../../utils/analysts';

const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4';

const TONE_CLASSES = {
  positive: 'text-semantic-positive',
  negative: 'text-semantic-negative',
  neutral: 'text-text-secondary',
};

// Les croissances arrivent en FRACTION (0,1831 = +18,31 %) : `formatPercent`
// avec son défaut `alreadyPercent: false`. AIXA.DE `0q` vaut 1,8358, soit
// +183,58 % — pas une erreur d'échelle, une base trimestrielle faible.
function Pct({ value }) {
  return (
    <span className={TONE_CLASSES[growthTone(value)]}>
      {formatPercent(value, { decimals: 2, withSign: true })}
    </span>
  );
}

// F73 : la base est une perte ou zéro — aucun pourcentage, aucune couleur.
function LossBase({ lossBase }) {
  return (
    <>
      <span className="text-text-secondary">—</span>
      <span className="block text-xxs text-text-tertiary font-sans">{lossBase.reason}</span>
      <span className="block text-xxs text-text-tertiary whitespace-nowrap">
        BPA : {lossBase.amounts}
      </span>
    </>
  );
}

function Frame({ children, sourceLabel }) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-semibold text-text-primary">
          Croissance attendue du BPA
        </h3>
        {sourceLabel && (
          <span className="text-xxs text-text-tertiary">Source : {sourceLabel}</span>
        )}
      </div>
      {children}
    </div>
  );
}

export default function GrowthEstimatesTable({ symbol }) {
  const { data: view, isLoading, isError } = useTickerGrowthEstimates(symbol);

  if (isLoading) {
    return (
      <Frame>
        <div className="p-4">
          <LoadingSkeleton className="h-32" />
        </div>
      </Frame>
    );
  }
  if (view?.state === 'unavailable') {
    return (
      <Frame>
        <div className="p-4">
          <DataUnavailable reason={view.reason} />
        </div>
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <div className="p-4">
          <DataUnavailable reason="La croissance attendue n’a pas pu être chargée. Réessaie plus tard." />
        </div>
      </Frame>
    );
  }

  const refHeader = view.indexSymbol ?? 'Référence';

  return (
    <Frame sourceLabel={view.sourceLabel}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Période</th>
              <th className={`${TH} text-right`}>{symbol}</th>
              {view.showIndex && (
                <th className={`${TH} text-right`} title={view.indexName ?? undefined}>
                  {refHeader}
                </th>
              )}
              {view.showIndustry && <th className={`${TH} text-right`}>Industrie</th>}
              {view.showSector && <th className={`${TH} text-right`}>Secteur</th>}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr
                key={row.period}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
              >
                <td className="py-2 px-4 text-left whitespace-nowrap">
                  <span className="text-sm text-text-primary">{row.label}</span>
                  {row.periodEnd && (
                    <span className="block text-xxs text-text-tertiary">
                      fin {formatDateShort(row.periodEnd)} (arrondie au mois par la source)
                    </span>
                  )}
                </td>
                <td className="py-2 px-4 text-right font-mono font-tabular text-[13px]">
                  {row.lossBase ? <LossBase lossBase={row.lossBase} /> : <Pct value={row.stock} />}
                </td>
                {view.showIndex && (
                  <td className="py-2 px-4 text-right font-mono font-tabular text-[13px]">
                    <Pct value={row.index} />
                  </td>
                )}
                {view.showIndustry && (
                  <td className="py-2 px-4 text-right font-mono font-tabular text-[13px]">
                    <Pct value={row.industry} />
                  </td>
                )}
                {view.showSector && (
                  <td className="py-2 px-4 text-right font-mono font-tabular text-[13px]">
                    <Pct value={row.sector} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-2 border-t border-border text-xxs text-text-tertiary leading-relaxed">
        Croissance publiée par la source, non recalculée. « — »
        {view.rows.some((r) => r.lossBase) ? ' sans autre mention' : ''} : aucune
        estimation publiée pour la période.{' '}
        {growthIndexNote(view, symbol)}
      </p>
    </Frame>
  );
}
