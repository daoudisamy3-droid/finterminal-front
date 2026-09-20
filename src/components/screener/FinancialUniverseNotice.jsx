import { Globe2 } from 'lucide-react';
import { formatNumber } from '../../utils/format';

/**
 * L'UNIVERS DES BORNES FINANCIÈRES — affiché seulement quand une borne est
 * active.
 *
 * `/screener` sert `financial_filters` sur chaque réponse, et le back a décidé
 * que la note ne s'écrit que sous borne active : sans borne, la jointure ne
 * retire rien et l'avertissement serait du bruit sur chaque réponse de
 * découverte catégorielle. `financialFiltersView.shown` reprend exactement cette
 * condition.
 *
 * Ce qu'il répare, mesuré par le back en base réelle :
 * `country=Japan&mic=all&min_piotroski=7` rend **0**, et ce zéro se lisait
 * « aucune société japonaise ne franchit ce seuil ». La vérité est que
 * `financial_metrics` est bâtie depuis les companyfacts SEC : une cotation hors
 * US n'y a aucune ligne, donc un LEFT JOIN plus une borne active l'écarte
 * toujours.
 *
 * La note du serveur est rendue VERBATIM, ses accents graves en `font-mono`.
 */
export default function FinancialUniverseNotice({ view, filterLabels = {} }) {
  if (!view?.shown) return null;

  const names = view.applied.map((param) => filterLabels[param] ?? param);

  return (
    <div
      className={`border rounded-card px-4 py-3 space-y-2 ${
        view.emptyUnderBound
          ? 'border-semantic-warning/40 bg-semantic-warning/5'
          : 'border-border bg-bg-card'
      }`}
    >
      <div className="flex items-start gap-2">
        <Globe2 size={13} strokeWidth={1.5} className="text-text-tertiary mt-0.5 shrink-0" />
        <div className="text-xs text-text-secondary leading-relaxed space-y-1 min-w-0">
          <div>
            {view.appliedCount === 1 ? 'Borne financière active' : 'Bornes financières actives'} :{' '}
            <span className="text-text-primary font-medium">{names.join(', ')}</span> · univers
            réellement couvert :{' '}
            <span className="text-text-primary font-medium">
              {view.universeText ?? view.universe ?? '—'}
            </span>
          </div>
          {/* LE ZÉRO QUI SE LISAIT COMME UN VERDICT. Il n'est nommé que
              lorsqu'il se produit — l'annoncer sur un total non nul serait du
              bruit, et le taire sur un zéro laisserait la mauvaise lecture. */}
          {/* La phrase ci-dessous nomme l'univers SERVI, elle ne le récite
              plus. Elle disait « ne contient que des déposants SEC » : c'était
              vrai jusqu'à ce que la CVM brésilienne rejoigne la SEC, et une
              phrase en dur devient fausse sans que rien ne la contredise. */}
          {view.emptyUnderBound && (
            <div className="text-text-primary">
              {formatNumber(0, 0)} résultat : ce zéro ne dit pas qu’aucune société ne franchit le
              seuil — il dit que l’univers de cette borne{' '}
              {view.universeText ? (
                <>
                  se limite à : <span className="font-medium">{view.universeText}</span>
                </>
              ) : (
                'ne couvre pas ces lignes'
              )}
              . Retirer la borne rend l’univers catégoriel complet.
            </div>
          )}
        </div>
      </div>

      {/* Phrase du serveur, verbatim. */}
      {view.segments.length > 0 && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {view.segments.map((segment, index) =>
            segment.code ? (
              <code
                key={index}
                className="font-mono text-[10px] bg-bg px-1 py-0.5 rounded border border-border"
              >
                {segment.text}
              </code>
            ) : (
              <span key={index}>{segment.text}</span>
            )
          )}
        </p>
      )}
    </div>
  );
}
