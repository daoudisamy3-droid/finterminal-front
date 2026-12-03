import { Check, Minus, X } from 'lucide-react';
import { RiskCard } from '../risk/RiskCard';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { SEC_SOURCE_LINE, historyTable, priceProvenanceText } from '../../utils/quality';
import { CurrencyBasisNote } from '../coverage/ProvenanceBanner';

// LA MENTION D'ORIGINE N'EST PLUS UNE CONSTANTE.
//
// Elle valait « SEC EDGAR (XBRL), calcul FinTerminal » sur les sept cartes, sur
// tout titre. Mesuré le 2026-09-19, l'onglet Qualité d'ASML.AS l'affichait sept
// fois alors qu'aucun de ses chiffres ne vient de la SEC : le back sert cette
// famille depuis Yahoo hors US. Elle arrive maintenant par `view.sourceLine`
// (`utils/quality.js`), qui la lit dans le payload ; le repli est la chaîne
// d'avant, pour qu'un appel sans prop reste juste sur le chemin SEC.
const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/**
 * Valeur d'un score : le chiffre si le statut le permet, sinon « — » avec le
 * statut et la raison. Aucune couleur sémantique : ces scores ne sont ni bons
 * ni mauvais, la couleur leur prêterait un verdict.
 */
export function ScoreValue({ score, size = 'lg' }) {
  const sizeClass = size === 'lg' ? 'text-2xl font-semibold' : 'text-[13px]';
  return (
    <div>
      <div
        className={`font-mono font-tabular ${sizeClass} ${score.shown ? 'text-text-primary' : 'text-text-tertiary'}`}
        title={score.full ?? undefined}
      >
        {score.text}
      </div>
      {score.compact && score.full && (
        <div className="text-xxs text-text-tertiary font-mono font-tabular break-all">
          valeur exacte : {score.full}
        </div>
      )}
      {!score.shown && <StatusNote score={score} />}
    </div>
  );
}

export function StatusNote({ score }) {
  if (!score) return null;
  return (
    <div className="text-xxs text-text-tertiary leading-relaxed space-y-0.5">
      {score.statusText && (
        <div>
          <span className="uppercase tracking-wider">{score.statusText}</span>
        </div>
      )}
      {score.reason && <div className="text-text-secondary">{score.reason}</div>}
      {score.missing && <div>Postes absents du dépôt : {score.missing}</div>}
    </div>
  );
}

function Reference({ thresholds, reference, label = 'Seuils de la littérature' }) {
  if (!thresholds && !reference) return null;
  return (
    <p className="text-xxs text-text-tertiary leading-relaxed">
      {thresholds && (
        <>
          {label} : <span className="font-mono font-tabular">{thresholds}</span> — une référence publiée,
          pas une conclusion sur l’émetteur.{' '}
        </>
      )}
      {reference && <>Référence : {reference}.</>}
    </p>
  );
}

// --- En-tête ----------------------------------------------------------------------

export function QualityHeader({ view, symbol }) {
  const md = view.marketData;
  return (
    <div className="bg-bg-card border border-border rounded-card px-4 py-3 space-y-2">
      <div className="flex items-baseline gap-x-6 gap-y-1 flex-wrap">
        <div>
          <span className="text-sm text-text-primary font-semibold">{view.entityName ?? symbol}</span>
          {view.cik && <span className="text-xxs text-text-tertiary ml-2 font-mono">CIK {view.cik}</span>}
        </div>
        <div className="text-xs text-text-secondary">
          Comptes {view.taxonomy ?? '—'} · devise de présentation{' '}
          <span className="text-text-primary font-semibold">{view.currency ?? '—'}</span>
          {/* La profondeur n'était nulle part sur cet en-tête. Quatre exercices
              et vingt exercices ne portent pas la même lecture, et le sélecteur
              « 5 / 10 / 20 / Tout » laissait croire que « 10 ans » en servait
              dix. Muette sur le chemin SEC, où le compteur d'exercices vit déjà
              dans le sous-titre de l'historique. */}
          {/* « états annuels », et pas « profondeur » tout court : le tableau
              d'historique compte des EXERCICES DE SCORE, qui sont moins nombreux
              (RIO.L : 5 états pour 4 scores). Deux nombres sans étiquette sur un
              même écran se lisent comme une contradiction. */}
          {view.depth?.shown && view.depth.depthText && (
            <>
              {' '}· états annuels{' '}
              <span className="text-text-primary font-semibold font-mono font-tabular">
                {view.depth.depthText}
              </span>
              {view.depth.rangeText && (
                <>
                  {' '}
                  (<span className="font-mono font-tabular">{view.depth.rangeText}</span>)
                </>
              )}
            </>
          )}
        </div>
        {view.sicDescription && (
          <div className="text-xs text-text-secondary">
            SIC <span className="font-mono">{view.sic}</span> · {view.sicDescription}
          </div>
        )}
      </div>
      <div className="text-xxs text-text-tertiary leading-relaxed">
        {view.balanceSheetText && <span>{view.balanceSheetText}. </span>}
        Cours de bourse ({md.source ?? 'source non précisée'}) :{' '}
        {md.loaded
          ? `chargés du ${formatDateShort(md.historyStart)} au ${formatDateShort(md.historyEnd)}, ${
              md.series ?? ''
            }, cotation en ${md.quoteCurrency ?? '—'}`
          : md.reason ?? 'non chargés'}
        .
        {/* La base du nombre d'actions, servie seulement sur le chemin
            normalisé. C'est elle qui a fait passer le critère « pas d'émission
            d'actions » de Piotroski d'un refus à un calcul sur ASML.AS. */}
        {md.shareBasis && <> Nombre d’actions : {md.shareBasis}.</>}
      </div>

      {/* PROFONDEUR ET DEVISES, LÀ OÙ LES SCORES SE LISENT.
          Le bandeau de l'onglet Fondamentaux ne suit pas le lecteur ici, et
          c'est sur cet onglet que la profondeur mord le plus : un percentile de
          score sur quatre points serait exactement ce que le back refuse aux
          cinq familles de valorisation. Muet sur le chemin SEC. */}
      {view.depth?.shown && view.depth.allowsDistribution === false && view.depth.regimeSentence && (
        <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
          {view.depth.regimeSentence}
        </p>
      )}
      <CurrencyBasisNote basis={view.currencyBasis} />
      {view.provenance?.shown && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          Séries servies par {view.provenance.line ?? 'une source non précisée'}
          {view.provenance.taxonomyText ? ` · ${view.provenance.taxonomyText}` : ''} — les neuf
          scores, leurs cinq statuts et leurs gardes de signe sont les mêmes que sur le chemin SEC.
        </p>
      )}
      {view.unclassified && (
        <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
          Bilan non classé : cet émetteur (typiquement une banque ou un assureur) ne sépare pas l’actif et
          le passif courants. Les scores qui les lisent — DuPont 5, ROIC, Piotroski, Altman, Beneish,
          Sloan — sont sans objet ; seul le DuPont à 3 facteurs, décomposition standard du ROE bancaire,
          est calculé.
        </p>
      )}
      {/* Phrase du back rendue telle quelle. */}
      {view.notice && <p className="text-xs text-text-secondary">{view.notice}</p>}
    </div>
  );
}

// --- DuPont -----------------------------------------------------------------------

function DupontEquation({ dupont, title }) {
  return (
    <div className="space-y-2">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">{title}</div>
      {dupont.shown ? (
        <>
          <div className="flex items-stretch gap-1.5 flex-wrap">
            {dupont.factors.map((f, i) => (
              <div key={f.key} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-text-tertiary text-sm">×</span>}
                <div className="border border-border rounded-card bg-bg px-2.5 py-1.5 min-w-[88px]">
                  <div className="text-xxs text-text-tertiary">{f.label}</div>
                  <div className="font-mono font-tabular text-sm text-text-primary" title={f.full ?? undefined}>
                    {f.text}
                  </div>
                  <div className="text-xxs text-text-tertiary">{f.formula}</div>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-1.5">
              <span className="text-text-tertiary text-sm">=</span>
              <div className="border border-semantic-premium/60 rounded-card bg-bg px-2.5 py-1.5 min-w-[88px]">
                <div className="text-xxs text-text-tertiary">ROE</div>
                <div className="font-mono font-tabular text-sm text-text-primary font-semibold" title={dupont.full ?? undefined}>
                  {dupont.text}
                </div>
                <div className="text-xxs text-text-tertiary">NI / fonds propres</div>
              </div>
            </div>
          </div>
          <p className="text-xxs text-text-tertiary">
            {dupont.recomposes
              ? `Produit des facteurs servis : ${dupont.recomposedText} — égal au ROE servi.`
              : dupont.recomposedText
              ? `Produit des facteurs servis : ${dupont.recomposedText} — écart avec le ROE servi ${dupont.text}, à signaler.`
              : null}
          </p>
        </>
      ) : (
        <StatusNote score={dupont} />
      )}
    </div>
  );
}

export function DupontBlock({ detail, source = SEC_SOURCE_LINE }) {
  return (
    <RiskCard
      title="Décomposition DuPont du ROE"
      subtitle="Soldes de clôture, comme le ROE du screener"
      source={source}
      footer={
        <p>
          NI = résultat net part du groupe ; EBT = résultat avant impôt consolidé ; EBIT = résultat
          opérationnel. La « charge fiscale » absorbe donc aussi la part des minoritaires.
        </p>
      }
    >
      <div className="space-y-4">
        <DupontEquation dupont={detail.dupont.three} title="3 facteurs" />
        <DupontEquation dupont={detail.dupont.five} title="5 facteurs" />
      </div>
    </RiskCard>
  );
}

// --- ROIC -------------------------------------------------------------------------

function Line({ label, children, hint }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 border-b border-border last:border-b-0">
      <span className="text-xs text-text-secondary" title={hint}>
        {label}
      </span>
      <span className="text-xs text-text-primary font-mono font-tabular text-right">{children}</span>
    </div>
  );
}

export function RoicBlock({ detail, currency, source = SEC_SOURCE_LINE }) {
  const r = detail.roic;
  return (
    <RiskCard
      title="ROIC"
      subtitle="EBIT × (1 − taux effectif borné) / (fonds propres + dette LT + dette courante − trésorerie)"
      source={source}
      /* LA PHRASE QUI ÉTAIT ICI A ÉTÉ SUPPRIMÉE, et ce n'est pas un détail.
          Elle disait « Ni WACC ni écart ROIC − WACC : la prime de risque
          serait une hypothèse. » — faux depuis back #110 : la prime EST
          arbitrée, datée, sourcée, âgée et servie avec sa sensibilité, et
          l'écart ROIC − WACC est servi par `/cost-of-capital` depuis back
          #150. Le pied de ce bloc affirmait donc au lecteur que le dépôt
          refuse de faire quelque chose qu'il sait faire.
          Troisième phrase en dur devenue fausse de ce dépôt (front #64, front
          #65) : UNE PHRASE EN DUR NE SE CONTREDIT JAMAIS TOUTE SEULE. Rien ne
          la remplace ici, parce que le payload de `/quality` ne sert pas
          l'écart — et écrire d'où il vient serait une quatrième phrase en dur
          à démentir un jour. Seule reste la devise, qui est SERVIE. */
      footer={<p>Montants en {currency ?? '—'}.</p>}
    >
      <ScoreValue score={r} />
      <div className="mt-3">
        <Line label="NOPAT">{r.nopatText}</Line>
        <Line label="Capital investi">{r.investedCapitalText}</Line>
        <Line label="Taux d’impôt effectif (brut)">{r.taxEffectiveText}</Line>
        <Line label="Taux appliqué" hint="Taux brut borné à [0 ; 50 %]">
          {r.taxAppliedText}
          {r.taxBounded === true && <span className="block font-sans text-semantic-warning">borné à [0 ; 50 %]</span>}
          {r.taxBounded === false && <span className="block font-sans text-text-tertiary">non borné</span>}
        </Line>
        <Line label="Dette courante retenue">
          <span className="font-sans">{r.debtBasis ?? '—'}</span>
        </Line>
      </div>
      {r.shown && r.reason && <p className="text-xxs text-text-tertiary mt-2">{r.reason}</p>}
    </RiskCard>
  );
}

// --- Piotroski --------------------------------------------------------------------

function PassIcon({ passed }) {
  if (passed === true) return <Check size={14} className="text-text-primary" aria-label="critère rempli" />;
  if (passed === false) return <X size={14} className="text-text-tertiary" aria-label="critère non rempli" />;
  return <Minus size={14} className="text-text-tertiary" aria-label="critère non évalué" />;
}

export function PiotroskiBlock({ detail, source = SEC_SOURCE_LINE }) {
  const p = detail.piotroski;
  return (
    <RiskCard
      title="Piotroski F-score"
      subtitle="Somme des critères ÉVALUÉS — un critère non calculable n’est jamais compté zéro"
      source={source}
      footer={<p>Piotroski (2000), Journal of Accounting Research 38. Émission d’actions : nombre d’actions à la clôture, ramené dans la même base par le plan de splits.</p>}
    >
      <div className="flex items-baseline gap-3 flex-wrap">
        {p.shown ? (
          <div className="font-mono font-tabular text-2xl font-semibold text-text-primary">
            {p.scoreLine}
          </div>
        ) : (
          <ScoreValue score={p} />
        )}
        {p.evaluatedLine && (
          <span className="text-xs text-text-secondary">
            {p.shown ? 'critères remplis · ' : ''}
            {p.evaluatedLine}
          </span>
        )}
        {p.status === 'partial' && (
          <span className="text-xxs uppercase tracking-wider text-text-tertiary border border-border rounded-badge px-1.5 py-0.5">
            partiel
          </span>
        )}
      </div>
      {p.shown && p.missing && (
        <p className="text-xxs text-text-tertiary mt-1">Postes absents du dépôt : {p.missing}</p>
      )}
      <ul className="mt-3 divide-y divide-border">
        {p.criteria.map((c) => (
          <li key={c.key} className="py-1.5 flex items-start gap-2">
            <span className="mt-0.5">
              <PassIcon passed={c.passed} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-text-primary">{c.label}</div>
              <div className="text-xxs text-text-tertiary font-mono">{c.rule}</div>
              {!c.shown && (c.reason || c.missing || c.statusText) && (
                <div className="text-xxs text-text-tertiary">
                  {c.statusText ?? ''}
                  {c.reason ? ` — ${c.reason}` : ''}
                  {c.missing ? ` — absents : ${c.missing}` : ''}
                </div>
              )}
            </div>
            <span className="text-xs font-mono font-tabular text-text-secondary text-right" title={c.full ?? undefined}>
              {c.text}
            </span>
          </li>
        ))}
      </ul>
    </RiskCard>
  );
}

// --- Altman -----------------------------------------------------------------------

function Variables({ list }) {
  if (!list || list.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
      {list.map((v) => (
        <span key={v.key} className="text-xxs text-text-tertiary">
          {v.label}{' '}
          <span className="font-mono font-tabular text-text-secondary" title={v.full ?? undefined}>
            {v.text}
          </span>
        </span>
      ))}
    </div>
  );
}

export function AltmanBlock({ detail, source = SEC_SOURCE_LINE }) {
  const { z, z2 } = detail.altman;
  return (
    <RiskCard title="Altman Z et Z″" source={source}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2 min-w-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">Z d’origine (1968)</div>
          <ScoreValue score={z} />
          {z.position && <p className="text-xs text-text-secondary">{z.position}</p>}
          <Variables list={z.variables} />
          {z.price && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              Capitalisation {z.price.marketValueText} = {z.price.sharesText} actions (déposées le{' '}
              {formatDateShort(z.price.sharesFiled)}) × {z.price.priceText} {z.price.currency ?? ''}. Prix :{' '}
              {priceProvenanceText(z.price)}, {z.price.series ?? ''}.
            </p>
          )}
          {z.population && (
            <p className="text-xxs text-text-tertiary">Population d’estimation : {z.population}.</p>
          )}
          <Reference thresholds={z.thresholds} reference={z.reference} />
        </div>
        <div className="space-y-2 min-w-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">Z″ (1995)</div>
          <ScoreValue score={z2} />
          {z2.position && <p className="text-xs text-text-secondary">{z2.position}</p>}
          <Variables list={z2.variables} />
          {z2.population && (
            <p className="text-xxs text-text-tertiary">Population d’estimation : {z2.population}. Sans capitalisation ni rotation de l’actif.</p>
          )}
          <Reference thresholds={z2.thresholds} reference={z2.reference} />
        </div>
      </div>
    </RiskCard>
  );
}

// --- Beneish et Sloan --------------------------------------------------------------

export function BeneishBlock({ detail, source = SEC_SOURCE_LINE }) {
  const b = detail.beneish;
  return (
    <RiskCard
      title="Beneish M-score (8 variables)"
      subtitle="Servi seulement si les huit variables le sont ; les variables calculables restent affichées"
      source={source}
      footer={b.formula ? <p>{b.formula}</p> : null}
    >
      <ScoreValue score={b} />
      {b.position && <p className="text-xs text-text-secondary mt-1">{b.position}</p>}
      {b.shown && b.missing && <p className="text-xxs text-text-tertiary">Postes absents : {b.missing}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
        {b.variables.map((v) => (
          <div key={v.key} className="border border-border rounded-card px-2 py-1">
            <div className="text-xxs text-text-tertiary" title={v.label}>
              {v.short}
            </div>
            <div
              className={`font-mono font-tabular text-xs ${v.missing ? 'text-text-tertiary' : 'text-text-primary'}`}
              title={v.full ?? v.label}
            >
              {v.missing ? 'non calculée' : v.text}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <Reference thresholds={b.thresholds} reference={b.reference} label="Seuil de la littérature" />
      </div>
    </RiskCard>
  );
}

export function SloanBlock({ detail, source = SEC_SOURCE_LINE }) {
  const s = detail.sloan;
  return (
    <RiskCard
      title="Accruals de Sloan"
      subtitle="En fraction de l’actif moyen de l’exercice"
      source={source}
      footer={<p>Sloan (1996), The Accounting Review 71(3). Les valeurs extrêmes sont servies telles quelles, sans écrêtage.</p>}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">Flux : (NI − CFO) / actif moyen</div>
          <ScoreValue score={s.cashFlow} />
        </div>
        <div className="min-w-0">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">Bilan</div>
          <ScoreValue score={s.balanceSheet} />
          {s.balanceSheet.debtBasis && (
            <p className="text-xxs text-text-tertiary">Dette courante : {s.balanceSheet.debtBasis}</p>
          )}
        </div>
      </div>
    </RiskCard>
  );
}

// --- Historique -------------------------------------------------------------------

/**
 * Un score par ligne, un exercice par colonne. Une cellule vide dit son statut
 * en infobulle et en toutes lettres abrégées ; la valeur exacte d'un nombre
 * compact est dans l'infobulle.
 */
export function HistoryBlock({ view, selectedYear, onSelectYear }) {
  const table = historyTable(view.years);
  return (
    <RiskCard
      title="Historique par exercice"
      subtitle={`${formatNumber(view.coverage.served, 0)} exercice(s) affiché(s) sur ${formatNumber(
        view.coverage.available,
        0
      )} disponibles · du plus récent au plus ancien · clique un exercice pour le détailler`}
      source={view.sourceLine ?? SEC_SOURCE_LINE}
      footer={<p>Piotroski : score / nombre de critères évalués. Ratios en % ; Altman et Beneish sans unité.</p>}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left sticky left-0 bg-bg-card`}>Score</th>
              {table.columns.map((c) => (
                <th key={c.key} className={`${TH} text-right`}>
                  <button
                    type="button"
                    onClick={() => onSelectYear(c.fiscalYear)}
                    className={`font-mono font-tabular ${
                      c.fiscalYear === selectedYear
                        ? 'text-text-primary underline decoration-semantic-premium underline-offset-4'
                        : 'hover:text-text-primary'
                    }`}
                    title={`Exercice clos le ${formatDateShort(c.periodEnd)}`}
                  >
                    {c.fiscalYear}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.key} className="border-b border-border last:border-b-0">
                <td className="py-1.5 px-3 text-xs text-text-secondary whitespace-nowrap sticky left-0 bg-bg-card">
                  {row.label}
                </td>
                {row.cells.map((cell) => (
                  <td
                    key={cell.key}
                    className="py-1.5 px-3 text-right font-mono font-tabular text-xs whitespace-nowrap"
                    title={
                      cell.shown
                        ? cell.full ?? undefined
                        : [cell.statusText, cell.reason, cell.missing && `absents : ${cell.missing}`]
                            .filter(Boolean)
                            .join(' — ') || undefined
                    }
                  >
                    {cell.shown ? (
                      <span className="text-text-primary">{cell.text}</span>
                    ) : (
                      <span className="text-text-tertiary font-sans text-xxs">{cell.statusText ?? '—'}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RiskCard>
  );
}
