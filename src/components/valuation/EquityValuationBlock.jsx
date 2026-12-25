import { Landmark } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { pointsText } from '../../utils/equityValuation';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  D0_BASES,
  D0_BASIS_SHORT,
  EQUITY_MALFORMED,
  EQUITY_SUBTITLE,
  EQUITY_TITLE,
  EQUITY_UNKNOWN_REASON,
  EQUITY_UNREACHABLE,
  STAGE_ONE_YEARS,
} from './equityValuationLabels';

/**
 * Modèles de fonds propres (R36-2, back #342) : DDM et résultat résiduel.
 *
 * Ordre de lecture tranché au back (Phase 0 R36-0, C2) : le Gordon inversé
 * d'abord — il ne pose aucune croissance, il dit celle que le cours suppose —,
 * puis la grille de Gordon à 1, 2 et 3 % (jamais une colonne seule : ±1 point
 * déplace la valeur d'un tiers en médiane), puis les deux étapes, puis le
 * résultat résiduel avec son poids du bilan et son signe.
 *
 * Quatre états, dans l'ordre du dépôt : chargement, refus de couverture (une
 * réponse, AVANT l'erreur), erreur, contenu — plus le corps illisible.
 */
export default function EquityValuationBlock({ query, d0Basis, onD0Basis, stageOneYears, onStageOneYears }) {
  const { data: view, isLoading, isError, isPlaceholderData } = query;
  if (isLoading) return <LoadingSkeleton className="h-96" />;
  if (view?.state === 'refused') {
    return <CoverageRefusal view={view.refusal} title={EQUITY_TITLE} />;
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={EQUITY_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{EQUITY_MALFORMED}</p>
      </Frame>
    );
  }

  const ccy = view.quoteCurrency;
  return (
    <Frame>
      <Selectors
        d0Basis={d0Basis}
        onD0Basis={onD0Basis}
        stageOneYears={stageOneYears}
        onStageOneYears={onStageOneYears}
      />
      <div className={`space-y-4 ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {view.notice && (
          <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
            {view.notice}
          </p>
        )}

        <CostOfEquity ke={view.costOfEquity} />

        {/* Le Gordon inversé PASSE DEVANT. */}
        <Ddm ddm={view.ddm} dividends={view.dividends} currency={ccy} price={view.price} />

        <ResidualIncome ri={view.residualIncome} currency={ccy} />

        {view.limits.length > 0 && (
          <ul className="space-y-1 text-xxs text-text-tertiary leading-relaxed list-disc pl-4">
            {view.limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}

        <p className="text-xxs text-text-tertiary">
          Cours {formatCurrency(view.price, ccy)} au {formatDateShort(view.priceDate)} · séance de
          référence {formatDateShort(view.asOfSession)} · comptes en {view.currency ?? '—'}
          {view.balanceSheet ? ` · ${view.balanceSheet}` : ''}
          {view.cik ? ` · CIK ${view.cik}` : ''}
        </p>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------------------

function Selectors({ d0Basis, onD0Basis, stageOneYears, onStageOneYears }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xxs">
      <ButtonGroup
        label="Dividende de référence"
        options={D0_BASES.map((b) => ({ key: b, label: D0_BASIS_SHORT[b] }))}
        value={d0Basis}
        onChange={onD0Basis}
      />
      <ButtonGroup
        label="Étape 1"
        options={STAGE_ONE_YEARS.map((n) => ({ key: n, label: `${n} ans` }))}
        value={stageOneYears}
        onChange={onStageOneYears}
      />
    </div>
  );
}

function ButtonGroup({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1">
      <span className="text-text-tertiary uppercase tracking-wider mr-1">{label}</span>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={o.key === value}
          onClick={() => onChange(o.key)}
          className={`px-2 py-1 rounded-card border ${
            o.key === value
              ? 'border-accent text-text-primary bg-bg-hover'
              : 'border-border text-text-secondary hover:text-text-primary'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Statut avant la valeur ; un `null` porte sa raison servie, ou son code. */
function Why({ term }) {
  if (!term) return null;
  const { status, reason, missing } = term;
  return (
    <div className="space-y-1 text-xs text-text-secondary leading-relaxed">
      {status && (
        <p>
          Statut : {status.text ?? <span className="font-mono">{status.code}</span>}
        </p>
      )}
      {reason &&
        (reason.text ? (
          <p>{reason.text}</p>
        ) : (
          <p>
            {EQUITY_UNKNOWN_REASON} <span className="font-mono">{reason.code}</span>
          </p>
        ))}
      {missing.length > 0 && (
        <p>
          Termes manquants :{' '}
          {missing.map((m, i) => (
            <span key={m.code}>
              {i > 0 ? ', ' : ''}
              {m.text ?? <span className="font-mono">{m.code}</span>}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

const isComputed = (term) => term?.status?.code === 'computed';
const pct = (v, decimals = 2) => formatPercent(v, { withSign: false, decimals });
const signedPct = (v, decimals = 2) => formatPercent(v, { withSign: true, decimals });

function SubBlock({ title, children }) {
  return (
    <div className="border border-border rounded-card p-4 space-y-2">
      <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{title}</h4>
      {children}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-xs">
      <span className="text-text-secondary">{label}</span>
      <span className="font-mono font-tabular text-text-primary text-right">{children}</span>
    </div>
  );
}

function CostOfEquity({ ke }) {
  if (!ke) return null;
  const { riskFree: rf, premium: erp, beta } = ke;
  return (
    <SubBlock title="Coût des fonds propres (MEDAF) — le taux r de chaque modèle">
      {isComputed(ke) ? <Row label="r = taux sans risque + bêta × prime">{pct(ke.value)}</Row> : <Why term={ke} />}
      <Row label={`Taux sans risque${rf.label ? ` — ${rf.label}` : ''}`}>
        {rf.value !== null ? `${pct(rf.value)} au ${formatDateShort(rf.date)}` : '—'}
      </Row>
      {rf.value === null && <Why term={rf} />}
      <Row label={`Bêta${beta.benchmark ? ` contre ${beta.benchmark}` : ''}${beta.observations ? ` (${formatNumber(beta.observations, 0)} séances)` : ''}`}>
        {formatNumber(beta.value, 2)}
      </Row>
      {beta.value === null && <Why term={beta} />}
      <Row label="Prime de risque actions (hypothèse)">{pct(erp.value)}</Row>
      <p className="text-xxs text-text-tertiary leading-relaxed">
        Prime {erp.overridden ? 'choisie' : 'servie'}
        {erp.author ? ` : ${erp.author}` : ''}
        {erp.asOf ? `, au ${formatDateShort(erp.asOf)}` : ''}
        {erp.ageDays !== null ? `, ${erp.ageDays} jours` : ''}
        {erp.staleAfterDays !== null ? ` (périmée au-delà de ${erp.staleAfterDays})` : ''}
        {erp.stale === true ? ' — périmée : chaque chiffre de ce bloc en hérite.' : '.'}
      </p>
      {ke.balanceSheetNote && <p className="text-xxs text-text-tertiary leading-relaxed">{ke.balanceSheetNote}</p>}
    </SubBlock>
  );
}

function Ddm({ ddm, dividends, currency, price }) {
  if (!ddm) return null;
  const computed = isComputed(ddm);
  const rev = ddm.reverse;
  return (
    <>
      <SubBlock title="Croissance perpétuelle du dividende que le cours suppose (Gordon inversé)">
        {computed && rev ? (
          <>
            <Row label="g* que le cours suppose">{pct(rev.value)}</Row>
            <Row label="g* − r">{pointsText(rev.minusCostOfEquityPp, formatNumber) ?? '—'}</Row>
            <Row
              label={`Croissance du dividende sur 5 ans${
                dividends?.growth5yYears ? ` (${dividends.growth5yYears[0]}-${dividends.growth5yYears[1]})` : ''
              }`}
            >
              {pct(rev.growth5y)}
            </Row>
            <Row label="g* − croissance sur 5 ans">{pointsText(rev.minusGrowth5yPp, formatNumber) ?? '—'}</Row>
            {rev.formula && <p className="text-xxs text-text-tertiary font-mono">{rev.formula}</p>}
            {dividends?.growth5yNote && (
              <p className="text-xxs text-text-tertiary leading-relaxed">Croissance sur 5 ans : {dividends.growth5yNote}.</p>
            )}
          </>
        ) : (
          <Why term={ddm} />
        )}
        <Dividends dividends={dividends} ddm={ddm} currency={currency} />
      </SubBlock>

      {computed && <Grid grid={ddm.grid} currency={currency} price={price} />}
      {computed && <TwoStage stage={ddm.twoStage} currency={currency} />}
    </>
  );
}

function Dividends({ dividends, ddm, currency }) {
  if (!dividends) return null;
  const y = dividends.yieldCheck;
  return (
    <div className="pt-2 border-t border-border/50 space-y-1">
      <Row label="Dividende de référence D₀ retenu">
        {ddm.d0 !== null ? formatCurrency(ddm.d0, currency) : '—'}
        {ddm.d0 !== null && ddm.d0BasisText ? ` — ${ddm.d0BasisText}` : ''}
      </Row>
      <Row label="D₀ sur douze mois · dernier versement × fréquence">
        {formatCurrency(dividends.d0Ttm, currency)} · {formatCurrency(dividends.d0Regular, currency)}
      </Row>
      <p className="text-xxs text-text-tertiary leading-relaxed">
        Versements : {dividends.statusText ?? dividends.statusCode ?? '—'}
        {dividends.nTtm !== null ? ` · ${dividends.nTtm} sur douze mois` : ''}
        {dividends.frequency ? ` · fréquence ${dividends.frequency} par an` : ''}
        {dividends.lastAmount !== null
          ? ` · dernier ${formatCurrency(dividends.lastAmount, currency)} détaché le ${formatDateShort(dividends.lastExDate)}`
          : ''}
        {dividends.futureExcluded ? ` · ${dividends.futureExcluded} versement(s) annoncé(s) non détaché(s), exclu(s)` : ''}
        {dividends.source ? ` · source ${dividends.source}` : ''}
      </p>
      {y && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          Contrôle du rendement (base dernier versement × fréquence) : {pct(y.computedRegular)} recalculé contre{' '}
          {pct(y.served)} servi par Yahoo, écart {signedPct(y.gap)} pour un seuil de {pct(y.max, 0)} —{' '}
          {y.text ?? <span className="font-mono">{y.code}</span>}.
        </p>
      )}
    </div>
  );
}

function Grid({ grid, currency, price }) {
  if (!grid) return null;
  return (
    <SubBlock title="Valeur de Gordon à trois croissances — jamais une colonne seule">
      {grid.complete ? (
        <>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
                <th className="py-1 pr-4 font-medium">Croissance perpétuelle</th>
                {grid.cells.map((c) => (
                  <th key={c.rate} className="py-1 pr-4 font-medium text-right">
                    {pct(c.rate, 0)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-1 pr-4 text-text-secondary">Valeur par action</td>
                {grid.cells.map((c) => (
                  <td key={c.rate} className="py-1 pr-4 text-right font-mono font-tabular text-text-primary">
                    {formatCurrency(c.value, currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-1 pr-4 text-text-secondary">En part du cours</td>
                {grid.cells.map((c) => (
                  <td key={c.rate} className="py-1 pr-4 text-right font-mono font-tabular text-text-secondary">
                    {pct(c.overPrice, 1)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Sensibilité servie : {pct(grid.swing, 1)} de la valeur à 2 % entre 1 % et 3 % de croissance
            {price !== null ? `, pour un cours de ${formatCurrency(price, currency)}` : ''}.
          </p>
        </>
      ) : (
        <Why term={grid} />
      )}
    </SubBlock>
  );
}

function TwoStage({ stage, currency }) {
  if (!stage) return null;
  return (
    <SubBlock title="Dividende à deux étapes">
      {isComputed(stage) ? (
        <>
          <Row label="Valeur par action">{formatCurrency(stage.value, currency)}</Row>
          <Row label="En part du cours">{pct(stage.overPrice, 1)}</Row>
          <Row label="Valeur actuelle de l’étape 1 · de la valeur terminale">
            {formatCurrency(stage.pvStageOne, currency)} · {formatCurrency(stage.pvTerminal, currency)}
          </Row>
          <Row label="Part de la valeur terminale">{pct(stage.terminalShare, 1)}</Row>
        </>
      ) : (
        <Why term={stage} />
      )}
      <p className="text-xxs text-text-tertiary leading-relaxed">
        Étape 1 : {pct(stage.stageOneGrowth)} par an sur {stage.stageOneYears ?? '—'} ans
        {stage.stageOneSource ? ` (${stage.stageOneSource})` : ''} · étape 2 : {pct(stage.terminalGrowth)} à
        perpétuité
        {stage.terminalGrowthSource ? ` (${stage.terminalGrowthSource}` : ''}
        {stage.terminalGrowthStatus?.text ? `, ${stage.terminalGrowthStatus.text}` : ''}
        {stage.terminalGrowthSource ? ')' : ''}
        {stage.terminalGrowthCapped ? ', plafonnée par le taux sans risque' : ''}.
      </p>
    </SubBlock>
  );
}

function ResidualIncome({ ri, currency }) {
  if (!ri) return null;
  return (
    <SubBlock title="Résultat résiduel à croissance nulle">
      {isComputed(ri) ? (
        <>
          {/* Servi avec son signe : jamais borné à zéro. */}
          <Row label="Valeur par action">{formatCurrency(ri.value, currency)}</Row>
          <Row label="En part du cours">{pct(ri.overPrice, 1)}</Row>
          <Row label="Poids des fonds propres dans la valeur">{pct(ri.bookWeight, 1)}</Row>
          {ri.negative && (
            <p className="text-xs text-text-secondary leading-relaxed">
              Valeur négative, servie telle quelle : le bénéfice prévu est sous le coût des fonds propres appliqué
              aux fonds propres, ou c’est une perte.
            </p>
          )}
        </>
      ) : (
        <Why term={ri} />
      )}
      <Row label={`Fonds propres par action B₀${ri.bookYear ? ` (exercice ${ri.bookYear}${ri.form ? `, ${ri.form}` : ''})` : ''}`}>
        {formatCurrency(ri.bookValuePerShare, ri.bookCurrency)}
      </Row>
      <Row label={`Bénéfice par action prévu${ri.epsPeriodEnd ? ` (exercice clos le ${formatDateShort(ri.epsPeriodEnd)})` : ''}`}>
        {formatCurrency(ri.epsNext, ri.epsCurrency)}
      </Row>
      <Row label="Rentabilité prévue des fonds propres − r">{pointsText(ri.roeMinusCostOfEquityPp, formatNumber) ?? '—'}</Row>
      <p className="text-xxs text-text-tertiary leading-relaxed">
        {ri.formula ? <span className="font-mono">{ri.formula}</span> : null}
        {ri.sharesBasis ? ` · actions : ${ri.sharesBasis}` : ''}
        {ri.epsSource ? ` · prévision ${ri.epsSource}` : ''}
        {ri.epsAnalysts !== null ? `, ${ri.epsAnalysts} analystes` : ''}
        {ri.currencyUnverified ? ' · devise de la prévision non servie, non vérifiée' : ''}
      </p>
    </SubBlock>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Landmark size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{EQUITY_TITLE}</h3>
        </div>
        <p className="text-xs text-text-secondary leading-relaxed">{EQUITY_SUBTITLE}</p>
      </div>
      {children}
    </div>
  );
}
