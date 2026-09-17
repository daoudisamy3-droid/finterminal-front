import { useState } from 'react';
import { AlertTriangle, History } from 'lucide-react';
import { DataUnavailable, EmptyState, LoadingSkeleton, TimeframeToggle } from '../ui';
import ScreenerPagination from '../screener/ScreenerPagination';
import { useTickerAnalystActions } from '../../hooks/useTickerAnalystActions';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { paginate } from '../../utils/filings';
import {
  ACTION_PERIODS,
  ACTIONS_DEFAULT_MONTHS,
  ACTIONS_PAGE_SIZE,
  formatAmount,
} from '../../utils/analysts';

const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left';

const TONE_TEXT = {
  positive: 'text-semantic-positive',
  negative: 'text-semantic-negative',
  info: 'text-semantic-info',
  neutral: 'text-text-secondary',
};

const PERIOD_LABELS = ACTION_PERIODS.map((p) => p.label);

function GradeCell({ row }) {
  if (!row.toGrade && !row.fromGrade) return <span className="text-text-tertiary">—</span>;
  // Une note antérieure identique n'apporte rien : on ne répète pas « Buy → Buy ».
  if (!row.gradeChanged) {
    return <span className="text-text-primary">{row.toGrade ?? row.fromGrade}</span>;
  }
  return (
    <span className="whitespace-nowrap">
      <span className="text-text-tertiary">{row.fromGrade}</span>
      <span className="text-text-tertiary"> → </span>
      <span className="text-text-primary">{row.toGrade}</span>
    </span>
  );
}

// Les objectifs de cours sont en devise de COTATION : celle du profil.
function TargetCell({ row, currency }) {
  const tone = row.targetAction ? TONE_TEXT[row.targetAction.tone] : 'text-text-secondary';
  if (row.priceTarget === null && row.priorPriceTarget === null) {
    return (
      <span className="text-text-tertiary">
        {row.targetAction ? `${row.targetAction.label}, sans montant` : '—'}
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap">
      {row.targetChanged && (
        <>
          <span className="text-text-tertiary">{formatAmount(row.priorPriceTarget, currency)}</span>
          <span className="text-text-tertiary"> → </span>
        </>
      )}
      <span className={tone}>{formatAmount(row.priceTarget, currency)}</span>
      {row.targetAction && (
        <span className="text-xxs text-text-tertiary"> · {row.targetAction.label}</span>
      )}
    </span>
  );
}

function ActionsList({ view, currency }) {
  const [offset, setOffset] = useState(0);
  const page = paginate(view.rows, offset, ACTIONS_PAGE_SIZE);
  const { counts } = view;

  return (
    <div className="space-y-3">
      <p className="text-xxs text-text-tertiary">
        {/* Tronquée, la liste n'atteint pas le début de la fenêtre : on ne
            dit donc pas « depuis le … » des lignes servies. */}
        {view.truncation
          ? `${formatNumber(counts.total, 0)} changements les plus récents (fenêtre ouverte le ${formatDateShort(view.window?.since)})`
          : `${formatNumber(counts.total, 0)} changements depuis le ${formatDateShort(view.window?.since)}`}{' '}
        · {formatNumber(counts.upgrades, 0)} relèvement
        {counts.upgrades > 1 ? 's' : ''} · {formatNumber(counts.downgrades, 0)} abaissement
        {counts.downgrades > 1 ? 's' : ''} · {formatNumber(counts.initiations, 0)} initiation
        {counts.initiations > 1 ? 's' : ''}
        {view.truncation ? ' (sur les lignes servies)' : ''}
      </p>

      <div className="w-full overflow-x-auto border border-border rounded-card">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={TH}>Date</th>
              <th className={TH}>Courtier</th>
              <th className={TH}>Action</th>
              <th className={TH}>Note</th>
              <th className={TH}>Objectif de cours</th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((row) => (
              <tr
                key={row.key}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
              >
                <td className="py-1.5 px-3 font-mono font-tabular text-xs text-text-primary whitespace-nowrap">
                  {formatDateShort(row.day)}
                </td>
                <td className="py-1.5 px-3 text-xs text-text-primary">{row.firm}</td>
                <td className="py-1.5 px-3 text-xs whitespace-nowrap">
                  {row.action ? (
                    <span className={TONE_TEXT[row.action.tone]}>{row.action.label}</span>
                  ) : (
                    <span className="text-text-tertiary">—</span>
                  )}
                </td>
                <td className="py-1.5 px-3 text-xs">
                  <GradeCell row={row} />
                </td>
                <td className="py-1.5 px-3 font-mono font-tabular text-xs">
                  <TargetCell row={row} currency={currency} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ScreenerPagination
        total={page.total}
        limit={page.limit}
        offset={page.offset}
        onOffsetChange={setOffset}
      />
    </div>
  );
}

export default function AnalystActionsTable({ symbol, currency }) {
  const [periodLabel, setPeriodLabel] = useState(
    ACTION_PERIODS.find((p) => p.months === ACTIONS_DEFAULT_MONTHS).label
  );
  const months = ACTION_PERIODS.find((p) => p.label === periodLabel).months;
  const { data: view, isLoading, isError, isPlaceholderData } = useTickerAnalystActions(
    symbol,
    months
  );

  let body;
  if (isLoading) {
    body = <LoadingSkeleton className="h-48" />;
  } else if (view?.state === 'unavailable') {
    body = <DataUnavailable reason={view.reason} />;
  } else if (isError || !view) {
    body = (
      <DataUnavailable reason="L’historique des notes n’a pas pu être chargé. Réessaie plus tard." />
    );
  } else if (view.state === 'empty') {
    body = <EmptyState icon={History} title={view.message} description={view.depth} />;
  } else {
    body = (
      <>
        {/* `key` : revenir à la première page quand la période change. */}
        <ActionsList key={months} view={view} currency={currency} />
        {view.depth && <p className="text-xxs text-text-tertiary mt-2">{view.depth}</p>}
      </>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">
            Relèvements et abaissements
          </h3>
          <p className="text-xxs text-text-tertiary">
            Changements de note et d’objectif, courtier par courtier
            {view?.sourceLabel ? ` · Source : ${view.sourceLabel}` : ''}
          </p>
        </div>
        {/* Sans source, changer de période ne changerait rien : pas de sélecteur. */}
        {view?.state !== 'unavailable' && (
          <div className={isPlaceholderData ? 'opacity-60' : undefined}>
            <TimeframeToggle options={PERIOD_LABELS} value={periodLabel} onChange={setPeriodLabel} />
          </div>
        )}
      </div>

      {view?.truncation && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-card border border-semantic-warning/40 bg-semantic-warning/10 px-3 py-2 text-xs text-semantic-warning">
          <AlertTriangle size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
          <span>{view.truncation}</span>
        </div>
      )}

      <div className="p-4">{body}</div>

      <p className="px-4 py-2 border-t border-border text-xxs text-text-tertiary leading-relaxed">
        Notes relayées dans le vocabulaire de chaque courtier, sans échelle commune.
        Objectifs en devise de cotation{currency ? ` (${currency})` : ''}.
      </p>
    </div>
  );
}
