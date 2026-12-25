import Panel from '../panel/Panel';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerRatios } from '../../hooks/useTickerRatios';
import { DataUnavailable, LoadingSkeleton, MetricRow } from '../ui';
import { formatLargeNumber, formatNumber, aggregateSymbol as symbolFor } from '../../utils/format';
import { withheldRatioNote } from '../../utils/withheldRatios';

// Un ratio retiré pour devises mêlées dit pourquoi, à côté de son « — » (F164).
function withheldNote(ratios, field) {
  const note = withheldRatioNote(ratios, field);
  return note ? <span className="text-text-tertiary">{note}</span> : undefined;
}

/**
 * Bloc « Valorisation » de la Synthèse (F4-a, labo lot 3 vague 2 tâche 1) :
 * capitalisation, P/E TTM et P/B, repris d'`OverviewKPIs` (supprimé) avec les
 * mêmes sources et les mêmes formats. Le P/E vient de `/ratios`, comme
 * l'en-tête (F20, `check:header-pe`) : `/quote` n'en sert aucun.
 *
 * Le cadre reste dans tous les états : une panne dit laquelle des deux
 * lectures manque, et une case non servie reste « — ».
 */
export default function ValuationBlock({ symbol, currency = null }) {
  const quoteQuery = useTickerQuote(symbol);
  const ratiosQuery = useTickerRatios(symbol);
  const quote = quoteQuery.data;
  const ratios = ratiosQuery.data;

  // La capitalisation est le seul montant du bloc, et son unité n'est pas
  // celle du prix sur une cotation en sous-unité (mesuré sur RIO.L).
  const currencySymbol = symbolFor(currency);

  let body;
  if (quoteQuery.isLoading || ratiosQuery.isLoading) {
    body = <LoadingSkeleton className="h-28" />;
  } else if (quoteQuery.isError && ratiosQuery.isError) {
    body = <DataUnavailable reason="Le cours et les ratios n’ont pas pu être chargés." />;
  } else {
    body = (
      <div>
        <MetricRow label="Capitalisation" value={formatLargeNumber(quote?.marketCap ?? null, currencySymbol)} />
        <MetricRow
          label="P/E TTM"
          value={formatNumber(ratios?.peTtm ?? null, 1)}
          comparison={withheldNote(ratios, 'peTtm')}
        />
        <MetricRow
          label="P/B"
          value={formatNumber(ratios?.pb ?? null, 1)}
          comparison={withheldNote(ratios, 'pb')}
        />
        {quoteQuery.isError && (
          <p className="text-xxs text-text-tertiary mt-2">Cours non chargé : la capitalisation reste « — ».</p>
        )}
        {ratiosQuery.isError && (
          <p className="text-xxs text-text-tertiary mt-2">Ratios non chargés : P/E et P/B restent « — ».</p>
        )}
      </div>
    );
  }

  return (
    <Panel title="Valorisation" expandable={false}>
      {body}
    </Panel>
  );
}
