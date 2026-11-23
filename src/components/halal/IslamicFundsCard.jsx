import { useMemo } from 'react';
import { Landmark } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerIslamicFunds } from '../../hooks/useTickerIslamicFunds';
import { islamicFundsView } from '../../utils/islamicFunds';
import { formatDateShort } from '../../utils/date';
import { formatCurrency, formatLargeNumber, formatNumber, formatPercent } from '../../utils/format';
import {
  CERTIFIER_NOTE,
  FAILED_REASON,
  HELD_LABEL,
  ISLAMIC_FUNDS_TITLE,
  LINK_TEXT,
  MALFORMED_REASON,
  MATCH_NOTE,
  NOT_HELD_LABEL,
  REPORT_NOTE,
  STALE_NOTE,
  UNKNOWN_CODE,
  UNRESOLVED_LABEL,
} from './islamicFundsLabels';

/**
 * Présence dans les fonds islamiques US (R14-2), sur `/islamic-funds` (back
 * #507). Un SIGNAL, jamais un verdict : « non détenu au rapport du … », jamais
 * « non conforme ». Les fonds restent dans l'ordre servi, les deux compteurs
 * sont ceux du serveur, le pourcentage est affiché tel que déposé (déjà en
 * pour cent). Les montants sont en dollars par le NOM du champ N-PORT
 * (`value_usd`, `net_assets_usd`), jamais par une devise de profil.
 *
 * Quatre états : chargement → erreur (SEC muette : une panne n'est pas une
 * absence) → corps sans liste → contenu.
 */
export default function IslamicFundsCard({ symbol }) {
  const query = useTickerIslamicFunds(symbol);
  const view = useMemo(
    () => islamicFundsView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-40" />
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
      {view.meaningText ? (
        <p className="text-xs text-text-secondary leading-relaxed">{view.meaningText}</p>
      ) : (
        view.meaningCode && <p className="text-xxs text-text-tertiary font-mono">{view.meaningCode}</p>
      )}

      {view.isin ? (
        <p className="text-xs text-text-secondary">
          ISIN rapproché : <span className="font-mono text-text-primary">{view.isin}</span>
          {view.isinSourceText ? (
            <> · {view.isinSourceText}</>
          ) : (
            view.isinSourceCode && <span className="font-mono"> · {view.isinSourceCode}</span>
          )}
        </p>
      ) : (
        <p className="text-xs text-text-secondary leading-relaxed">
          {view.isinReasonText ?? (
            <>
              {UNKNOWN_CODE} <span className="font-mono">{view.isinReasonCode ?? '—'}</span>
            </>
          )}
        </p>
      )}

      {view.fundsAnswered !== null && view.fundsHolding !== null && view.fundsAnswered > 0 && (
        <p className="text-sm text-text-primary">
          Détenu par <span className="font-mono font-tabular">{view.fundsHolding}</span> des{' '}
          <span className="font-mono font-tabular">{view.fundsAnswered}</span> fonds qui ont pu répondre.
        </p>
      )}

      <ul className="divide-y divide-border/40">
        {view.funds.map((f) => (
          <FundRow key={f.key} fund={f} />
        ))}
      </ul>

      <p className="text-xxs text-text-tertiary leading-relaxed">{REPORT_NOTE}</p>
      <p className="text-xxs text-text-tertiary">{MATCH_NOTE}</p>
      <p className="text-xxs text-text-tertiary">{CERTIFIER_NOTE}</p>
      {view.unresolved.length > 0 && (
        <p className="text-xxs text-text-tertiary">
          {UNRESOLVED_LABEL} : <span className="font-mono">{view.unresolved.join(' · ')}</span>
        </p>
      )}
    </Frame>
  );
}

function FundRow({ fund: f }) {
  return (
    <li className="py-2 space-y-1" aria-label={f.symbols.join(' / ') || f.seriesId || undefined}>
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <span className="text-sm text-text-primary">
          <span className="font-mono">{f.symbols.join(' / ') || '—'}</span>
          {f.family && <span className="text-xs text-text-tertiary"> · {f.family}</span>}
        </span>
        <Presence fund={f} />
      </div>
      {f.held === true && (
        <p className="text-xs text-text-secondary font-mono font-tabular">
          {formatPercent(f.percentOfNetAssets, { alreadyPercent: true, withSign: false })} de l’actif net
          {' · '}
          {formatCurrency(f.valueUsd, 'USD', 0)}
          {f.balance !== null && (
            <>
              {' · '}
              {formatNumber(f.balance, 0)} {f.unitsText ?? f.unitsCode ?? ''}
            </>
          )}
        </p>
      )}
      <p className="text-xxs text-text-tertiary flex flex-wrap gap-x-3">
        {f.reportDate && <span>Rapport du {formatDateShort(f.reportDate)}</span>}
        {f.filingDate && <span>déposé le {formatDateShort(f.filingDate)}</span>}
        {f.ageDays !== null && <span className="font-mono">{f.ageDays} j</span>}
        {f.netAssetsUsd !== null && <span>actif net {formatLargeNumber(f.netAssetsUsd, '$')}</span>}
        {f.equities !== null && <span>{f.equities} actions en portefeuille</span>}
        {f.url && (
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-text-primary">
            {LINK_TEXT}
            {f.accession && <span className="font-mono"> · {f.accession}</span>}
          </a>
        )}
      </p>
      {f.stale === true && f.ageDays !== null && <p className="text-xxs text-text-secondary">{STALE_NOTE(f.ageDays)}</p>}
    </li>
  );
}

function Presence({ fund: f }) {
  if (f.held === true) return <span className="text-xs text-text-primary">{HELD_LABEL}</span>;
  if (f.held === false) {
    return (
      <span className="text-xs text-text-secondary">
        {NOT_HELD_LABEL(f.reportDate ? formatDateShort(f.reportDate) : '—')}
      </span>
    );
  }
  return (
    <span className="text-xs text-text-tertiary">
      {f.reasonText ?? (
        <>
          {UNKNOWN_CODE} <span className="font-mono">{f.reasonCode ?? '—'}</span>
        </>
      )}
    </span>
  );
}

function Frame({ asOf, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Landmark size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-sm font-semibold text-text-primary">{ISLAMIC_FUNDS_TITLE}</h3>
        {asOf && <span className="text-xxs text-text-tertiary font-mono">· lu le {formatDateShort(asOf)}</span>}
      </div>
      {children}
    </div>
  );
}
