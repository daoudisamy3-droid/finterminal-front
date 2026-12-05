import { useMemo } from 'react';
import { LoadingSkeleton, DataUnavailable } from '../../ui';
import { useMarketsIpoCalendar } from '../../../hooks/useMarketsIpoCalendar';
import { cacheLabel, formatCount, ipoView } from '../../../utils/ipoCalendar';
import { formatDateShort, formatRelativeTime } from '../../../utils/date';
import { useMarketColors } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';
const MONO = 'JetBrains Mono, IBM Plex Mono, monospace';

// Styles de module : fonctions de la palette du thème (F3-b2).
const CARD = (C) => ({
  backgroundColor: C.cardBg,
  border: `0.5px solid ${C.cardBorder}`,
  borderRadius: '8px',
  fontFamily: SANS,
});

const TH = (C) => ({
  color: C.textTertiary,
  fontSize: '10px',
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  padding: '8px 12px',
  borderBottom: `0.5px solid ${C.cardBorder}`,
  whiteSpace: 'nowrap',
});

const TD = (C) => ({
  padding: '8px 12px',
  fontSize: '12px',
  color: C.textPrimary,
  borderBottom: `0.5px solid ${C.cardBorder}`,
  verticalAlign: 'top',
});

const NUM = (C) => ({ ...TD(C), fontFamily: MONO, fontVariantNumeric: 'tabular-nums', textAlign: 'right', whiteSpace: 'nowrap' });

function Message({ title, children }) {
  const C = useMarketColors();
  return (
    <div style={{ ...CARD(C), padding: '32px 16px', textAlign: 'center' }}>
      <p style={{ fontSize: '13px', color: C.textSecondary }}>{title}</p>
      {children && (
        <p style={{ fontSize: '11px', color: C.textTertiary, marginTop: '6px' }}>
          {children}
        </p>
      )}
    </div>
  );
}

/**
 * Sous-onglet IPO de la page Marchés.
 *
 * Suit le système de style du sous-arbre `markets/**` (styles en ligne depuis
 * `colors.js`), pas les jetons Tailwind du reste de l'application.
 */
export default function IpoTab() {
  const C = useMarketColors();
  const query = useMarketsIpoCalendar();
  const view = useMemo(
    () => ipoView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return <LoadingSkeleton className="h-[320px]" />;
  }
  if (view.state === 'failed') {
    return <DataUnavailable reason="Impossible de charger le calendrier des IPO" />;
  }
  // `source: "none"` : on n'a rien pu LIRE. Ce n'est pas « aucune IPO ».
  if (view.state === 'unavailable') {
    return (
      <Message title="Calendrier des IPO indisponible">
        {view.why} Ce n’est pas l’absence d’introductions en bourse.
      </Message>
    );
  }
  if (view.state === 'empty') {
    return (
      <Message title="Finnhub ne liste aucune introduction en bourse sur les 30 prochains jours">
        Ce n’est pas la preuve qu’aucune n’est prévue. Source : {view.source ?? '—'} ·{' '}
        {cacheLabel(view.cached) ?? ''}
      </Message>
    );
  }

  const freshness = [
    `Source : ${view.source ?? '—'}`,
    'fenêtre de 30 jours à partir d’aujourd’hui',
    cacheLabel(view.cached),
    query.dataUpdatedAt ? `chargé ${formatRelativeTime(new Date(query.dataUpdatedAt))}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div style={{ fontFamily: SANS }}>
      <div
        className="flex items-baseline justify-between gap-3 flex-wrap"
        style={{ marginBottom: '10px' }}
      >
        <h2
          className="text-[10px] uppercase tracking-[0.08em] font-medium"
          style={{ color: C.textSecondary }}
        >
          {view.count} introduction{view.count > 1 ? 's' : ''} du{' '}
          {formatDateShort(view.first)} au {formatDateShort(view.last)}
        </h2>
        <span style={{ fontSize: '11px', color: C.textTertiary }}>
          {freshness}
        </span>
      </div>

      <div style={{ ...CARD(C), overflowX: 'auto' }}>
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th style={{ ...TH(C), textAlign: 'left' }}>Date</th>
              <th style={{ ...TH(C), textAlign: 'left' }}>Société</th>
              <th style={{ ...TH(C), textAlign: 'left' }}>Place</th>
              <th style={{ ...TH(C), textAlign: 'left' }}>Statut</th>
              <th style={{ ...TH(C), textAlign: 'right' }}>Prix (fourchette)</th>
              <th style={{ ...TH(C), textAlign: 'right' }}>Actions offertes</th>
              <th style={{ ...TH(C), textAlign: 'right' }}>Montant visé</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row, index) => (
              <tr key={`${row.date}-${row.symbol ?? row.name}-${index}`}>
                <td style={{ ...TD(C), fontFamily: MONO, whiteSpace: 'nowrap' }}>{row.dateLabel}</td>
                <td style={TD(C)}>
                  <span style={{ fontFamily: MONO, fontWeight: 600, marginRight: '8px' }}>
                    {row.symbol ?? '—'}
                  </span>
                  <span style={{ color: C.textSecondary }}>{row.name ?? '—'}</span>
                </td>
                <td style={{ ...TD(C), color: C.textSecondary, whiteSpace: 'nowrap' }}>
                  {row.exchange ?? '—'}
                </td>
                <td style={{ ...TD(C), color: C.textSecondary, whiteSpace: 'nowrap' }}>
                  {row.status ?? '—'}
                </td>
                <td
                  style={{ ...NUM(C), color: row.price ? C.textPrimary : C.textTertiary }}
                  title={row.price ? undefined : 'prix non encore fixé'}
                >
                  {row.priceLabel}
                </td>
                <td style={NUM(C)}>{formatCount(row.shares)}</td>
                <td
                  style={{
                    ...NUM(C),
                    color: row.value === null ? C.textTertiary : C.textPrimary,
                    cursor: row.valueWhy ? 'help' : undefined,
                  }}
                  title={row.valueWhy ?? undefined}
                >
                  {formatCount(row.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p style={{ fontSize: '11px', color: C.textTertiary, marginTop: '8px', lineHeight: 1.5 }}>
        Prix et montants en nombres nus : Finnhub ne sert pas la devise de
        l’opération. Le montant visé est servi tel quel par Finnhub, sans
        recalcul ; sans prix fixé, il n’est pas affiché.
      </p>
      {/* Relevé du 2026-09-16 sur les quatre lignes à prix : le montant vaut
          exactement haut de fourchette × actions offertes × 1,15 (BMB :
          20 × 35 M × 1,15 = 805 M), soit vraisemblablement l'option de
          surallocation incluse. Finnhub ne le documente pas : l'écran ne
          l'affirme donc pas, et n'en recalcule rien. */}
    </div>
  );
}
