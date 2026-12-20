import { RiskCard } from '../risk/RiskCard';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';

const SOURCE = 'SEC EDGAR (XBRL) et yfinance — calcul FinTerminal';
const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-2 whitespace-nowrap';
const TD = 'py-1.5 px-2 text-right text-xs font-mono font-tabular whitespace-nowrap';

function Cell({ view }) {
  if (!view) return <span className="text-text-tertiary">—</span>;
  return (
    <span
      className={view.shown ? 'text-text-primary' : 'text-text-tertiary'}
      title={
        view.shown
          ? undefined
          : [view.statusText, view.reason, view.missing && `il manque : ${view.missing}`]
              .filter(Boolean)
              .join(' — ') || undefined
      }
    >
      {view.text}
    </span>
  );
}

/**
 * Rendement pour l'actionnaire, par exercice.
 *
 * ## POURQUOI CE BLOC EST DANS L'ONGLET VALORISATION
 *
 * Cinq de ses huit colonnes sont un rapport au COURS : rendement actionnaire,
 * rendement du dividende, rendement de rachat, et les deux capitalisations qui
 * les portent. Ce sont des grandeurs de valorisation, pas des grandeurs
 * comptables — l'onglet Fondamentaux sert des séries publiées, sans prix. La
 * carte « Dividendes » de cet onglet sert déjà un taux de distribution TTM
 * venu d'une autre source ; le mettre à côté de la série par exercice déposée
 * à la SEC est ce qui rend les deux comparables plutôt que concurrentes.
 *
 * Et c'est ici que le refus ADR se lit le mieux : sur un déposant privé
 * étranger, les trois rendements tombent avec leur raison pendant que le taux
 * de distribution, la couverture par le flux libre et la variation du nombre
 * d'actions restent servis — parce qu'aucun des trois ne demande de cours.
 *
 * ## LE RACHAT « NET » NE L'EST PAS TOUJOURS
 *
 * `net_buybacks.basis` le dit, exercice par exercice. Chez 31 émetteurs sur 50
 * mesurés par le back, l'émetteur ne tague aucun produit d'émission d'actions
 * et le « net » vaut donc le brut : le rendement actionnaire est alors une
 * borne haute. Absence de tag n'est pas émission nulle.
 */
export default function ShareholderReturnsBlock({ view }) {
  const years = view.years ?? [];
  return (
    <RiskCard
      title="Rendement pour l’actionnaire"
      subtitle="Un exercice par ligne, du plus récent au plus ancien"
      source={SOURCE}
      footer={
        <>
          {view.definitions?.shareholder_yield && (
            <p>Rendement actionnaire : {view.definitions.shareholder_yield}.</p>
          )}
          {view.definitions?.net_buybacks && <p>Rachats nets : {view.definitions.net_buybacks}.</p>}
          {view.definitions?.fcf_dividend_coverage && (
            <p>Couverture : {view.definitions.fcf_dividend_coverage}.</p>
          )}
          <p>
            Variation du nombre d’actions mesurée sur {view.sharesConcept ?? '—'} : c’est le
            dénominateur du bénéfice par action, donc la grandeur qui dilue l’actionnaire. La
            capitalisation, elle, est calculée sur {view.marketValueShareBasis ?? '—'}
            {view.marketValueShareBasis === view.sharesConcept
              ? '.'
              : ' — ce ne sont pas le même nombre, et la base est nommée plutôt que substituée.'}
          </p>
          {view.marketValueShareBasisReason && <p>{view.marketValueShareBasisReason}</p>}
        </>
      }
    >
      {view.grossOnlyYears > 0 && (
        <p className="text-xs text-semantic-warning border border-border rounded-card bg-bg-hover px-3 py-2 mb-3 leading-relaxed">
          Sur {formatNumber(view.grossOnlyYears, 0)} exercice(s) affiché(s), l’émetteur ne tague aucun
          produit d’émission d’actions : le rachat « net » y vaut le rachat BRUT. Ne rien publier
          n’est pas publier zéro — le rendement actionnaire et le rendement de rachat de ces
          exercices sont donc SURESTIMÉS de ce qui a été émis, et se lisent comme des bornes hautes.
        </p>
      )}

      {!view.priceBasis?.usable && (
        <p className="text-xs text-text-secondary border border-border rounded-card bg-bg-hover px-3 py-2 mb-3 leading-relaxed">
          {view.priceBasis?.reason} Rapport annuel déposé en{' '}
          {view.priceBasis?.annualReportForm ?? '—'}. Le taux de distribution, la couverture par le
          flux libre et la variation du nombre d’actions restent servis : aucun des trois ne demande
          de cours.
        </p>
      )}

      <div className="text-xxs text-text-tertiary mb-2">
        Montants en {view.currency ?? '—'} (devise de présentation des comptes), jamais convertis.
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[900px]">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left sticky left-0 bg-bg-card`}>Exercice</th>
              <th className={`${TH} text-right`}>Dividendes</th>
              <th className={`${TH} text-right`}>Rachats bruts</th>
              <th className={`${TH} text-right`}>Produit d’émission</th>
              <th className={`${TH} text-right`}>Rachats nets</th>
              <th className={`${TH} text-right`}>Rendement actionnaire</th>
              <th className={`${TH} text-right`}>dont dividende</th>
              <th className={`${TH} text-right`}>dont rachats</th>
              <th className={`${TH} text-right`}>Taux de distribution</th>
              <th className={`${TH} text-right`}>Couverture par le flux libre</th>
              <th className={`${TH} text-right`}>Nombre d’actions</th>
            </tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.year} className="border-b border-border last:border-b-0">
                <td className="py-1.5 px-2 text-xs text-text-secondary whitespace-nowrap sticky left-0 bg-bg-card">
                  {y.year}
                  <span className="block text-xxs text-text-tertiary">
                    clos le {formatDateShort(y.periodEnd)}
                  </span>
                </td>
                <td className={`${TD} text-text-primary`}>{y.dividendsPaidText}</td>
                <td className={`${TD} text-text-secondary`}>{y.repurchasesGrossText}</td>
                <td className={`${TD} text-text-secondary`}>{y.issuanceProceedsText}</td>
                <td className={TD}>
                  <span className="text-text-primary">{y.netBuybacks.text}</span>
                  {y.netBuybacks.grossOnly && (
                    <span
                      className="block font-sans text-xxs text-semantic-warning"
                      title={y.netBuybacks.basis ?? undefined}
                    >
                      = brut
                    </span>
                  )}
                </td>
                <td className={TD}>
                  <Cell view={y.shareholderYield} />
                </td>
                <td className={TD}>
                  <Cell view={y.dividendYield} />
                </td>
                <td className={TD}>
                  <Cell view={y.buybackYield} />
                </td>
                <td className={TD}>
                  <Cell view={y.payoutRatio} />
                </td>
                <td className={TD}>
                  <Cell view={y.fcfCoverage} />
                  <span className="block text-xxs text-text-tertiary">
                    flux libre {y.fcfCoverage.freeCashFlowText}
                  </span>
                </td>
                <td className={TD}>
                  <span className="text-text-primary">{y.shares?.valueText ?? '—'}</span>
                  <span className="block text-xxs text-text-tertiary">
                    {y.shares?.changeText ?? '—'}
                    {y.shares?.directionText ? ` · ${y.shares.directionText}` : ''}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {view.coverageLine && (
        <p className="text-xxs text-text-tertiary mt-2 leading-relaxed">{view.coverageLine}</p>
      )}
    </RiskCard>
  );
}
