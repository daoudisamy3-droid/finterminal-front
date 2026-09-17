import { AlertTriangle } from 'lucide-react';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../ui';
import { usePortfolioPerformance } from '../../hooks/usePortfolioPerformance';
import { horizonWarningText } from '../../utils/portfolioPerformance';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { MetricValue } from '../risk/RiskCard';

function Shell({ children, right }) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Performance</h3>
          <p className="text-xxs text-text-tertiary">
            Pondérée par le temps (TWR) et pondérée par l’argent (XIRR), en euros
          </p>
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function Tile({ label, sublabel, value, muted, children }) {
  return (
    <div className="border border-border rounded-card bg-bg p-3 flex flex-col gap-1 min-w-0">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">{label}</div>
      {sublabel && <div className="text-xxs text-text-tertiary">{sublabel}</div>}
      <div
        className={`font-mono font-tabular text-xl font-semibold ${
          muted ? 'text-text-secondary' : 'text-text-primary'
        }`}
      >
        {value}
      </div>
      {children}
    </div>
  );
}

function DrawdownLine({ label, dd }) {
  if (!dd) return null;
  if (dd.state !== 'content') {
    return (
      <div className="text-xs text-text-secondary">
        {label} : — {dd.reason ? `(${dd.reason})` : ''}
      </div>
    );
  }
  return (
    <div className="py-1.5 border-b border-border last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-text-secondary">{label}</span>
        <span className="font-mono font-tabular text-sm text-text-primary">{dd.maxText}</span>
      </div>
      <div className="text-xxs text-text-tertiary">
        pic le {formatDateShort(dd.peakDate)}, creux le {formatDateShort(dd.troughDate)}, {dd.recovery} ·
        courant {dd.currentText} depuis le {formatDateShort(dd.currentPeakDate)}
      </div>
    </div>
  );
}

function MetricsTable({ title, rows, unavailable }) {
  return (
    <div className="min-w-0">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">{title}</div>
      {unavailable ? (
        <p className="text-xs text-text-secondary">{unavailable}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.key} className="py-1.5 flex items-start justify-between gap-3">
              <span className="text-xs text-text-secondary">{r.label}</span>
              <MetricValue metric={r} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Carte « Performance » — `/portfolio/performance` (back PR #102).
 *
 * Section AUTONOME, comme `PerformanceHeader` et `RiskSection` : une panne de
 * cette route n'emporte pas la page.
 *
 * Trois chiffres qui ne se confondent pas :
 * - le TWR, performance des TITRES, flux neutralisés ;
 * - le XIRR, rendement de l'ARGENT placé, recopié de `/summary` ;
 * - la variation de la courbe de valeur, versements COMPRIS — pas une
 *   performance, et la carte le dit dans les termes du back.
 * Aucun des trois n'est recalculé ici, et surtout pas depuis `/history`.
 */
export default function PerformanceCard() {
  const { data: view, isLoading, isError } = usePortfolioPerformance();

  if (isLoading) {
    return (
      <Shell>
        <div className="p-4">
          <LoadingSkeleton className="h-48" />
        </div>
      </Shell>
    );
  }

  // 200 avec `unavailable_reason` : un fait, pas une panne.
  if (view?.state === 'unavailable') {
    return (
      <Shell>
        <div className="p-4 space-y-1">
          <p className="text-xs text-text-secondary">{view.reason}</p>
          {view.incompleteDates.length > 0 && (
            <p className="text-xxs text-text-tertiary">
              Séances concernées : {view.incompleteDates.slice(0, 10).map(formatDateShort).join(', ')}
              {view.incompleteDates.length > 10 &&
                ` et ${formatNumber(view.incompleteDates.length - 10, 0)} autres`}
              .
            </p>
          )}
        </div>
      </Shell>
    );
  }

  if (isError || !view) {
    return (
      <Shell>
        <div className="p-4">
          <DataUnavailable reason="La performance du portefeuille n’a pas pu être calculée. Réessaie plus tard." />
        </div>
      </Shell>
    );
  }

  const { twr, moneyWeighted: mw, valueChange: vc, benchmark: b, riskFree: rf, coverage } = view;
  const warning = horizonWarningText(twr);

  return (
    <Shell
      right={
        <span className="text-xxs text-text-tertiary">
          séance close du {formatDateShort(view.asOf)} · calcul FinTerminal
        </span>
      }
    >
      <div className="p-4 space-y-4">
        {warning && (
          <div className="flex items-start gap-2 border border-border rounded-card bg-bg-hover px-3 py-2">
            <AlertTriangle size={14} strokeWidth={1.5} className="text-text-tertiary shrink-0 mt-0.5" />
            <p className="text-xxs text-text-secondary leading-relaxed">{warning}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <Tile
            label="TWR cumulé"
            sublabel={`du ${formatDateShort(coverage.firstSession)} au ${formatDateShort(coverage.lastSession)}`}
            value={twr.cumulativeText}
          >
            <span className="text-xxs text-text-tertiary">
              {formatNumber(twr.windowDays, 0)} jours · {formatNumber(coverage.sessions, 0)} séances
            </span>
          </Tile>
          <Tile
            label="TWR annualisé"
            sublabel="pondéré par le temps"
            value={twr.annualizedText}
            muted={twr.horizonWarning}
          >
            {twr.horizonWarning && (
              <span className="text-xxs text-text-tertiary">horizon inférieur à un an, voir l’avertissement</span>
            )}
          </Tile>
          <Tile
            label="XIRR annualisé"
            sublabel="pondéré par l’argent"
            value={mw?.text ?? '—'}
            muted={mw?.horizonWarning}
          >
            {mw && (
              <span className="text-xxs text-text-tertiary">
                valorisé au {formatDateShort(mw.valuationDate)} · {formatNumber(mw.windowDays, 0)} jours
              </span>
            )}
          </Tile>
          <Tile label="Variation de la valeur" sublabel="versements compris" value={vc?.changeText ?? '—'} muted>
            {vc && (
              <span className="text-xxs text-text-tertiary">
                {vc.firstText} → {vc.lastText}
              </span>
            )}
          </Tile>
        </div>

        <div className="text-xxs text-text-tertiary leading-relaxed space-y-1">
          <p className="text-xs text-text-secondary">
            Le TWR neutralise les achats et les ventes : il mesure ce qu’ont fait les titres, séance après
            séance. Le XIRR pèse chaque euro par la durée où il est resté placé : il dépend aussi du moment
            où l’argent est entré.
          </p>
          {/* Phrases du back, rendues telles quelles. */}
          {mw?.note && <p>{mw.note}</p>}
          {vc?.note && <p>{vc.note}</p>}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">Drawdowns (indice de richesse du TWR)</div>
            <DrawdownLine label="Portefeuille" dd={view.portfolio.drawdown} />
            {b.unavailable ? (
              <div className="text-xs text-text-secondary">
                {b.symbol ?? 'Benchmark'} : {b.unavailable}
              </div>
            ) : (
              <DrawdownLine label={`${b.symbol ?? 'Benchmark'}`} dd={b.drawdown} />
            )}
            <div className="pt-2 text-xxs text-text-tertiary leading-relaxed">
              Benchmark {b.symbol ?? '—'}
              {b.name ? ` (${b.name})` : ''}, {b.priceSeries ?? ''}, en {b.currency ?? '—'} converti en{' '}
              {b.convertedTo ?? '—'} : TWR cumulé{' '}
              <span className="font-mono font-tabular text-text-secondary">{b.cumulativeText}</span>, annualisé{' '}
              <span className="font-mono font-tabular text-text-secondary">{b.annualizedText}</span>
              {b.carriedForward ? ` · ${formatNumber(b.carriedForward, 0)} séances reportées` : ''}.
            </div>
            <div className="pt-1 text-xxs text-text-tertiary leading-relaxed">
              Taux sans risque : {rf.name ?? '—'} ({rf.source ?? '—'}, {rf.series ?? '—'}, {rf.dayCount ?? '—'}) —
              moyenne{' '}
              <span className="font-mono font-tabular text-text-secondary">{rf.meanText}</span> du{' '}
              {formatDateShort(rf.firstDate)} au {formatDateShort(rf.lastDate)}
              {rf.unavailable ? ` · ${rf.unavailable}` : ''}.
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xxs text-text-tertiary">
              Mesures à seuil : sous leur nombre d’observations minimal, elles ne sont pas un chiffre — la
              ligne dit quand elles le deviendront.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <MetricsTable title="Portefeuille" rows={view.portfolio.rows} />
              <MetricsTable
                title={`Contre ${b.symbol ?? 'le benchmark'}`}
                rows={view.relative.rows}
                unavailable={view.relative.unavailable}
              />
            </div>
          </div>
        </div>

        <ExpandableNote
          label={`Hypothèses de calcul (${formatNumber(view.assumptions.length, 0)})`}
          items={view.assumptions}
          intro={view.formula ? <span className="font-mono">{view.formula}</span> : null}
        />
      </div>
    </Shell>
  );
}
