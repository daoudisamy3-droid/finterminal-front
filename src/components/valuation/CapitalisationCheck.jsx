import { formatDateShort } from '../../utils/date';

/** Heure tranchée dans l'ISO servi, jamais convertie. */
function quoteTime(iso) {
  if (!iso) return 'heure du cours non servie';
  const utc = /(\+00:00|Z)$/.test(iso) ? ' UTC' : '';
  return `cours du ${formatDateShort(iso.slice(0, 10))} à ${iso.slice(11, 16)}${utc}`;
}

const date = (d) => (d ? formatDateShort(d) : '—');

function Ligne({ titre, montant, detail }) {
  return (
    <div className="flex items-baseline justify-between gap-3 flex-wrap">
      <span className="min-w-0">
        <span className="block text-text-secondary">{titre}</span>
        <span className="block">{detail}</span>
      </span>
      <span className="font-mono font-tabular text-sm text-text-primary">{montant}</span>
    </div>
  );
}

/**
 * F122 — notre valeur en bourse et celle de la cotation (`current.market_cap_check`,
 * back D163). Ni alerte, ni couleur, ni seuil : la mesure n'en a retenu aucun
 * (`docs/phase0/ecart-capitalisation.md`, back), et le rapport ne dit pas lequel
 * des deux montants se trompe.
 */
export default function CapitalisationCheck({ view }) {
  const c = view.marketCapCheck;
  const mv = view.currentMarketValue;
  const served = c.servedText !== '—';

  return (
    <div
      data-testid="ecart-capitalisation"
      className="border border-border rounded-card px-3 py-2 mb-3 space-y-2 text-xxs text-text-tertiary"
    >
      <div className="uppercase tracking-wider">Valeur en bourse : deux mesures</div>
      <Ligne
        titre="Celle des multiples de cette page"
        montant={c.servedText}
        detail={
          served && mv
            ? `${mv.sharesText} actions, comptes déposés à la SEC le ${date(mv.sharesFiled)} · cours du ${date(
                mv.priceDate
              )} (${mv.priceSource ?? 'source non servie'})`
            : `— ${view.currentReason ?? 'non servie'}`
        }
      />
      <Ligne
        titre="Celle de la cotation"
        montant={c.quotedText}
        detail={`${c.quotedSource ?? 'source non servie'} · ${quoteTime(c.quotedAt)}`}
      />
      <p>
        {c.ratioText
          ? `Au même cours, la première vaut ${c.ratioText} fois la seconde. Les multiples de cette page sont calculés sur la première.`
          : `Pas de rapport : ${c.reason}.`}
      </p>
      {view.marketValueShareBasisCode === 'shares_outstanding_diluted' && (
        <p>La moyenne d’un exercice ne compte les actions émises en cours d’année qu’au prorata.</p>
      )}
    </div>
  );
}
