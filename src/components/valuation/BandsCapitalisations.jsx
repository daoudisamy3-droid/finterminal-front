import { useTickerQuote } from '../../hooks/useTickerQuote';
import { formatDateShort } from '../../utils/date';
import { quoteCapitalisationView } from '../../utils/valuation';

/** Heure tranchée dans l'ISO servi, jamais convertie. */
function quoteTime(iso) {
  if (!iso) return 'heure du cours non servie';
  const utc = /(\+00:00|Z)$/.test(iso) ? ' UTC' : '';
  return `cours du ${formatDateShort(iso.slice(0, 10))} à ${iso.slice(11, 16)}${utc}`;
}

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
 * F72 — montée seulement quand les multiples comptent la capitalisation sur la
 * moyenne diluée de l'exercice. `/quote` est la requête de l'en-tête de la
 * fiche (même clé) : aucun appel de plus.
 */
export default function BandsCapitalisations({ view, symbol }) {
  const quote = quoteCapitalisationView(
    useTickerQuote(symbol),
    view.priceBasis?.quoteCurrency ?? null
  );
  const mv = view.currentMarketValue;
  const served = mv?.value !== null && mv?.value !== undefined;

  return (
    <div
      data-testid="bandes-capitalisations"
      className="border border-border rounded-card px-3 py-2 space-y-2"
    >
      <div className="uppercase tracking-wider">Les deux capitalisations</div>
      <Ligne
        titre="Celle des multiples ci-dessus"
        montant={served ? mv.text : '—'}
        detail={
          served
            ? `${mv.sharesText} actions, comptes déposés à la SEC le ${
                mv.sharesFiled ? formatDateShort(mv.sharesFiled) : '—'
              } · cours du ${mv.priceDate ? formatDateShort(mv.priceDate) : '—'} (${
                mv.priceSource ?? 'source non servie'
              })`
            : `— ${view.currentReason ?? 'non servie'}`
        }
      />
      <Ligne
        titre="Celle de la cotation"
        montant={quote.text}
        detail={
          quote.reason
            ? `— ${quote.reason}`
            : `${quote.source ?? 'source non servie'} · ${quoteTime(quote.at)}`
        }
      />
      <p>La moyenne d’un exercice ne compte les actions émises en cours d’année qu’au prorata.</p>
    </div>
  );
}
