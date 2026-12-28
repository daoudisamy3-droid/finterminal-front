import { useTickerImpliedVolatility } from '../../hooks/useTickerImpliedVolatility';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../ui';
import { RiskCard } from './RiskCard';
import {
  CLASS_NO_LISTED,
  ageText,
  comparisonRows,
  differenceText,
  halvesView,
  ivRefusedLabel,
  mismatchView,
  pointIvText,
  sentinelText,
  staleThresholdText,
  strikeCellText,
  termFreshness,
  unavailableReasonLabel,
} from '../../utils/impliedVolatility';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-2';
const TD = 'py-2 px-2 text-right font-mono font-tabular text-[13px] whitespace-nowrap';

/**
 * Volatilité implicite à la monnaie, structure par terme et skew.
 *
 * ## CE QUE CET ÉCRAN DOIT EMPÊCHER DE CROIRE, DANS L'ORDRE
 *
 * **1. Que les deux chiffres soient deux versions de la même grandeur.** La
 * volatilité implicite est un PRIX, extrait du prix auquel un contrat se
 * négocie aujourd'hui ; le GARCH de la carte voisine est calculé sur des
 * clôtures déjà observées. Le bloc de comparaison sort donc chaque jambe avec
 * **l'étiquette de base servie par le back**, son horizon, et l'écart en
 * POINTS — et il affiche en toutes lettres que les deux ne se rapprochent pas,
 * `comparable` valant faux sur `horizon_mismatch` sur les six cotations
 * mesurées. Aucune lecture n'est ajoutée : le back sert
 * `interpretation: null` et dit pourquoi.
 *
 * **2. Qu'un prix daté de l'an dernier soit un prix d'aujourd'hui.** L'âge est
 * le vrai défaut de cette source, et il est servi par point. La colonne d'âge
 * est donc DANS la table de structure par terme, pas en note de bas de carte, et
 * l'état de fraîcheur de la courbe entière (`points_all_fresh`, **false** sur
 * AAPL) est en tête. Mesuré en production le 2026-10-10 : `stale_rate` 29,46 %
 * sur AAPL, **67,78 %** sur SAP, et un dernier échange vieux de **645,08 jours**
 * au plus loin de la chaîne d'AAPL.
 *
 * **3. Qu'un refus soit un zéro.** `impliedVolatility == 0.0` n'existe pas chez
 * la source ; sa valeur d'absence est une quasi-nullité que le back sort en
 * vide avec sa raison nommée. Mesuré : ce refus **n'atteint aucun point de cet
 * écran** — 0 vide sur 201 points et 0 sur 84 jambes à la monnaie, parce que le
 * back écarte ces lignes de la recherche au lieu de les servir vides. Le refus
 * est donc affiché là où il existe : dans le COMPTE de lignes de la chaîne.
 *
 * ## DOCTRINE
 *
 * Aucune option n'est détenue et aucune ne le sera. C'est une mesure de risque,
 * et rien n'y suggère de prendre une ligne : aucun ordre de préférence,
 * aucune flèche, aucune teinte qui change avec le chiffre, aucun qualificatif
 * sur un niveau.
 * `check:cones-iv` grep le vocabulaire, les teintes sémantiques, les flèches et
 * tout littéral de couleur dans ce fichier.
 *
 * ## UN REFUS D'UNE MOITIÉ N'EFFACE JAMAIS L'AUTRE
 *
 * `RIO.L` et `AIXA.DE` ne listent aucune option et servent pourtant leur GARCH
 * (23,14 % et 57,07 %) dans la MÊME réponse. La carte reste donc montée, la
 * jambe modèle s'affiche, et seule la jambe implicite porte sa raison.
 */
export default function ImpliedVolatilityCard({ symbol }) {
  const { data: view, isLoading, isError } = useTickerImpliedVolatility(symbol);

  const title = 'Volatilité implicite et chaîne d’options';

  if (isLoading) {
    return (
      <RiskCard title={title}>
        <LoadingSkeleton className="h-48" />
      </RiskCard>
    );
  }

  // 404 NU : le symbole est inconnu de la source. C'est le SEUL 404 de cette
  // route — une cotation connue sans options listées rend 200.
  if (view?.state === 'symbol_unknown') {
    return (
      <RiskCard title={title}>
        <DataUnavailable
          reason={view.detail ?? 'Ce symbole est inconnu de la source de chaînes d’options.'}
        />
      </RiskCard>
    );
  }

  if (isError || !view || view.state !== 'payload') {
    return (
      <RiskCard title={title}>
        <DataUnavailable reason="La chaîne d’options n’a pas pu être lue (source injoignable). Réessaie plus tard." />
      </RiskCard>
    );
  }

  const fresh = termFreshness(view.termStructure);
  const halves = halvesView(view);
  const mismatch = mismatchView(view);
  const rows = comparisonRows(view);
  const sentinel = sentinelText(view.coverage);
  const noListed = view.classification === CLASS_NO_LISTED;
  const staleRule = staleThresholdText(view.params.staleAfterDays);

  const notes = [
    ...view.notes.map((n) => n.text),
    mismatch?.note,
    mismatch?.interpretationNote,
    view.comparison.implied?.unitNote,
  ].filter(Boolean);

  return (
    <RiskCard
      title={title}
      subtitle={[
        view.resolvedSymbol && view.resolvedSymbol !== view.symbol
          ? `Symbole résolu : ${view.resolvedSymbol}`
          : null,
        view.underlying.price !== null
          ? `Sous-jacent ${formatCurrency(view.underlying.price, view.underlying.currency)}`
          : null,
        view.underlying.exchange,
        view.expirations.availableCount !== null
          ? `${formatNumber(view.expirations.availableCount, 0)} échéances listées`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      source="chaîne d’options Yahoo Finance"
      footer={
        <>
          {sentinel && <p>{sentinel}</p>}
          {staleRule && <p>Règle d’âge du back : {staleRule}.</p>}
          <ExpandableNote
            label={`Ce que cette mesure est, et ce qu’elle n’est pas (${formatNumber(notes.length, 0)})`}
            items={notes}
          />
          <ExpandableNote
            label={`Champs que cette case ne sert pas, et pourquoi (${formatNumber(view.refused.length, 0)})`}
            items={view.refused.map((r) => r.text)}
          />
        </>
      }
    >
      <div className="space-y-4">
        {/* ------------------------------------------------------------------
            DEUX BASES, PAS DEUX VERSIONS DU MÊME CHIFFRE.
            L'étiquette de base précède la valeur dans la mise en page, parce
            que c'est elle qui dit de quoi le nombre est la mesure.
           ------------------------------------------------------------------ */}
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Deux mesures, deux bases
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rows.map((r) => (
              <div key={r.key} className="border border-border rounded-card p-3">
                <div className="text-xxs text-text-secondary leading-snug">{r.basis}</div>
                <div className="font-mono font-tabular text-2xl text-text-primary mt-1">
                  {r.text}
                </div>
                <div className="text-xxs text-text-tertiary leading-snug mt-1 space-y-0.5">
                  {r.unit && <div>{r.unit}</div>}
                  {r.horizon && <div>Horizon : {r.horizon}</div>}
                  {r.expiration && (
                    <div>
                      Échéance {formatDateShort(r.expiration)}
                      {r.daysToExpiry !== null && ` · ${formatNumber(r.daysToExpiry, 0)} j`}
                      {r.legSelection && ` · ${r.legSelection}`}
                    </div>
                  )}
                  {r.asOf && (
                    <div>
                      Daté du {formatDateShort(r.asOf)}
                      {r.ageDays !== null && ` · ${ageText(r.ageDays)}`}
                    </div>
                  )}
                  {/* La jambe vide porte SA raison, jamais un tiret nu. L'état
                      est lu sur la valeur (`missing`), pas sur la chaîne. */}
                  {r.missing && noListed && (
                    <div>{unavailableReasonLabel(view.unavailableReason)}</div>
                  )}
                  {r.missing && !noListed && r.refusedReason && (
                    <div>{r.refusedReason}</div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* L'écart et son unité servie, sans lecture. Et la phrase du back qui
              dit pourquoi les deux jambes ne se rapprochent pas. */}
          <div className="mt-3 text-xxs text-text-tertiary leading-relaxed space-y-1">
            {halves.both && differenceText(view) && (
              <p>
                Écart :{' '}
                <span className="font-mono font-tabular text-text-secondary">
                  {differenceText(view)}
                </span>{' '}
                {view.comparison.differenceUnit}.
              </p>
            )}
            {mismatch && mismatch.comparable === false && (
              <p>
                Les deux jambes ne se rapprochent pas
                {mismatch.mismatches.length > 0 && (
                  <>
                    {' ('}
                    <span className="font-mono">{mismatch.mismatches.join(', ')}</span>
                    {')'}
                  </>
                )}
                . {mismatch.note}
              </p>
            )}
            {halves.implied === false && halves.realized && (
              <p>
                La jambe de la chaîne d’options est vide, l’autre est servie : une
                moitié absente n’efface pas celle qui est là.
              </p>
            )}
          </div>
        </div>

        {/* ------------------------------------------------------------------
            STRUCTURE PAR TERME — avec l'âge DANS la table.
           ------------------------------------------------------------------ */}
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Structure par terme, à la monnaie
          </div>
          {fresh.text && <p className="text-xxs text-text-tertiary mb-2 leading-snug">{fresh.text}</p>}
          {view.termStructure.points.length === 0 ? (
            <p className="text-xs text-text-secondary leading-snug">
              {noListed
                ? unavailableReasonLabel(view.unavailableReason)
                : 'Aucune échéance servie.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-border">
                    <th className={`${TH} text-left`}>Échéance</th>
                    <th className={`${TH} text-right`}>Jours</th>
                    <th className={`${TH} text-right`}>Strike</th>
                    <th className={`${TH} text-right`}>Call</th>
                    <th className={`${TH} text-right`}>Put</th>
                    <th
                      className={`${TH} text-right`}
                      title="Âge du DERNIER ÉCHANGE du contrat, pas de la lecture"
                    >
                      Âge call
                    </th>
                    <th className={`${TH} text-right`}>Âge put</th>
                  </tr>
                </thead>
                <tbody>
                  {view.termStructure.points.map((p) => (
                    <tr key={p.expiration} className="border-b border-border last:border-b-0">
                      <td className="py-2 px-2 text-sm text-text-primary whitespace-nowrap">
                        {formatDateShort(p.expiration)}
                      </td>
                      <td className={`${TD} text-text-secondary`}>
                        {formatNumber(p.daysToExpiry, 0)}
                      </td>
                      <td className={`${TD} text-text-secondary whitespace-nowrap`}>
                        {strikeCellText(p)}
                      </td>
                      <td className={`${TD} text-text-primary`} title={ivTitle(p.call)}>
                        {pointIvText(p.call)}
                      </td>
                      <td className={`${TD} text-text-primary`} title={ivTitle(p.put)}>
                        {pointIvText(p.put)}
                      </td>
                      <td className={`${TD} text-text-tertiary`} title={asOfTitle(p.call)}>
                        {ageText(p.call?.ageDays)}
                      </td>
                      <td className={`${TD} text-text-tertiary`} title={asOfTitle(p.put)}>
                        {ageText(p.put?.ageDays)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------------
            SKEW — la bande de moneyness servie, bornée et la borne affichée.
           ------------------------------------------------------------------ */}
        {view.skew && (
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
              Volatilité par strike — échéance du {formatDateShort(view.skew.expiration)}
            </div>
            <p className="text-xxs text-text-tertiary mb-2 leading-snug">
              Bande de moneyness servie :{' '}
              {view.skew.moneynessBand
                .map((b) => formatPercent(b, { withSign: false }))
                .join(' à ')}{' '}
              · {formatNumber(view.skew.pointsServed, 0)} contrats, dont{' '}
              {formatNumber(view.skew.pointsStale, 0)} au-delà du seuil d’âge
              {view.skew.pointsStaleRate !== null &&
                ` (${formatPercent(view.skew.pointsStaleRate, { withSign: false })})`}
              .
            </p>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full border-collapse min-w-[560px]">
                <thead className="sticky top-0 bg-bg-card">
                  <tr className="border-b border-border">
                    <th className={`${TH} text-left`}>Strike</th>
                    <th className={`${TH} text-left`}>Type</th>
                    <th className={`${TH} text-right`}>Moneyness</th>
                    <th className={`${TH} text-right`}>Volatilité implicite</th>
                    <th className={`${TH} text-right`}>Âge</th>
                    <th className={`${TH} text-right`}>Intérêt ouvert</th>
                  </tr>
                </thead>
                <tbody>
                  {view.skew.points.map((p) => (
                    <tr key={p.contract} className="border-b border-border last:border-b-0">
                      <td className="py-1.5 px-2 text-xs font-mono font-tabular text-text-primary">
                        {formatNumber(p.strike, 2)}
                      </td>
                      <td className="py-1.5 px-2 text-xs text-text-secondary">
                        {p.side}
                        {p.inTheMoney === true && (
                          <span className="text-text-tertiary"> · dans la monnaie</span>
                        )}
                      </td>
                      <td className={`${TD} text-text-secondary`}>
                        {formatPercent(p.moneyness, { withSign: false })}
                      </td>
                      <td className={`${TD} text-text-primary`} title={ivTitle(p)}>
                        {pointIvText(p)}
                      </td>
                      <td className={`${TD} text-text-tertiary`} title={asOfTitle(p)}>
                        {ageText(p.ageDays)}
                      </td>
                      <td className={`${TD} text-text-tertiary`}>
                        {formatNumber(p.openInterest, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Le refus du scalaire de skew est répété ICI par le back, et pas
                seulement dans son bloc `refused` : c'est à côté de la courbe
                qu'un lecteur cherche le nombre. */}
            {view.skew.measure === null && view.skew.measureRefusedReason && (
              <p className="text-xxs text-text-tertiary mt-2 leading-snug">
                {view.skew.measureRefusedReason}
              </p>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------------
            LES COMPTES DE LA CHAÎNE — c'est ICI que le refus de la source vit.
           ------------------------------------------------------------------ */}
        {view.coverage.contracts !== null && view.coverage.contracts > 0 && (
          <div className="text-xxs text-text-tertiary leading-relaxed">
            <div className="uppercase tracking-wider mb-1">Ce que la source a servi</div>
            <p>
              {formatNumber(view.coverage.contracts, 0)} contrats lus ·{' '}
              {formatNumber(view.coverage.staleContracts, 0)} au-delà du seuil d’âge
              {view.coverage.staleRate !== null &&
                ` (${formatPercent(view.coverage.staleRate, { withSign: false })})`}{' '}
              · dernier échange le plus ancien : {ageText(view.coverage.ageDaysMax)} ·{' '}
              {formatNumber(view.coverage.ageMeasurable, 0)} contrats dont l’âge est
              mesurable
              {view.coverage.missing !== null &&
                ` · ${formatNumber(view.coverage.missing, 0)} sans aucune valeur servie`}
              .
            </p>
          </div>
        )}
      </div>
    </RiskCard>
  );
}

/**
 * L'infobulle d'une IV : la valeur BRUTE de la source, et la raison quand elle
 * est refusée. C'est ce qui rend le refus auditable sans l'écrire en gros.
 */
function ivTitle(point) {
  if (!point) return undefined;
  if (point.impliedVolatilityRefusedReason) {
    return ivRefusedLabel(point.impliedVolatilityRefusedReason);
  }
  if (point.impliedVolatilitySource === null || point.impliedVolatilitySource === undefined) {
    return undefined;
  }
  return `valeur brute servie par la source : ${point.impliedVolatilitySource}`;
}

/** La date du dernier échange du contrat, à côté de son âge. */
function asOfTitle(point) {
  if (!point?.asOf) return undefined;
  return `dernier échange du contrat : ${point.asOf}`;
}
