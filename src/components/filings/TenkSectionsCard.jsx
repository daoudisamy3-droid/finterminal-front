import { useMemo } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { useTickerTenkSections } from '../../hooks/useTickerTenkSections';
import { tenkSectionsView } from '../../utils/tenkSections';
import { formatDateShort } from '../../utils/date';
import {
  CHANGE_HEADER,
  CHECKED,
  FAILED_REASON,
  FILED,
  INTRO,
  LATEST_HEADER,
  LINK_TEXT,
  MALFORMED_REASON,
  PERIOD,
  PREVIOUS_HEADER,
  SECTION_HEADER,
  STALE_NOTE,
  TITLE,
} from './tenkSectionsLabels';

/**
 * Volume des sections du 10-K (R47-2), en tête de Dépôts SEC. Sa propre
 * requête : un refus ou une panne n'enlève pas la liste des dépôts. Aucune
 * couleur : une section plus longue n'est ni bonne ni mauvaise.
 */
export default function TenkSectionsCard({ symbol }) {
  const query = useTickerTenkSections(symbol);
  const view = useMemo(
    () => tenkSectionsView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-24" />
      </Frame>
    );
  }
  if (view.state === 'refused') return <CoverageRefusal view={view} title={TITLE} />;
  if (view.state === 'failed' || view.state === 'malformed') {
    return (
      <Frame>
        <DataUnavailable reason={view.state === 'failed' ? FAILED_REASON : MALFORMED_REASON} />
      </Frame>
    );
  }
  if (view.state === 'absent') {
    return (
      <Frame>
        <p className="text-sm text-text-primary">{view.reason}</p>
      </Frame>
    );
  }
  if (view.state === 'nofiling') {
    return (
      <Frame>
        <p className="text-sm text-text-primary">{view.reason}</p>
        <Checked checked={view.checked} />
      </Frame>
    );
  }

  return (
    <Frame>
      <p className="text-xs text-text-secondary leading-relaxed">{INTRO}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-text-tertiary align-top">
              <th className="py-1 pr-3 font-medium">{SECTION_HEADER}</th>
              <FilingHeader label={LATEST_HEADER} filing={view.latest} />
              <FilingHeader label={PREVIOUS_HEADER} filing={view.previous} />
              <th className="py-1 font-medium">{CHANGE_HEADER}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {view.sections.map((s) => (
              <tr key={s.item} className="align-top">
                <td className="py-1 pr-3 text-text-primary">
                  {s.label} <span className="font-mono text-text-tertiary">{s.item}</span>
                </td>
                <Cell cell={s.latest} />
                <Cell cell={s.previous} />
                <Cell cell={s.change} last />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Checked checked={view.checked} />
    </Frame>
  );
}

function FilingHeader({ label, filing }) {
  return (
    <th className="py-1 pr-3 font-medium">
      <span className="block">{label}</span>
      {filing && (
        <span className="block font-normal text-xxs">
          {filing.period && <span className="block">{PERIOD(formatDateShort(filing.period))}</span>}
          {filing.filed && <span className="block">{FILED(formatDateShort(filing.filed))}</span>}
          {filing.url && (
            <a
              href={filing.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-text-secondary hover:text-text-primary"
            >
              {LINK_TEXT}
            </a>
          )}
          {filing.unread && filing.detail && <span className="block">{filing.detail}</span>}
        </span>
      )}
    </th>
  );
}

function Cell({ cell, last = false }) {
  return (
    <td className={last ? 'py-1' : 'py-1 pr-3'}>
      {cell.value !== null ? (
        <span className="text-text-primary font-mono font-tabular">{cell.value}</span>
      ) : (
        <span className="text-text-tertiary">{cell.reason}</span>
      )}
    </td>
  );
}

function Checked({ checked }) {
  if (!checked.on) return null;
  return (
    <p className="text-xxs text-text-tertiary">
      {CHECKED(formatDateShort(checked.on))}
      {checked.staleDays !== null && <> · {STALE_NOTE(checked.staleDays)}</>}
    </p>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{TITLE}</h3>
      {children}
    </div>
  );
}
