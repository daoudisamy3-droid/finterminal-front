import { AlertTriangle, ExternalLink } from 'lucide-react';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../ui';
import { usePortfolioPerformance } from '../../hooks/usePortfolioPerformance';
import { horizonWarningText } from '../../utils/portfolioPerformance';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { MetricValue } from '../risk/RiskCard';
import PerformanceBridgeBlock from './PerformanceBridgeBlock';
import ActiveContributionBlock from './ActiveContributionBlock';
import {
  MIRR_GAP_SENTENCE,
  UNKNOWN_METHOD,
  VALUE_CHANGE_SENTENCE,
  rateSourceLabel,
} from './performanceAssumptionsLabels';

function Shell({ children, right }) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Performance</h3>
          {/* TROIS mesures nommées dès le sous-titre, chacune par ce qu'elle
              pèse — et le MIRR par l'hypothèse qui le distingue du XIRR. Les
              lister sans dire ce qui les sépare les présenterait comme trois
              versions d'un même chiffre. */}
          <p className="text-xxs text-text-tertiary">
            Pondérée par le temps (TWR), pondérée par l’argent (XIRR), et pondérée par l’argent
            sous hypothèse de réinvestissement déclarée (MIRR) — en euros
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

/** Une ligne « intitulé → valeur » du détail de l'hypothèse. */
function DetailLine({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 border-b border-border last:border-b-0">
      <span className="text-xxs text-text-tertiary">{label}</span>
      <span className="text-xxs text-text-secondary text-right min-w-0">{children}</span>
    </div>
  );
}

/**
 * LE MIRR — troisième mesure de `money_weighted`, forme **v2**.
 *
 * ## POURQUOI IL N'EST PAS UNE CINQUIÈME TUILE
 *
 * Les quatre tuiles du haut sont des chiffres qui se lisent seuls. Le MIRR ne
 * se lit PAS seul : il vaut ce que vaut l'hypothèse de réinvestissement qu'on
 * lui a posée, et cette hypothèse est servie avec son auteur, sa série, sa
 * fenêtre et son âge. Une tuile de plus dans la rangée aurait mis le nombre à
 * égalité de présentation avec le TWR et le XIRR — donc l'aurait proposé comme
 * un quatrième score comparable, exactement la lecture que le back refuse dans
 * sa propre note. Il a donc son bloc, et l'hypothèse y tient dans le même
 * cadre que le nombre.
 *
 * ## CE QUI EST SERVI, ET CE QUE LE FRONT NE FAIT PAS
 *
 * `mirr_vs_xirr_pp` est SERVI (−19,22 pt mesuré le 2026-10-10) et rendu tel
 * quel ; la phrase qui dit ce qu'il mesure est celle de l'écran (F47 : la phrase
 * servie cite un nom de champ). Le front ne soustrait rien, ne classe rien, et `mirrBelowXirr` ne
 * choisit qu'entre deux formulations de SENS — « plus bas que » ou « plus haut
 * que » — jamais entre deux jugements.
 *
 * ## LES DEUX TAUX SONT POSÉS, DONC TOUJOURS AVEC LEUR SOURCE
 *
 * Financement et réinvestissement valent tous deux l'€STR servi dans
 * `risk_free` du même payload. `ratesAgree` est un TRI-ÉTAT : quand les deux
 * taux coïncident la phrase en nomme UN, le jour où ils divergeraient elle en
 * nommerait DEUX. Les confondre masquerait laquelle des deux hypothèses a
 * bougé. `overridden` dit si l'appelant a imposé un taux : une hypothèse
 * imposée n'est pas une hypothèse par défaut.
 *
 * Aucun seuil n'est écrit ici : l'horizon court se lit sur
 * `horizonBelowDays`, SERVI (365), contre `windowDays`, SERVI (220).
 */
function MirrBlock({ mirr }) {
  if (!mirr) return null;

  const a = mirr.assumption;
  const financeSource = rateSourceLabel(mirr.financeRateSource);
  const reinvestmentSource = rateSourceLabel(mirr.reinvestmentRateSource);

  return (
    <div className="border border-border rounded-card bg-bg p-3 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-start gap-4">
        <div className="min-w-0 lg:w-56 shrink-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">MIRR annualisé</div>
          <div className="text-xxs text-text-tertiary">
            pondéré par l’argent, sous hypothèse de réinvestissement déclarée
          </div>
          <div
            className={`font-mono font-tabular text-xl font-semibold ${
              mirr.unavailable || mirr.horizonWarning ? 'text-text-secondary' : 'text-text-primary'
            }`}
          >
            {mirr.text}
          </div>
          {/* Une absence porte SA raison. Jamais un « 0,00 % ». */}
          {mirr.unavailable && (
            <p className="text-xxs text-text-secondary leading-relaxed mt-1">
              {mirr.unavailableLabel ?? (
                <span className="font-mono">{mirr.unavailable}</span>
              )}
            </p>
          )}
          {!mirr.unavailable && (
            <div className="text-xxs text-text-tertiary leading-relaxed mt-1">
              {mirr.cashFlows !== null && <>{formatNumber(mirr.cashFlows, 0)} flux · </>}
              {mirr.windowDays !== null && <>{formatNumber(mirr.windowDays, 0)} jours</>}
              {mirr.dayCount && <> · {mirr.dayCount}</>}
              <br />
              du {formatDateShort(mirr.firstCashFlow)} au {formatDateShort(mirr.valuationDate)}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          {/* LES DEUX TAUX POSÉS. `ratesAgree` est un tri-état : une seule
              phrase quand ils coïncident, deux lignes le jour où ils
              divergeront. */}
          {mirr.ratesAgree === true ? (
            <DetailLine label="Taux de financement et de réinvestissement (identiques)">
              <span className="font-mono font-tabular text-text-primary">
                {mirr.financeRateText}
              </span>
              {financeSource && <> · {financeSource}</>}
              {mirr.financeRateOverridden === true && <> · imposé par l’appelant</>}
            </DetailLine>
          ) : (
            <>
              <DetailLine label="Taux de financement">
                <span className="font-mono font-tabular text-text-primary">
                  {mirr.financeRateText}
                </span>
                {financeSource && <> · {financeSource}</>}
                {mirr.financeRateOverridden === true && <> · imposé par l’appelant</>}
              </DetailLine>
              <DetailLine label="Taux de réinvestissement">
                <span className="font-mono font-tabular text-text-primary">
                  {mirr.reinvestmentRateText}
                </span>
                {reinvestmentSource && <> · {reinvestmentSource}</>}
                {mirr.reinvestmentRateOverridden === true && <> · imposé par l’appelant</>}
              </DetailLine>
            </>
          )}

          {a && (
            <>
              <DetailLine label="Hypothèse posée">
                {a.name ?? '—'}
                {a.author ? ` — ${a.author}` : ''}
                {a.source ? ` (${a.source}` : ''}
                {a.source && a.series ? `, ${a.series}` : ''}
                {a.source && a.dayCount ? `, ${a.dayCount}` : ''}
                {a.source ? ')' : ''}
              </DetailLine>
              <DetailLine label="Moyenne de la fenêtre">
                <span className="font-mono font-tabular text-text-primary">{a.meanText}</span>
                {' du '}
                {formatDateShort(a.firstDate)} au {formatDateShort(a.lastDate)}
                {/* L'ÂGE est servi et toujours affiché : un taux posé lu hier
                    n'est pas le même objet qu'un taux posé lu il y a un mois. */}
                {a.ageDays !== null && <> · {formatNumber(a.ageDays, 0)} j d’âge</>}
              </DetailLine>
              {a.referenceUrl && (
                <DetailLine label="Référence">
                  <a
                    href={a.referenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary transition-colors"
                  >
                    Consulter la série
                    <ExternalLink size={11} />
                  </a>
                </DetailLine>
              )}
            </>
          )}

          {/* L'ÉCART EST SERVI, jamais soustrait ici. */}
          {!mirr.unavailable && (
            <DetailLine label="Écart au XIRR, servi par le back">
              <span className="font-mono font-tabular text-text-primary">{mirr.vsXirrText}</span>
            </DetailLine>
          )}
        </div>
      </div>

      {/* L'HORIZON COURT, lu sur DEUX champs servis — aucun seuil en dur. */}
      {mirr.horizonWarning && mirr.windowDays !== null && mirr.horizonBelowDays !== null && (
        <div className="flex items-start gap-2 border border-border rounded-card bg-bg-hover px-3 py-2">
          <AlertTriangle
            size={14}
            strokeWidth={1.5}
            className="text-text-tertiary shrink-0 mt-0.5"
          />
          <p className="text-xxs text-text-secondary leading-relaxed">
            Fenêtre de {formatNumber(mirr.windowDays, 0)} jours, sous le seuil de{' '}
            {formatNumber(mirr.horizonBelowDays, 0)} jours servi avec l’avertissement : annualiser
            une fenêtre plus courte qu’un an prolonge sur douze mois ce qui n’a été observé que sur
            une partie de l’année.
          </p>
        </div>
      )}

      <div className="text-xxs text-text-tertiary leading-relaxed space-y-1">
        {/* `mirrBelowXirr` ne choisit qu'un SENS, lu sur deux champs servis.
            Le tri-état `null` (un des deux taux absent) ne rend rien. */}
        {mirr.mirrBelowXirr === true && (
          <p>
            Le taux de réinvestissement déclaré est inférieur au taux interne que le XIRR résout, et
            le MIRR ressort donc plus bas que lui : c’est la conséquence arithmétique de l’hypothèse
            posée, lisible comme telle, et ce n’est pas une quatrième mesure.
          </p>
        )}
        {mirr.mirrBelowXirr === false && (
          <p>
            Le taux de réinvestissement déclaré est supérieur au taux interne que le XIRR résout, et
            le MIRR ressort donc plus haut que lui : c’est la conséquence arithmétique de
            l’hypothèse posée, lisible comme telle, et ce n’est pas une quatrième mesure.
          </p>
        )}
        {!mirr.unavailable && <p>{MIRR_GAP_SENTENCE}</p>}
        {/* U+2212 n'a pas de glyphe en `font-mono` : la formule servie par le
            back n'utilise que des traits d'union ASCII. */}
        {mirr.formula && <p className="font-mono">{mirr.formula}</p>}
      </div>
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
            {/* F168-1 (Z3-3) : un XIRR refusé porte SA raison, traduite par
                l'adaptateur, au lieu de « valorisé au … · — jours ». Même
                règle que le MIRR plus haut. */}
            {mw?.unavailable && (
              <span className="text-xxs text-text-secondary leading-relaxed">
                {mw.unavailableLabel ?? <span className="font-mono">{mw.unavailable}</span>}
              </span>
            )}
            {mw && !mw.unavailable && (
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

        {/* À QUELLE SÉANCE LA COMPARAISON S'ARRÊTE (F62), rien quand tout est écrit. */}
        {view.sessionLines.map((line) => (
          <p key={line} className="text-xs text-text-secondary">
            {line}
          </p>
        ))}

        <div className="text-xxs text-text-tertiary leading-relaxed space-y-1">
          {/* CE QUE CHACUNE SUPPOSE, nommé mesure par mesure. Les trois ne se
              réconcilient pas : le TWR pèse le TEMPS, le XIRR l'ARGENT, le
              MIRR l'argent SOUS UNE HYPOTHÈSE. Il n'existe aucun ordre entre
              elles, et cette phrase ne les range pas — elle dit ce que chacune
              tient pour acquis. */}
          <p className="text-xs text-text-secondary">
            Le TWR neutralise les achats et les ventes : il mesure ce qu’ont fait les titres, séance après
            séance. Le XIRR pèse chaque euro par la durée où il est resté placé : il dépend aussi du moment
            où l’argent est entré, et ne suppose rien de ce que deviennent les flux. Le MIRR pèse l’argent
            lui aussi, mais il déclare ce qu’ils deviennent : un taux de financement et un taux de
            réinvestissement POSÉS, nommés sous le chiffre. Les trois ne répondent pas à la même question
            et ne se ramènent pas l’une à l’autre.
          </p>
          {/* Phrase du back, rendue telle quelle : elle ne cite aucun champ. */}
          {mw?.note && <p>{mw.note}</p>}
          {vc && <p>{VALUE_CHANGE_SENTENCE}</p>}
        </div>

        {/* D'OÙ VIENT LE TWR (F44) : même payload, aucune requête de plus. */}
        <PerformanceBridgeBlock bridge={view.bridge} />

        {/* CE QUE CHAQUE LIGNE APPORTE À L'ÉCART AVEC L'INDICE (F46), même payload. */}
        <ActiveContributionBlock
          contribution={view.activeContribution}
          benchmarkSymbol={view.benchmark.symbol}
        />

        {/* LE MIRR, APRÈS la phrase qui dit ce que chaque mesure suppose, et
            non dans la rangée de tuiles : son hypothèse voyage avec lui. */}
        <MirrBlock mirr={mw?.mirr} />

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

        {view.assumptions ? (
          <ExpandableNote
            label={`Hypothèses de calcul (${formatNumber(view.assumptions.length, 0)})`}
            items={view.assumptions}
            intro={view.formula ? <span className="font-mono">{view.formula}</span> : null}
          />
        ) : (
          <p className="text-xxs text-text-tertiary">{UNKNOWN_METHOD}</p>
        )}
      </div>
    </Shell>
  );
}
