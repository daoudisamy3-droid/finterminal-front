import { useMemo } from 'react';
import Panel from '../panel/Panel';
import { useTickerRatios } from '../../hooks/useTickerRatios';
import { useTickerFundamentals } from '../../hooks/useTickerFundamentals';
import { DataUnavailable, LoadingSkeleton, MetricRow } from '../ui';
import { formatPercent } from '../../utils/format';

/**
 * Bloc « Rentabilité » de la Synthèse (F4-a) : ROE, marge nette et croissance
 * du chiffre d'affaires sur un an, repris d'`OverviewKPIs` (supprimé) avec les
 * mêmes sources et les mêmes formats. La croissance est celle que la carte
 * calculait déjà sur les deux derniers exercices servis ; rien n'est ajouté.
 */
export default function ProfitabilityBlock({ symbol }) {
  const ratiosQuery = useTickerRatios(symbol);
  const fundQuery = useTickerFundamentals(symbol);
  const ratios = ratiosQuery.data;
  const fundamentals = fundQuery.data;

  const revenueGrowth = useMemo(() => {
    if (!fundamentals || !fundamentals.income || fundamentals.income.length === 0) return null;
    const revenueRow = fundamentals.income.find((r) => r.label === "Chiffre d'affaires");
    if (!revenueRow || !fundamentals.years || fundamentals.years.length < 2) return null;
    const recent = revenueRow.values[fundamentals.years[0]];
    const previous = revenueRow.values[fundamentals.years[1]];
    if (!recent || !previous || previous === 0) return null;
    return (recent - previous) / previous;
  }, [fundamentals]);

  // Le back nomme la ligne absente chez Yahoo (`absent_lines`, F160) : la
  // croissance reste « — », et l'écran dit pourquoi (EOG, AIXA.DE, mesuré le 20/12).
  const revenueAbsent = Boolean(
    fundamentals?.income?.find((r) => r.label === "Chiffre d'affaires")?.absentNote
  );

  // Vert et rouge réservés aux variations : la croissance en est une.
  const growthClass =
    revenueGrowth !== null && revenueGrowth < 0
      ? 'text-semantic-negative'
      : revenueGrowth !== null && revenueGrowth > 0
        ? 'text-semantic-positive'
        : '';

  let body;
  if (ratiosQuery.isLoading || fundQuery.isLoading) {
    body = <LoadingSkeleton className="h-28" />;
  } else if (ratiosQuery.isError && fundQuery.isError) {
    body = <DataUnavailable reason="Les ratios et les comptes n’ont pas pu être chargés." />;
  } else {
    const pct = (v) => formatPercent(v ?? null, { alreadyPercent: false, withSign: false });
    body = (
      <div>
        <MetricRow label="ROE" value={pct(ratios?.roe)} />
        <MetricRow label="Marge nette" value={pct(ratios?.netMargin)} />
        <MetricRow
          label="Croissance du CA sur un an"
          value={
            <span className={growthClass}>
              {formatPercent(revenueGrowth, { alreadyPercent: false, withSign: true })}
            </span>
          }
        />
        {ratiosQuery.isError && (
          <p className="text-xxs text-text-tertiary mt-2">Ratios non chargés : ROE et marge nette restent « — ».</p>
        )}
        {revenueAbsent && revenueGrowth === null && (
          <p className="text-xxs text-text-tertiary mt-2">
            Yahoo ne sert plus le chiffre d’affaires de ce titre : la croissance du CA ne se calcule pas.
          </p>
        )}
        {fundQuery.isError && (
          <p className="text-xxs text-text-tertiary mt-2">Comptes non chargés : la croissance du CA reste « — ».</p>
        )}
      </div>
    );
  }

  return (
    <Panel title="Rentabilité" expandable={false}>
      {body}
    </Panel>
  );
}
