import { ExternalLink } from 'lucide-react';
import { RiskCard } from '../risk/RiskCard';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { formatValuation } from '../../utils/valuation';

const SOURCE = 'SEC EDGAR (XBRL), FRED, yfinance — calcul FinTerminal';

/**
 * Valeur d'un terme : le chiffre si le statut le permet, sinon « — » avec le
 * statut et la raison. Aucune couleur sémantique : un modèle sous hypothèses
 * n'est ni favorable ni défavorable, et la couleur lui prêterait un jugement.
 */
export function TermValue({ view, size = 'md' }) {
  if (!view) return <span className="text-text-tertiary">—</span>;
  const sizeClass =
    size === 'lg' ? 'text-2xl font-semibold' : size === 'sm' ? 'text-xs' : 'text-[13px]';
  return (
    <div>
      <div
        className={`font-mono font-tabular ${sizeClass} ${
          view.shown ? 'text-text-primary' : 'text-text-tertiary'
        }`}
      >
        {view.text}
        {view.shown && view.isAssumption && (
          <span className="ml-2 font-sans text-xxs uppercase tracking-wider text-text-tertiary border border-border rounded-badge px-1.5 py-0.5 align-middle">
            hypothèse
          </span>
        )}
      </div>
      {!view.shown && <StatusNote view={view} />}
    </div>
  );
}

export function StatusNote({ view }) {
  if (!view) return null;
  return (
    <div className="text-xxs text-text-tertiary leading-relaxed space-y-0.5">
      {view.statusText && <div className="uppercase tracking-wider">{view.statusText}</div>}
      {view.reason && <div className="text-text-secondary">{view.reason}</div>}
      {view.missing && <div>Postes absents du dépôt : {view.missing}</div>}
      {view.missingTerms && <div>Il manque au calcul : {view.missingTerms}</div>}
    </div>
  );
}

function Line({ label, hint, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-border last:border-b-0">
      <span className="text-xs text-text-secondary shrink-0" title={hint}>
        {label}
      </span>
      <span className="text-xs text-text-primary font-mono font-tabular text-right min-w-0">
        {children}
      </span>
    </div>
  );
}

function Origin({ children }) {
  if (!children) return null;
  return <div className="text-xxs text-text-tertiary font-sans leading-relaxed">{children}</div>;
}

// --- L'en-tête du bloc, et le cas « sans objet » ----------------------------

/**
 * Banques, assureurs et sociétés d'investissement : le critère est dans la
 * DONNÉE (aucun poste courant publié), pas dans un code sectoriel — il attrape
 * JPM, mais aussi Deere, qui consolide une captive de financement et présente
 * un bilan non classé.
 */
export function NotApplicableBlock({ view }) {
  return (
    <RiskCard title="Valeur intrinsèque" subtitle="Sans objet pour cet émetteur" source={SOURCE}>
      <div className="space-y-2">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          {view.statusText ?? 'sans objet'}
        </div>
        {/* La phrase du serveur d'abord, telle quelle. La traduction de la
            raison machine dit la MÊME chose : l'afficher en plus mettrait deux
            formulations d'un seul fait l'une sous l'autre. Elle ne sert donc
            que quand le serveur n'a pas écrit sa phrase. */}
        {view.applicabilityNote ? (
          <p className="text-sm text-text-secondary leading-relaxed">{view.applicabilityNote}</p>
        ) : (
          view.reason && <p className="text-sm text-text-secondary leading-relaxed">{view.reason}</p>
        )}
        <p className="text-xxs text-text-tertiary leading-relaxed">
          Ni coût du capital, ni flux libre, ni DCF — aucun des trois n’est servi, et aucun chiffre
          n’est fabriqué à la place. Les bandes historiques de multiples et le rendement pour
          l’actionnaire, qui ne lisent aucun de ces postes, restent servis plus bas.
        </p>
      </div>
    </RiskCard>
  );
}

// --- 1. Le DCF inversé, EN TÊTE --------------------------------------------

/**
 * Il passe devant le DCF direct, dans la page comme dans la lecture : il
 * n'affirme aucune valeur, il dit quelle croissance le cours suppose.
 */
export function ReverseDcfBlock({ view }) {
  const r = view.reverse;
  const p = view.params;
  if (!r) return null;
  const h = r.history;
  return (
    <RiskCard
      title="DCF inversé — quelle croissance le cours suppose"
      subtitle={r.question ?? undefined}
      source={SOURCE}
      footer={
        <>
          {r.impliedGrowth.method && <p>Résolution : {r.impliedGrowth.method}.</p>}
          {p.growthPattern === 'constant_over_explicit_period' && (
            <p>
              Croissance CONSTANTE sur la période explicite de {p.horizonYears} ans, puis perpétuité.
              C’est ce qui rend le résultat nommable : « le marché suppose X % par an pendant N ans ».
            </p>
          )}
          {h?.note && <p>{h.note}</p>}
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-1 min-w-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Croissance annuelle implicite du flux libre
          </div>
          <TermValue view={r.impliedGrowth} size="lg" />
          <Origin>
            sur {p.horizonYears} ans, au coût du capital servi et à une croissance perpétuelle de{' '}
            {p.terminalGrowth?.text ?? '—'}
          </Origin>
        </div>
        <div className="lg:col-span-2 min-w-0">
          <Line label="Valeur d’entreprise de marché" hint={r.marketEnterpriseValue.formula ?? undefined}>
            <TermValue view={r.marketEnterpriseValue} size="sm" />
          </Line>
          <Line label="Capitalisation">{r.marketEnterpriseValue.marketValueOfEquity}</Line>
          <Line label="Dette comptable">{r.marketEnterpriseValue.bookValueOfDebt}</Line>
          <Line label="Trésorerie">{r.marketEnterpriseValue.cash}</Line>
          <Line label={`Flux libre d’entreprise ${view.fiscalYear ?? ''}`}>
            {r.baseFreeCashFlowText}
          </Line>
        </div>
      </div>

      {h && (
        <div className="mt-4 space-y-2">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Contre l’histoire réelle de la société — {h.yearsAvailable} exercices publiés, référence{' '}
            {h.referenceYear}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[520px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pr-3">
                    Horizon
                  </th>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                    Croissance du CA
                  </th>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                    Écart à l’implicite
                  </th>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                    Croissance du flux libre
                  </th>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pl-3">
                    Écart à l’implicite
                  </th>
                </tr>
              </thead>
              <tbody>
                {h.rows.map((row) => (
                  <tr key={row.key} className="border-b border-border last:border-b-0">
                    <td className="py-1.5 pr-3 text-xs text-text-secondary whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-1.5 px-3 text-right text-xs font-mono font-tabular text-text-primary">
                      {row.revenueText}
                    </td>
                    <td className="py-1.5 px-3 text-right text-xs font-mono font-tabular text-text-secondary">
                      {row.revenueGapText}
                    </td>
                    <td className="py-1.5 px-3 text-right text-xs font-mono font-tabular text-text-primary">
                      {row.freeCashFlowText}
                    </td>
                    <td className="py-1.5 pl-3 text-right text-xs font-mono font-tabular text-text-secondary">
                      {row.freeCashFlowGapText}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Phrase du back rendue telle quelle. */}
          {h.reading && <p className="text-xxs text-text-secondary leading-relaxed">{h.reading}</p>}
        </div>
      )}

      <div className="mt-4">
        <SensitivityGrid grid={r.grid} currency={view.currency} metric="implied" />
      </div>
    </RiskCard>
  );
}

// --- 2. Le coût du capital, terme par terme et origine par origine ---------

export function WaccBlock({ view }) {
  const c = view.costOfCapital;
  if (!c) return null;
  const rf = c.riskFree;
  const erp = c.equityRiskPremium;
  const b = c.beta;
  const kd = c.costOfDebt;
  const tax = c.taxRate;
  const cap = c.capital;
  const w = c.wacc;

  return (
    <RiskCard
      title="Coût moyen pondéré du capital"
      subtitle={w?.formula ?? undefined}
      source={SOURCE}
      footer={
        <>
          {cap?.weightsRule && <p>{cap.weightsRule}.</p>}
          {kd?.note && <p>{kd.note}</p>}
          <p>
            Le bêta n’est pas recalculé ici : il vient de la régression de l’onglet Risque, module
            unique du dépôt. Deux régressions du même titre finiraient par diverger.
          </p>
        </>
      }
    >
      <div className="flex items-baseline gap-4 flex-wrap mb-4">
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">WACC</div>
          <TermValue view={w} size="lg" />
        </div>
        {w?.sensitivity && (
          <div className="text-xs text-text-secondary">
            à ±1 point de prime de risque :{' '}
            <span className="font-mono font-tabular text-text-primary">
              {w.sensitivity.minus1ppText}
            </span>{' '}
            …{' '}
            <span className="font-mono font-tabular text-text-primary">
              {w.sensitivity.plus1ppText}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-1">
        {/* --- Taux sans risque --- */}
        <div className="py-2 border-b border-border">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Taux sans risque</span>
            <TermValue view={rf} size="sm" />
          </div>
          <Origin>
            {rf?.label ?? '—'}
            {rf?.seriesId ? ` · série ${rf.seriesId}` : ''}
            {rf?.source ? ` · ${rf.source}` : ''}
            {rf?.observationDate ? ` · observation du ${formatDateShort(rf.observationDate)}` : ''}
            {rf?.frequency ? ` · ${rf.frequency === 'daily' ? 'quotidienne' : rf.frequency}` : ''}
          </Origin>
          {rf?.rule && <Origin>{rf.rule}</Origin>}
        </div>

        {/* --- Prime de risque : JAMAIS NUE --- */}
        <div className="py-2 border-b border-border">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Prime de risque actions</span>
            <TermValue view={erp} size="sm" />
          </div>
          {/* La provenance affichée est TOUJOURS celle de la valeur servie par
              défaut. Quand l'appelant impose une prime, il faut le dire avant,
              sinon l'auteur et la date se lisent comme ceux du chiffre imposé. */}
          {erp?.overridden && (
            <Origin>
              {erp.note ? `${erp.note} ` : ''}
              Valeur servie par défaut : {erp.defaultText}.
            </Origin>
          )}
          <Origin>
            {erp?.overridden ? 'Provenance de cette valeur par défaut : ' : ''}
            {erp?.author ?? '—'}
            {erp?.asOf ? ` · au ${formatDateShort(erp.asOf)}` : ''}
            {erp?.ageDays !== null && erp?.ageDays !== undefined
              ? ` · ${formatNumber(erp.ageDays, 0)} jour(s) d’âge`
              : ''}
            {erp?.staleAfterDays ? ` · à rafraîchir au-delà de ${erp.staleAfterDays} jours` : ''}
          </Origin>
          {erp?.stale && (
            <div className="text-xxs text-semantic-warning">
              Hypothèse dépassée : elle a passé son seuil de fraîcheur et n’a pas été remise à jour.
            </div>
          )}
          {erp?.method && <Origin>{erp.method}</Origin>}
          {erp?.referencePage && (
            <a
              href={erp.referencePage}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xxs text-text-tertiary hover:text-text-secondary"
            >
              page de l’auteur <ExternalLink size={10} />
            </a>
          )}
        </div>

        {/* --- Bêta --- */}
        <div className="py-2 border-b border-border">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Bêta retenu</span>
            <TermValue view={b} size="sm" />
          </div>
          <Origin>
            {b?.retained === 'blume' ? 'ajusté de Blume' : b?.retained ?? '—'} · brut {b?.rawText ?? '—'} ·
            hebdomadaire {b?.weeklyText ?? '—'}
          </Origin>
          <Origin>
            R² {b?.rSquaredText ?? '—'} · erreur-type {b?.standardErrorText ?? '—'} ·{' '}
            {b?.observations ? `${formatNumber(b.observations, 0)} observations` : '—'}
            {b?.observationsRequired ? ` (seuil ${formatNumber(b.observationsRequired, 0)})` : ''}
          </Origin>
          {b?.benchmark && (
            <Origin>
              Indice {b.benchmark.name ?? b.benchmark.symbol}
              {b.benchmark.symbol ? ` (${b.benchmark.symbol})` : ''}
              {b.benchmark.currencyMismatch ? ' · devises différentes du titre et de l’indice' : ''}
              {b.benchmark.closeTimeMismatch ? ' · heures de clôture différentes' : ''}
            </Origin>
          )}
          {b?.method && <Origin>{b.method}</Origin>}
        </div>

        {/* --- Coût des fonds propres --- */}
        <div className="py-2 border-b border-border">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Coût des fonds propres</span>
            <TermValue view={c.costOfEquity} size="sm" />
          </div>
          <Origin>{c.costOfEquity?.formula}</Origin>
        </div>

        {/* --- Coût de la dette --- */}
        <div className="py-2 border-b border-border">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Coût de la dette</span>
            <TermValue view={kd} size="sm" />
          </div>
          {kd?.effective && (
            <>
              <Origin>{kd.effective.formula}</Origin>
              {kd.effective.rejectedRateText && (
                <Origin>
                  {`Quotient écarté : ${kd.effective.rejectedRateText} (plafond ${kd.effective.ceilingText})`}
                </Origin>
              )}
              <Origin>
                Charge d’intérêts {kd.effective.interestExpenseText} · dette moyenne{' '}
                {kd.effective.averageDebtText}
                {kd.effective.fiscalYearUsed ? ` · exercice ${kd.effective.fiscalYearUsed}` : ''}
                {kd.effective.yearsBeforeReference
                  ? ` (${kd.effective.yearsBeforeReference} exercice(s) avant la référence, plafond ${kd.effective.lookbackLimitYears})`
                  : ''}
              </Origin>
              {kd.effective.debtBasis && <Origin>{kd.effective.debtBasis}</Origin>}
              {kd.effective.currentDebtBasis && (
                <Origin>Dette courante retenue : {kd.effective.currentDebtBasis}</Origin>
              )}
              {kd.effective.note && <Origin>{kd.effective.note}</Origin>}
              {kd.effective.position && (
                <Origin>Position du taux mesuré : {kd.effective.position}.</Origin>
              )}
            </>
          )}
          {kd?.marketReference && (
            <Origin>
              Repères de marché — {kd.marketReference.aaa?.label ?? 'Aaa'}{' '}
              {kd.marketReference.aaa?.text ?? '—'} · {kd.marketReference.baa?.label ?? 'Baa'}{' '}
              {kd.marketReference.baa?.text ?? '—'}. Ils ne remplacent jamais le taux mesuré.
            </Origin>
          )}
        </div>

        {/* --- Taux d'impôt --- */}
        <div className="py-2 border-b border-border">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Taux d’impôt appliqué</span>
            <TermValue view={tax} size="sm" />
          </div>
          <Origin>
            Taux effectif {tax?.effectiveText ?? '—'} · appliqué {tax?.appliedText ?? '—'}
            {tax?.boundsText ? ` · bornes ${tax.boundsText}` : ''}
          </Origin>
          {tax?.bounded === true && (
            <div className="text-xxs text-semantic-warning">
              Taux écrêté à ses bornes — l’écrêtage est visible, jamais muet.
            </div>
          )}
          {tax?.bounded === false && <Origin>non écrêté</Origin>}
        </div>

        {/* --- Poids --- */}
        <div className="py-2 border-b border-border lg:col-span-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-text-secondary">Poids</span>
            <span className="text-xs font-mono font-tabular text-text-primary">
              fonds propres {w?.weightEquityText ?? '—'} · dette {w?.weightDebtText ?? '—'}
            </span>
          </div>
          {cap && (
            <>
              <Origin>
                Fonds propres à la valeur de marché {cap.marketValueOfEquity?.text ?? '—'}
                {cap.marketValueOfEquity?.detail?.price
                  ? ` = ${cap.marketValueOfEquity.detail.sharesText} actions × ${cap.marketValueOfEquity.detail.priceText}`
                  : ''}
                {cap.marketValueOfEquity?.detail?.priceDate
                  ? ` (cours du ${formatDateShort(cap.marketValueOfEquity.detail.priceDate)}, ${
                      cap.marketValueOfEquity.detail.priceSource ?? 'source non précisée'
                    })`
                  : ''}
              </Origin>
              {cap.marketValueOfEquity?.detail?.sharesBasis && (
                <Origin>
                  Base d’actions : {cap.marketValueOfEquity.detail.sharesBasis}
                  {cap.marketValueOfEquity.detail.sharesFiled
                    ? `, déposées le ${formatDateShort(cap.marketValueOfEquity.detail.sharesFiled)}`
                    : ''}
                  {cap.marketValueOfEquity.detail.splitFactor !== null &&
                  cap.marketValueOfEquity.detail.splitFactor !== 1
                    ? ` · facteur de split depuis le dépôt ×${formatNumber(
                        cap.marketValueOfEquity.detail.splitFactor,
                        2
                      )}`
                    : ''}
                </Origin>
              )}
              {!cap.marketValueOfEquity?.shown && <StatusNote view={cap.marketValueOfEquity} />}
              <Origin>
                Dette à la valeur comptable {cap.bookValueOfDebt?.text ?? '—'} — long terme{' '}
                {cap.bookValueOfDebt?.longTermDebtText ?? '—'}, courante{' '}
                {cap.bookValueOfDebt?.currentDebtText ?? '—'}
                {cap.bookValueOfDebt?.currentDebtBasis
                  ? ` (${cap.bookValueOfDebt.currentDebtBasis})`
                  : ''}
                . Trésorerie {cap.cash?.text ?? '—'}, dette nette {cap.netDebt?.text ?? '—'}.
              </Origin>
              {cap.bookValueOfDebt?.currentDebtReason && (
                <Origin>{cap.bookValueOfDebt.currentDebtReason}</Origin>
              )}
            </>
          )}
        </div>
      </div>
    </RiskCard>
  );
}

// --- 2 bis. L'écart ROIC − WACC, et ses deux bases ------------------------
//
// AUCUN VERDICT. Un écart au-dessus de zéro est une COORDONNÉE, et rien de
// plus : ni une qualité, ni un avantage, ni une conclusion. UNE SEULE teinte
// non sémantique de part et d'autre de zéro, la POSITION portant le signe —
// exactement ce que front #66 a servi pour les écarts sectoriels. Pas de
// `semantic-positive`, pas de `semantic-negative`, pas de flèche, pas de hex.
// `scripts/check-roic-wacc-spread.mjs` le vérifie mécaniquement.
//
// ET AUCUN TIRET NU. Quand l'écart manque, la RAISON SERVIE s'affiche — c'est
// le défaut qui est juste à côté dans `ValuationTab.jsx`, où trois lignes
// rendent `'—'` sans rien dire, et ce bloc ne le reproduit pas.

/** Une jambe de l'écart : son nom, sa valeur, sa base. */
function Leg({ label, valueText, children }) {
  return (
    <div className="py-2 border-b border-border last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-text-secondary">{label}</span>
        <span className="text-xs font-mono font-tabular text-text-primary">
          {valueText ?? '—'}
        </span>
      </div>
      {children}
    </div>
  );
}

export function ValueCreationSpreadBlock({ view }) {
  const s = view?.costOfCapital?.valueCreationSpread;
  if (!s) return null;
  const b = s.bases;
  const sens = s.sensitivity;

  return (
    <RiskCard
      title="Écart ROIC − WACC"
      subtitle={s.formula ?? undefined}
      source={SOURCE}
      footer={
        <>
          {/* Phrases du back rendues telles quelles : la note porte la
              couverture mesurée et l'unité porte sa propre définition. Les
              réécrire ici créerait deux descriptions d'un seul compromis. */}
          {s.unitBasis && <p>{s.unitBasis}</p>}
          {s.note && <p>{s.note}</p>}
        </>
      }
    >
      <div className="flex items-baseline gap-4 flex-wrap mb-4">
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Écart{s.unit === 'percentage_points' ? ' (points de pourcentage)' : ''}
          </div>
          <div
            className={`font-mono font-tabular text-2xl font-semibold ${
              s.shown ? 'text-text-primary' : 'text-text-tertiary'
            }`}
          >
            {s.valueText}
          </div>
          {/* La POSITION, et rien de plus. Même teinte des deux côtés. */}
          {s.positionText && (
            <div className="text-xxs text-text-tertiary uppercase tracking-wider">
              {s.positionText}
            </div>
          )}
        </div>

        {/* LE REFUS EST NOMMÉ, jamais un tiret seul. */}
        {!s.shown && (
          <div className="text-xs text-text-secondary leading-relaxed max-w-xl space-y-0.5">
            {s.statusText && (
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                {s.statusText}
              </div>
            )}
            {s.reason && <div>{s.reason}</div>}
            {s.missingLegsText && <div>Jambe(s) absente(s) : {s.missingLegsText}.</div>}
          </div>
        )}

        {s.shown && sens && (
          <div className="text-xs text-text-secondary">
            à ±1 point de prime de risque :{' '}
            <span className="font-mono font-tabular text-text-primary">
              {sens.plus1pp?.valueText ?? '—'}
            </span>{' '}
            …{' '}
            <span className="font-mono font-tabular text-text-primary">
              {sens.minus1pp?.valueText ?? '—'}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-1">
        <Leg label="ROIC" valueText={s.roic?.text}>
          <Origin>
            {b?.roicNumerator ?? '—'} · capital investi {b?.roicCapital ?? '—'}
            {b?.roicTime ? ` · ${b.roicTime}` : ''}
          </Origin>
          {b?.roicCapitalFormula && <Origin>{b.roicCapitalFormula}</Origin>}
          {s.roic?.value === null && s.roic?.reason && (
            <Origin>{s.roic.reason}</Origin>
          )}
        </Leg>

        <Leg label="Coût moyen pondéré du capital" valueText={s.waccText}>
          <Origin>
            fonds propres {b?.waccEquity ?? '—'} · dette {b?.waccDebt ?? '—'}
            {b?.waccTime ? ` · ${b.waccTime}` : ''}
          </Origin>
        </Leg>

        {/* LES DEUX EXERCICES, parce que les deux endpoints ont des caches
            indépendants et que la divergence doit être CONSTATABLE. */}
        <Leg
          label="Exercice de référence"
          valueText={
            s.fiscalYearsDiverge
              ? `${s.roicFiscalYear} / ${s.fiscalYear}`
              : (s.fiscalYear ?? '—')
          }
        >
          <Origin>
            {s.fiscalYearsDiverge
              ? 'Les deux jambes ne portent pas sur le même exercice.'
              : 'Même exercice des deux côtés.'}
            {s.currency ? ` · comptes en ${s.currency}` : ''}
          </Origin>
        </Leg>

        <Leg label="Taux d’impôt" valueText={s.roic?.taxAppliedText}>
          <Origin>{b?.sharedTaxRate ?? '—'}</Origin>
        </Leg>
      </div>

      {/* L'ASYMÉTRIE, ÉTIQUETÉE ET NON CORRIGÉE — phrases du back. */}
      {b && (b.asymmetry || b.convention) && (
        <div className="mt-4 border border-border rounded-card bg-bg-hover px-3 py-2 space-y-1">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Les deux bases{b.asymmetryHandling ? ` — ${b.asymmetryHandling}` : ''}
          </div>
          {b.asymmetry && (
            <p className="text-xs text-text-secondary leading-relaxed">{b.asymmetry}</p>
          )}
          {b.convention && (
            <p className="text-xxs text-text-tertiary leading-relaxed">{b.convention}</p>
          )}
        </div>
      )}

      {/* LA SENSIBILITÉ, jamais dans un repli — et le fait qu'une seule jambe
          bouge est servi par le back, pas déduit ici. */}
      {s.shown && sens && (
        <div className="mt-4">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Sensibilité à ±{formatNumber(sens.stepPp, 0)} point de prime de risque
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-text-tertiary">
                  <th className="text-left font-normal py-1 pr-3">prime</th>
                  <th className="text-right font-normal py-1 px-3">WACC</th>
                  <th className="text-right font-normal py-1 px-3">ROIC</th>
                  <th className="text-right font-normal py-1 pl-3">écart</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['−1 pt', sens.minus1pp],
                  ['servie', { waccText: s.waccText, valueText: s.valueText }],
                  ['+1 pt', sens.plus1pp],
                ].map(([label, cell]) => (
                  <tr key={label} className="border-b border-border last:border-b-0">
                    <td className="py-1.5 pr-3 text-text-secondary whitespace-nowrap">{label}</td>
                    <td className="py-1.5 px-3 text-right font-mono font-tabular text-text-primary">
                      {cell?.waccText ?? '—'}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-tabular text-text-secondary">
                      {s.roic?.text ?? '—'}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary">
                      {cell?.valueText ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sens.note && (
            <p className="text-xxs text-text-tertiary leading-relaxed mt-1">{sens.note}</p>
          )}
        </div>
      )}
    </RiskCard>
  );
}

// --- 3. Le DCF direct, avec ses trois scénarios ----------------------------

export function DcfDirectBlock({ view }) {
  const d = view.direct;
  if (!d) return null;
  const rules = d.assumptionRules ?? {};
  const cc = d.capexCoherence;
  return (
    <RiskCard
      title="DCF direct — trois jeux d’hypothèses et ce qu’ils donnent"
      subtitle="FCFF actualisé au WACC ci-dessus, sur la même période explicite"
      source={SOURCE}
      footer={
        <>
          {rules.revenue_growth && <p>Croissance : {rules.revenue_growth}.</p>}
          {rules.operating_margin && <p>Marge : {rules.operating_margin}.</p>}
          {rules.capex_pct_of_revenue && <p>Investissement : {rules.capex_pct_of_revenue}.</p>}
          {rules.da_pct_of_revenue && <p>Amortissements : {rules.da_pct_of_revenue}.</p>}
          {rules.working_capital_change && <p>{rules.working_capital_change}</p>}
        </>
      }
    >
      {/* RÈGLE NON NÉGOCIABLE : une valeur par action ne paraît jamais sans sa
          grille. Si la grille était trouée, on le dit au lieu de servir un
          chiffre nu. */}
      {d.valueWithoutGrid && (
        <p className="text-xs text-semantic-warning border border-border rounded-card bg-bg-hover px-3 py-2 mb-3 leading-relaxed">
          La grille de sensibilité est incomplète pour cet émetteur : les valeurs ci-dessous ne sont
          pas encadrées, et se lisent donc sans intervalle connu.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {d.scenarios.map((s) => (
          <div
            key={s.key}
            className={`border rounded-card px-3 py-2.5 min-w-0 ${
              s.key === 'central' ? 'border-semantic-premium/60 bg-bg' : 'border-border bg-bg'
            }`}
          >
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">{s.label}</div>
            <TermValue view={s} size="lg" />
            <div className="text-xxs text-text-tertiary mt-1 leading-relaxed">
              {s.shown && (
                <>
                  Cours {s.priceText} · écart arithmétique {s.gapToPriceText}
                  <br />
                </>
              )}
              Valeur d’entreprise {s.enterpriseValueText} · fonds propres {s.equityValueText}
            </div>
            <ul className="mt-2 space-y-0.5">
              {s.assumptions.map((a) => (
                <li key={a.key} className="flex items-baseline justify-between gap-2 text-xxs">
                  <span className="text-text-tertiary min-w-0 truncate" title={a.label}>
                    {a.label}
                  </span>
                  <span className="font-mono font-tabular text-text-secondary shrink-0">
                    {a.text}
                    {a.overridden && <span className="ml-1 font-sans text-text-tertiary">(imposée)</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="text-xxs text-text-tertiary mt-2 leading-relaxed">
        L’écart arithmétique est la différence entre la valeur du modèle et le cours, rien d’autre.
      </p>

      {cc && (
        <p
          className={`text-xxs mt-3 leading-relaxed ${
            cc.flagged ? 'text-semantic-warning' : 'text-text-tertiary'
          }`}
        >
          Cohérence de l’investissement : {cc.capexText} contre {cc.depreciationText} de dotation aux
          amortissements, soit {cc.ratioText}
          {cc.position ? ` — ${cc.position}` : ''}.
        </p>
      )}

      <div className="mt-4">
        <SensitivityGrid grid={d.grid} currency={view.currency} metric="value" />
      </div>
    </RiskCard>
  );
}

// --- La grille 3×3, jamais dans un repli ------------------------------------

/**
 * `metric` choisit ce que la cellule met en avant : la croissance implicite
 * sous le DCF inversé, la valeur par action sous le DCF direct. Les deux
 * grilles sont la MÊME, servie deux fois par le back ; chacune est affichée
 * sous le bloc qu'elle encadre, jamais renvoyée à un repli.
 */
export function SensitivityGrid({ grid, currency, metric = 'value' }) {
  if (!grid?.present) return null;
  const headline = (cell) =>
    metric === 'implied'
      ? formatValuation(cell.impliedGrowth, 'growth')
      : formatValuation(cell.valuePerShare, 'price', currency);
  const secondary = (cell) =>
    metric === 'implied'
      ? `valeur ${formatValuation(cell.valuePerShare, 'price', currency)}`
      : `croissance implicite ${formatValuation(cell.impliedGrowth, 'growth')}`;

  const step = grid.stepPp ?? 1;
  const delta = (v) => (v === 0 ? 'servie' : `${v > 0 ? '+' : ''}${formatNumber(v, 0)} pt`);

  const range = metric === 'implied' ? grid.impliedRange : grid.range;
  const rangeUnit = metric === 'implied' ? 'growth' : 'price';

  return (
    <div className="space-y-2">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        Sensibilité — ±{formatNumber(step, 0)} point de prime de risque × ±{formatNumber(step, 0)} point
        de croissance perpétuelle
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[440px]">
          <thead>
            <tr>
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pr-3">
                Prime \ croissance
              </th>
              {grid.columns.map((tg) => (
                <th
                  key={tg}
                  className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3"
                >
                  {delta(tg)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((row) => (
              <tr key={row.erpDeltaPp} className="border-t border-border">
                <td className="py-2 pr-3 text-xs text-text-secondary whitespace-nowrap">
                  {delta(row.erpDeltaPp)}
                  <span className="block text-xxs text-text-tertiary font-mono font-tabular">
                    {formatValuation(row.equityRiskPremium, 'rate')} · WACC{' '}
                    {formatValuation(row.wacc, 'rate')}
                  </span>
                </td>
                {row.cells.map((cell) => (
                  <td
                    key={`${cell.erpDeltaPp}/${cell.tgDeltaPp}`}
                    className={`py-2 px-3 text-right align-top ${
                      cell.isCentral ? 'bg-bg-hover' : ''
                    }`}
                  >
                    <span
                      className={`block font-mono font-tabular text-[13px] ${
                        cell.valuePerShare === null && cell.impliedGrowth === null
                          ? 'text-text-tertiary'
                          : 'text-text-primary'
                      } ${cell.isCentral ? 'font-semibold' : ''}`}
                    >
                      {headline(cell)}
                    </span>
                    <span className="block text-xxs text-text-tertiary font-mono font-tabular">
                      {secondary(cell)}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {range ? (
        <p className="text-xs text-text-secondary leading-relaxed">
          Sur les {grid.cells.length} cellules, la lecture va de{' '}
          <span className="font-mono font-tabular text-text-primary">
            {formatValuation(range.min, rangeUnit, currency)}
          </span>{' '}
          à{' '}
          <span className="font-mono font-tabular text-text-primary">
            {formatValuation(range.max, rangeUnit, currency)}
          </span>
          .
        </p>
      ) : (
        <p className="text-xs text-text-tertiary">
          Aucune cellule ne porte de valeur : les entrées du modèle manquent, et l’intervalle est donc
          inconnu.
        </p>
      )}

      {/* Phrase du back rendue telle quelle. */}
      {grid.note && <p className="text-xxs text-text-tertiary leading-relaxed">{grid.note}</p>}
    </div>
  );
}

// --- Le flux libre de départ, et le trou qu'il porte -----------------------

export function FreeCashFlowBlock({ view }) {
  const f = view.freeCashFlow;
  if (!f) return null;
  const comp = f.components;
  return (
    <RiskCard
      title={`Flux libre d’entreprise — exercice ${f.fiscalYear ?? '—'}`}
      subtitle={f.formula ?? undefined}
      source={SOURCE}
      footer={f.note ? <p>{f.note}</p> : null}
    >
      <TermValue view={f} size="lg" />
      {comp && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
          <Line label="Résultat opérationnel">{comp.operatingIncome}</Line>
          <Line label="Taux d’impôt appliqué">{comp.taxRateApplied}</Line>
          <Line label="NOPAT">{comp.nopat}</Line>
          <Line label="Dotation aux amortissements">{comp.depreciation}</Line>
          <Line label="Investissement">{comp.capex}</Line>
          <Line label="Variation du besoin en fonds de roulement">
            <span className="font-sans text-text-tertiary text-xxs">
              {comp.workingCapitalStatusText ?? '—'}
            </span>
          </Line>
        </div>
      )}
      {comp?.workingCapitalReason && (
        <p className="text-xxs text-text-tertiary mt-2 leading-relaxed">{comp.workingCapitalReason}</p>
      )}
    </RiskCard>
  );
}
