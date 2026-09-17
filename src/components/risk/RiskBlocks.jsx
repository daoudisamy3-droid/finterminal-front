import { AlertTriangle } from 'lucide-react';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { MetricValue, RiskCard } from './RiskCard';
import UnderwaterChart from './UnderwaterChart';

const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 border-b border-border last:border-b-0">
      <span className="text-xs text-text-secondary">{label}</span>
      <span className="text-xs text-text-primary font-mono font-tabular text-right">{children}</span>
    </div>
  );
}

// --- Indice de référence -----------------------------------------------------------

/**
 * Toujours rendu, en tête d'onglet : un bêta, une force relative ne se lisent
 * pas sans l'indice ET la règle qui l'a choisi. Les deux drapeaux de décalage
 * s'affichent en toutes lettres quand ils sont levés (RIO contre ^FTSE).
 */
export function BenchmarkStrip({ view }) {
  const b = view.benchmark;
  return (
    <div className="bg-bg-card border border-border rounded-card px-4 py-3 space-y-2">
      <div className="flex items-baseline gap-x-6 gap-y-1 flex-wrap">
        <div>
          <span className="text-xxs uppercase tracking-wider text-text-tertiary mr-2">
            Indice de référence
          </span>
          <span className="text-sm text-text-primary font-semibold">
            {b.name ?? b.symbol ?? '—'}
          </span>
          {b.symbol && b.name && (
            <span className="text-xs text-text-secondary font-mono ml-2">{b.symbol}</span>
          )}
          {b.currency && <span className="text-xxs text-text-tertiary ml-2">{b.currency}</span>}
        </div>
        <div className="text-xs text-text-secondary">
          Choisi par : <span className="text-text-primary">{b.rule ?? 'règle non précisée'}</span>
          {b.symbolMarket && (
            <span className="text-text-tertiary"> · place du titre selon la source : {b.symbolMarket}</span>
          )}
        </div>
      </div>
      <div className="text-xxs text-text-tertiary">
        Titre en {view.currency ?? '—'} ({view.timezone ?? '—'}) · indice {b.timezone ?? '—'} ·
        séance close du {formatDateShort(view.asOf)} · aucune conversion de change
      </div>
      {b.unavailable && (
        <p className="text-xs text-text-secondary">{b.unavailable}</p>
      )}
      {b.notes.map((note) => (
        <div
          key={note}
          className="flex items-start gap-2 border border-border rounded-card bg-bg-hover px-3 py-2"
        >
          <AlertTriangle size={14} strokeWidth={1.5} className="text-semantic-warning shrink-0 mt-0.5" />
          <p className="text-xxs text-text-secondary leading-relaxed">{note}</p>
        </div>
      ))}
    </div>
  );
}

// --- Drawdown ---------------------------------------------------------------------

export function DrawdownBlock({ view }) {
  const dd = view.drawdown;
  if (!dd || dd.state !== 'content') {
    return (
      <RiskCard title="Drawdown" source="calcul FinTerminal (Yahoo Finance)">
        <p className="text-xs text-text-secondary">
          {dd?.reason ?? 'Drawdown indisponible pour ce titre.'}
        </p>
      </RiskCard>
    );
  }
  return (
    <RiskCard
      title="Drawdown — recul depuis le plus haut"
      subtitle={`${formatNumber(dd.sessions, 0)} séances, du ${formatDateShort(dd.firstSession)} au ${formatDateShort(
        dd.lastSession
      )} · ${dd.priceSeries ?? ''}`}
      source="calcul FinTerminal (Yahoo Finance)"
      footer={<p>{view.underwaterRule ? `Un point par semaine : ${view.underwaterRule}.` : null}</p>}
    >
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 min-w-0">
          <UnderwaterChart rows={view.underwater} maxDrawdown={dd.max} />
        </div>
        <div className="space-y-3">
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">Drawdown maximal</div>
            <div className="font-mono font-tabular text-2xl font-semibold text-text-primary">{dd.maxText}</div>
          </div>
          <div>
            <Row label="Pic">{formatDateShort(dd.peakDate)}</Row>
            <Row label="Creux">{formatDateShort(dd.troughDate)}</Row>
            <Row label="Récupération">
              <span className="font-sans">{dd.recovery}</span>
            </Row>
          </div>
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">Drawdown courant</div>
            <div className="font-mono font-tabular text-lg text-text-primary">{dd.currentText}</div>
            <div className="text-xxs text-text-tertiary">
              depuis le plus haut du {formatDateShort(dd.currentPeakDate)}
            </div>
          </div>
        </div>
      </div>
    </RiskCard>
  );
}

// --- VaR --------------------------------------------------------------------------

export function VarBlock({ view }) {
  const m = view.varMeta;
  return (
    <RiskCard
      title="VaR et CVaR à 1 jour"
      subtitle={
        m
          ? `Perte journalière, ${m.method ?? '—'} · ${m.priceSeries ?? ''} · fenêtre du ${formatDateShort(
              m.windowFirst
            )} au ${formatDateShort(m.windowLast)}`
          : null
      }
      source="calcul FinTerminal (Yahoo Finance)"
      footer={
        // Phrase du back, rendue telle quelle : elle nomme déjà l'absence.
        m?.tenDayNote ? <p>{m.tenDayNote}</p> : m?.tenDayReason ? <p>VaR 10 jours : {m.tenDayReason}.</p> : null
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Niveau</th>
              <th className={`${TH} text-right`} title="Perte dépassée une séance sur 20 (95 %) ou sur 100 (99 %)">
                VaR
              </th>
              <th className={`${TH} text-right`} title="Perte moyenne des séances au-delà de la VaR">
                CVaR
              </th>
              <th className={`${TH} text-right`}>Observations</th>
            </tr>
          </thead>
          <tbody>
            {view.var.map((r) => (
              <tr key={r.key} className="border-b border-border last:border-b-0">
                <td className="py-2 px-3 text-sm text-text-primary">{r.label}</td>
                <td className="py-2 px-3 text-right font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                  {r.varText}
                </td>
                <td className="py-2 px-3 text-right font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                  {r.cvarText}
                </td>
                <td className="py-2 px-3 text-right text-xxs text-text-tertiary">
                  {r.missing ? (
                    <span>{r.pending ?? r.reason ?? '—'}</span>
                  ) : (
                    <span className="font-mono font-tabular">
                      {r.count}
                      {r.tail !== null && ` · ${formatNumber(r.tail, 0)} en queue`}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RiskCard>
  );
}

// --- Régression -------------------------------------------------------------------

export function RegressionBlock({ view }) {
  const r = view.regression;
  const b = view.benchmark;
  const title = `Bêta contre ${b.name ?? b.symbol ?? 'l’indice'}`;
  if (r.state !== 'content') {
    return (
      <RiskCard title={title} source="calcul FinTerminal (Yahoo Finance)">
        <p className="text-xs text-text-secondary">
          {r.reason ?? 'Régression indisponible pour ce titre.'}
        </p>
      </RiskCard>
    );
  }
  const a = r.alignment;
  return (
    <RiskCard
      title={title}
      subtitle={`Régression titre = a + β·indice, rendements simples · ${r.priceSeries ?? ''} des deux côtés${
        r.excessOfRiskFree === false ? ' · rendements bruts, sans taux sans risque' : ''
      }`}
      source="calcul FinTerminal (Yahoo Finance)"
      footer={
        <>
          {a && (
            <p>
              Séances communes du {formatDateShort(a.first)} au {formatDateShort(a.last)} :{' '}
              {formatNumber(a.common, 0)} ; écartées faute de cotation en face :{' '}
              {formatNumber(a.droppedSymbol, 0)} côté titre, {formatNumber(a.droppedBenchmark, 0)} côté
              indice.
            </p>
          )}
          {r.weeklyRule && <p>Hebdomadaire : {r.weeklyRule}.</p>}
          <p>
            L’« ordonnée à l’origine » n’est pas un alpha de Jensen : elle est estimée sur rendements bruts,
            sans taux sans risque, et se lit avec son erreur-type.
          </p>
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Mesure</th>
              <th className={`${TH} text-right`}>
                Quotidien
                {r.dailyObservations !== null && (
                  <span className="block normal-case tracking-normal font-mono font-tabular">
                    {formatNumber(r.dailyObservations, 0)} obs.
                  </span>
                )}
              </th>
              <th className={`${TH} text-right`}>
                Hebdomadaire
                {r.weeklyObservations !== null && (
                  <span className="block normal-case tracking-normal font-mono font-tabular">
                    {formatNumber(r.weeklyObservations, 0)} obs.
                  </span>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr key={row.key} className="border-b border-border last:border-b-0 align-top">
                <td
                  className={`py-2 px-3 text-xs ${row.indent ? 'pl-6 text-text-secondary' : 'text-text-primary'}`}
                  title={row.hint}
                >
                  {row.label}
                  {row.hint && <span className="block text-xxs text-text-tertiary">{row.hint}</span>}
                </td>
                <td className="py-2 px-3">
                  <MetricValue metric={row.daily} showCount={row.daily.missing} />
                </td>
                <td className="py-2 px-3">
                  <MetricValue metric={row.weekly} showCount={row.weekly.missing} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RiskCard>
  );
}

// --- Rendements glissants --------------------------------------------------------

function Cell({ cell, kind = 'pct' }) {
  return (
    <td className="py-2 px-3 text-right font-mono font-tabular text-[13px]" title={cell.reason ?? undefined}>
      <span className={`whitespace-nowrap ${cell.value === null || cell.value === undefined ? 'text-text-tertiary' : 'text-text-primary'}`}>
        {cell.text}
      </span>
      {kind === 'pct' && cell.reason && (
        <span className="block text-xxs text-text-tertiary font-sans">{cell.reason}</span>
      )}
    </td>
  );
}

export function TrailingBlock({ view }) {
  const b = view.benchmark;
  const ref = b.symbol ?? 'indice';
  return (
    <RiskCard
      title="Rendements glissants et force relative"
      subtitle={`Rendement total (coupons réinvestis) et prix seul du titre, contre le prix de ${ref}, sur les mêmes bornes`}
      source="calcul FinTerminal (Yahoo Finance)"
      footer={
        <>
          <p>
            Force relative = (1 + rendement du titre) / (1 + rendement de l’indice) − 1, sur le PRIX des deux
            côtés : l’indice est un indice de prix. L’écart est la différence simple, en points.
          </p>
          <p>Calculés par le serveur à la dernière séance close ; aucun rendement n’est recalculé ici.</p>
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Horizon</th>
              <th className={`${TH} text-right`}>Rendement total</th>
              <th className={`${TH} text-right`}>dont annualisé</th>
              <th className={`${TH} text-right`}>Prix seul</th>
              <th className={`${TH} text-right`}>{ref} (prix)</th>
              <th className={`${TH} text-right`}>Force relative</th>
              <th className={`${TH} text-right`}>Écart</th>
            </tr>
          </thead>
          <tbody>
            {view.trailing.map((row) => (
              <tr key={row.key} className="border-b border-border last:border-b-0 align-top">
                <td className="py-2 px-3 whitespace-nowrap">
                  <span className="text-sm text-text-primary">{row.label}</span>
                  {row.startDate && (
                    <span className="block text-xxs text-text-tertiary">
                      {formatDateShort(row.startDate)} → {formatDateShort(row.endDate)}
                    </span>
                  )}
                </td>
                <Cell cell={row.total} />
                <Cell cell={row.totalAnnualized} kind="plain" />
                <Cell cell={row.price} />
                <Cell cell={row.benchmark} />
                <Cell cell={row.relative} />
                <Cell cell={row.excess} kind="plain" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RiskCard>
  );
}
