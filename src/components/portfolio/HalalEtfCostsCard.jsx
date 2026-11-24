import { Fragment, useMemo } from 'react';
import { Receipt } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useHalalEtfCosts } from '../../hooks/useHalalEtfCosts';
import { halalEtfCostsView, indexReturnFor, returnsAt } from '../../utils/halalEtfCosts';
import { formatDateShort } from '../../utils/date';
import { formatCurrency, formatPercent } from '../../utils/format';
import {
  FAILED_REASON,
  HALAL_ETF_COSTS_TITLE,
  HORIZONS,
  INDEX_PREFIX,
  LAUNCH_SINCE,
  LINK_TEXT,
  MALFORMED_REASON,
  NO_RANKING_NOTE,
  PAST_RETURNS_NOTE,
  SPREAD_PERIODS_NOTE,
  STALE_NOTE,
  UNKNOWN_CODE,
  UNRESOLVED_LABEL,
} from './halalEtfCostsLabels';

/**
 * Frais et rendements publiés des fonds halal US (R52-2), sur
 * `/portfolio/halal-etf-costs` (back #545). Un CONSTAT tiré des rapports
 * annuels, jamais un classement : les classes restent dans l'ordre servi,
 * aucune teinte de gain ou de perte, aucun mot de jugement. Sous chaque
 * classe, son indice large sur les MÊMES périodes, côte à côte.
 *
 * Quatre états : chargement → erreur (SEC muette : une panne n'est pas une
 * absence de frais) → corps sans liste → contenu.
 */
export default function HalalEtfCostsCard({ active = true }) {
  const query = useHalalEtfCosts(active);
  // `isPending`, pas `isLoading` : tant que la carte n'est pas visible la
  // requête est coupée, n'a pas de données et ne charge pas — `isLoading`
  // vaudrait `false` et l'écran dirait « réponse sans liste » avant l'appel.
  const view = useMemo(
    () => halalEtfCostsView(query.data, { isLoading: query.isPending, isError: query.isError }),
    [query.data, query.isPending, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-64" />
      </Frame>
    );
  }
  if (view.state === 'failed') {
    return (
      <Frame>
        <DataUnavailable reason={FAILED_REASON} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <DataUnavailable reason={MALFORMED_REASON} />
      </Frame>
    );
  }

  return (
    <Frame asOf={view.asOf}>
      <Sentence text={view.meaningText} code={view.meaningCode} />
      <Sentence text={view.kindText} code={view.kindCode} />
      {view.fundsRead !== null && (
        <p className="text-xs text-text-secondary">
          <span className="font-mono font-tabular">{view.fundsRead}</span> classes de parts lues sur{' '}
          <span className="font-mono font-tabular">{view.fundsServed}</span>.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary text-xxs uppercase tracking-wide border-b border-border">
              <th className="text-left font-normal py-2 pr-3">Fonds · classe</th>
              <th className="text-right font-normal py-2 px-2">Frais constatés</th>
              <th className="text-right font-normal py-2 px-2">Payés pour 10 000 $</th>
              {HORIZONS.map((h) => (
                <th key={h.key} className="text-right font-normal py-2 px-2">
                  {h.label}
                </th>
              ))}
              <th className="text-right font-normal py-2 pl-2">Exercice clos le</th>
            </tr>
          </thead>
          <tbody>
            {view.funds.map((f) => (
              <FundRows key={f.key} fund={f} />
            ))}
          </tbody>
        </table>
      </div>

      {view.periodsDiffer && <p className="text-xxs text-text-secondary">{SPREAD_PERIODS_NOTE}</p>}
      {view.returnsArePast && <p className="text-xxs text-text-tertiary">{PAST_RETURNS_NOTE}</p>}
      <p className="text-xxs text-text-tertiary">{NO_RANKING_NOTE}</p>
      {view.unresolved.length > 0 && (
        <p className="text-xxs text-text-tertiary">
          {UNRESOLVED_LABEL} : <span className="font-mono">{view.unresolved.join(' · ')}</span>
        </p>
      )}
    </Frame>
  );
}

function FundRows({ fund: f }) {
  const colSpan = 3 + HORIZONS.length;
  const loads = [...new Set(f.returns.map((r) => r.salesLoadText).filter(Boolean))];
  return (
    <Fragment>
      <tr className="border-t border-border/60 align-top" aria-label={f.symbol ?? undefined}>
        <td className="py-2 pr-3">
          <div className="text-text-primary">
            <span className="font-mono">{f.symbol ?? '—'}</span>
            {f.family && <span className="text-text-tertiary"> · {f.family}</span>}
          </div>
          <div className="text-xxs text-text-tertiary">
            {f.fundName}
            {f.className && f.className !== f.fundName && <> · {f.className}</>}
          </div>
          {loads.length > 0 && <div className="text-xxs text-text-tertiary">Rendements {loads.join(', ')}</div>}
          {f.url && (
            <a
              href={f.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xxs text-text-tertiary underline hover:text-text-primary"
            >
              {LINK_TEXT}
              {f.form && <> · {f.form}</>}
              {f.filingDate && <> déposé le {formatDateShort(f.filingDate)}</>}
            </a>
          )}
          {f.stale === true && f.ageDays !== null && (
            <div className="text-xxs text-text-secondary">{STALE_NOTE(f.ageDays)}</div>
          )}
        </td>
        {f.unavailableCode ? (
          <td colSpan={colSpan} className="py-2 px-2 text-text-tertiary">
            <Reason text={f.unavailableText} code={f.unavailableCode} />
          </td>
        ) : (
          <>
            <td className="py-2 px-2 text-right font-mono font-tabular text-text-primary">
              {f.expenseRatioPct !== null ? (
                formatPercent(f.expenseRatioPct, { alreadyPercent: true, withSign: false })
              ) : (
                <span className="font-sans text-text-tertiary">
                  <Reason text={f.expenseReasonText} code={f.expenseReasonCode} />
                </span>
              )}
            </td>
            <td className="py-2 px-2 text-right font-mono font-tabular text-text-secondary">
              {formatCurrency(f.paidPer10kUsd, 'USD', 0)}
            </td>
            {HORIZONS.map((h) => (
              <td key={h.key} className="py-2 px-2 text-right font-mono font-tabular text-text-primary">
                <ReturnCell rows={returnsAt(f, h.key)} launch={h.key === 'other'} />
              </td>
            ))}
          </>
        )}
        <td className="py-2 pl-2 text-right font-mono text-text-secondary">
          {f.periodEnd ? formatDateShort(f.periodEnd) : '—'}
          {f.ageDays !== null && <div className="text-xxs text-text-tertiary">{f.ageDays} j</div>}
        </td>
      </tr>
      {!f.unavailableCode &&
        f.indexes.map((ix, i) => (
          <tr key={`${f.key}|ix${i}`} className="align-top text-text-secondary">
            <td className="pb-2 pr-3 pl-3 text-xxs" title={ix.member ?? undefined}>
              {INDEX_PREFIX} : {ix.label ?? <Reason text={ix.labelReasonText} code={ix.labelReasonCode} />}
            </td>
            <td className="pb-2 px-2" />
            <td className="pb-2 px-2" />
            {HORIZONS.map((h) => (
              <td key={h.key} className="pb-2 px-2 text-right font-mono font-tabular text-xxs">
                <IndexCell index={ix} rows={returnsAt(f, h.key)} />
              </td>
            ))}
            <td className="pb-2 pl-2" />
          </tr>
        ))}
      {!f.unavailableCode && f.indexes.length === 0 && f.indexReasonCode && (
        <tr className="text-text-tertiary">
          <td colSpan={colSpan + 2} className="pb-2 pl-3 text-xxs">
            <Reason text={f.indexReasonText} code={f.indexReasonCode} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function ReturnCell({ rows, launch }) {
  if (rows.length === 0) return <span className="text-text-tertiary">—</span>;
  return rows.map((r, i) => (
    <div key={i} title={r.salesLoadText ?? undefined}>
      {formatPercent(r.returnPct, { alreadyPercent: true })}
      {launch && r.start && (
        <div className="font-sans text-xxs text-text-tertiary">{LAUNCH_SINCE(formatDateShort(r.start))}</div>
      )}
    </div>
  ));
}

function IndexCell({ index, rows }) {
  if (rows.length === 0) return null;
  return rows.map((r, i) => <div key={i}>{formatPercent(indexReturnFor(index, r), { alreadyPercent: true })}</div>);
}

function Reason({ text, code }) {
  if (text) return <>{text}</>;
  return (
    <>
      {UNKNOWN_CODE} <span className="font-mono">{code ?? '—'}</span>
    </>
  );
}

function Sentence({ text, code }) {
  if (text) return <p className="text-xs text-text-secondary leading-relaxed">{text}</p>;
  if (code) return <p className="text-xxs text-text-tertiary font-mono">{code}</p>;
  return null;
}

function Frame({ asOf, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Receipt size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-sm font-semibold text-text-primary">{HALAL_ETF_COSTS_TITLE}</h3>
        {asOf && <span className="text-xxs text-text-tertiary font-mono">· lu le {formatDateShort(asOf)}</span>}
      </div>
      {children}
    </div>
  );
}
