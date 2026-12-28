import { Calendar } from 'lucide-react';
import { useTickerCalendarDates } from '../../hooks/useTickerCalendarDates';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { dayStatusLabel, daysPhrase, missingDayLabel, PAIR_INVERTED_SENTENCE } from '../../utils/calendarDates';
import { isoDay } from '../../utils/portfolioDca';
import { formatLargeNumber, formatNumber } from '../../utils/format';

const dayLabel = (block) => dayStatusLabel(block.date, block.upcoming);
const HISTORY_STATUS = (upcoming) => (upcoming === true ? 'à venir' : upcoming === false ? 'passé' : 'statut non servi');
const fmtEps = (v) => (v == null ? '—' : formatNumber(v, 2));

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-text-secondary">{label}</span>
      <span className="text-text-primary font-mono font-tabular text-[13px] text-right">{children}</span>
    </div>
  );
}

function Title({ source = null, framed = false }) {
  // Dans un cadre (`Panel` « Dates clés » de la Synthèse, F4-a), le titre est
  // celui du cadre : seule la source reste.
  if (framed) return source ? <p className="text-xxs text-text-tertiary">Source : {source}</p> : null;
  return (
    <div className="flex items-center gap-2">
      <Calendar size={16} strokeWidth={1.5} className="text-text-secondary" />
      <h3 className="text-xxs uppercase tracking-wider text-text-tertiary">
        Dates clés{source ? ` (${source})` : ''}
      </h3>
    </div>
  );
}

const isRangeEmpty = ({ low, average, high }) => low == null && average == null && high == null;

function RangeRow({ label, range, format }) {
  const { low, average, high } = range;
  if (isRangeEmpty(range)) return <Row label={label}>—</Row>;
  return (
    <Row label={label}>
      {format(average)} <span className="text-text-tertiary">({format(low)} à {format(high)})</span>
    </Row>
  );
}

/**
 * Dates clés d'une action (`/calendar-dates`), source nommée par la réponse.
 * Carte distincte de « Prochains événements » et « Prochains résultats » :
 * autre source, pas de fusion. `compact` en Synthèse ; `full` ajoute les
 * estimations et la liste des dates de résultats.
 *
 * F163-2 : « CA attendu » n'a PAS de devise. `/calendar-dates` ne la sert pas
 * (NVO, 2026-12-25 : 80,4 Md sans code), et celle des comptes n'est pas celle
 * du consensus Yahoo (VALE3.SA : comptes en BRL, consensus en USD). Montant nu,
 * dit comme tel, plutôt qu'un code supposé.
 */
export default function KeyDatesCard({ symbol, variant = 'compact', framed = false }) {
  const { data, isLoading, isError, error } = useTickerCalendarDates(symbol);
  const frame = framed ? '' : 'bg-bg-card border border-border rounded-card p-5';

  if (isLoading || (!data && !isError)) {
    return (
      <div className={frame}>
        <LoadingSkeleton className="h-32" />
      </div>
    );
  }
  if (isError || !data) {
    const detail = error?.response?.data?.detail;
    return (
      <div className={`${frame} space-y-3`}>
        <Title framed={framed} />
        <DataUnavailable reason={typeof detail === 'string' && detail ? detail : 'Impossible de charger les dates clés'} />
      </div>
    );
  }

  const full = variant === 'full';
  const next = data.nextEarnings;
  return (
    <div className={`${frame} space-y-3`} data-testid="key-dates-card" data-variant={variant}>
      <Title source={data.source} framed={framed} />
      <div className="space-y-1.5 text-sm">
        <Row label="Prochains résultats">
          {next ? (
            <>
              {isoDay(next.date)}
              {daysPhrase(next.daysUntil) && <span className="text-text-tertiary"> · {daysPhrase(next.daysUntil)}</span>}
            </>
          ) : data.earningsReasonLabel ? (
            missingDayLabel(data.earningsReasonLabel)
          ) : (
            'Aucune date de résultats à venir servie'
          )}
        </Row>
        <Row label="EPS attendu (moyenne)">{fmtEps(data.epsEstimates.average)}</Row>
        <Row label="Détachement du dividende">
          {data.exDividend ? dayLabel(data.exDividend) : missingDayLabel(data.exDividendReasonLabel)}
        </Row>
        <Row label="Paiement du dividende">
          {data.payment ? dayLabel(data.payment) : missingDayLabel(data.paymentReasonLabel ?? data.reasonLabel)}
        </Row>
        {data.pairInverted && (
          <p className="text-xxs text-text-tertiary" data-testid="key-dates-pair-inverted">
            {PAIR_INVERTED_SENTENCE}
          </p>
        )}
      </div>

      {full && (
        <div className="border-t border-border pt-3 space-y-1.5 text-sm">
          <RangeRow label="EPS attendu" range={data.epsEstimates} format={fmtEps} />
          <RangeRow
            label="CA attendu"
            range={data.revenueEstimates}
            format={(v) => (v == null ? '—' : formatLargeNumber(v, ''))}
          />
          {!isRangeEmpty(data.revenueEstimates) && (
            <p className="text-xxs text-text-tertiary">Devise du chiffre d’affaires attendu non servie par la source.</p>
          )}
        </div>
      )}

      {full && (
        <div className="border-t border-border pt-3">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">Dates de résultats</div>
          {data.earningsHistory.length === 0 ? (
            <p className="text-sm text-text-secondary">Aucune date de résultats servie</p>
          ) : (
            <ul className="space-y-1 text-sm" data-testid="key-dates-history">
              {data.earningsHistory.map((e) => (
                <li key={e.date} className="flex justify-between gap-4 font-mono font-tabular text-[13px] text-text-primary">
                  <span>{isoDay(e.date)}</span>
                  <span className="text-text-tertiary">{HISTORY_STATUS(e.upcoming)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data.note && (
        <details className="text-xxs text-text-tertiary leading-relaxed">
          <summary className="cursor-pointer">Note de la source</summary>
          <p className="mt-1">{data.note}</p>
        </details>
      )}
      <p className="text-xxs text-text-tertiary">
        {[data.source, `au ${isoDay(data.asOf)}`].filter(Boolean).join(' · ')}
      </p>
    </div>
  );
}
