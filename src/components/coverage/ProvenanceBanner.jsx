import { Info } from 'lucide-react';
import { formatNumber } from '../../utils/format';

/**
 * Bandeau de PROVENANCE — d'où vient la donnée, sur quelle profondeur, et quelle
 * relation lie le cours aux comptes.
 *
 * Monté par Fondamentaux et par Qualité, les deux familles que le back a
 * ouvertes hors US. **Il ne rend rien sur le chemin SEC** (`provenance.shown`
 * faux) : l'écran d'un titre américain n'a rien à apprendre ici, et lui ajouter
 * un bandeau ferait passer un changement de couverture pour un changement de
 * contrat.
 *
 * Les phrases du serveur (`coverage.notes`) sont rendues TELLES QUELLES, sous
 * les deux faits qu'elles commentent. Les réécrire créerait deux descriptions
 * divergentes d'un même compromis.
 */
export default function ProvenanceBanner({ provenance, depth, currencyBasis }) {
  if (!provenance?.shown) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card px-4 py-3 space-y-2">
      <div className="flex items-start gap-2">
        <Info size={13} strokeWidth={1.5} className="text-text-tertiary mt-0.5 shrink-0" />
        <div className="text-xs text-text-secondary leading-relaxed space-y-1 min-w-0">
          <div>
            Servi par{' '}
            <span className="text-text-primary font-medium">
              {provenance.line ?? 'une source non précisée'}
            </span>
            {provenance.taxonomyText && <> · {provenance.taxonomyText}</>}
            {/* Ni `filed`, ni `form` : la source ne date pas ses publications,
                donc un retraitement postérieur n'y laisse aucune trace. Le dire
                est ce qui distingue cette série de celle d'un dépôt SEC. */}
            {!provenance.dated && (
              <>
                {' '}· aucune date de publication ni formulaire : un retraitement
                ultérieur y est invisible
              </>
            )}
          </div>

          {depth?.depthText && (
            <div>
              Profondeur servie :{' '}
              <span className="text-text-primary font-medium font-mono font-tabular">
                {depth.depthText}
              </span>
              {depth.rangeText && (
                <>
                  {' '}
                  (<span className="font-mono font-tabular">{depth.rangeText}</span>)
                </>
              )}
              {depth.regimeText && <> · {depth.regimeText}</>}
              {depth.conceptsWithData !== null && depth.conceptsRequested !== null && (
                <>
                  {' '}·{' '}
                  <span className="font-mono font-tabular">
                    {formatNumber(depth.conceptsWithData, 0)}/
                    {formatNumber(depth.conceptsRequested, 0)}
                  </span>{' '}
                  concepts couverts
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* LA CONSÉQUENCE DE LA PROFONDEUR, ET ELLE EST LE CŒUR DU BANDEAU.
          Quatre points et vingt points ne se lisent pas de la même façon ; un
          graphique identique à celui d'un titre américain le laisserait croire. */}
      {depth?.regimeSentence && depth.allowsDistribution === false && (
        <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
          {depth.regimeSentence}
        </p>
      )}

      <CurrencyBasisNote basis={currencyBasis} />

      {/* Phrases du serveur, verbatim. */}
      {depth?.notes?.length > 0 && (
        <ul className="text-xxs text-text-tertiary leading-relaxed space-y-1">
          {depth.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * La relation entre la devise de COTATION et celle des COMPTES.
 *
 * Quatre cas servis, et le troisième est un piège à cent : `minor_unit` est la
 * MÊME devise dans une autre unité (pence, cents sud-africains, agorot), pas un
 * change. Le facteur est affiché là et nulle part ailleurs. `fx_needed` nomme la
 * paire manquante — une information, pas un incident : aucune conversion n'est
 * faite ici, et le dire est l'inverse d'une conversion silencieuse.
 *
 * `same` ne rend rien : l'identité n'apprend rien au lecteur.
 */
export function CurrencyBasisNote({ basis }) {
  if (!basis?.shown) return null;
  return (
    <div className="text-xs leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2 space-y-1">
      <div className="text-text-primary">
        Cours en{' '}
        <span className="font-mono font-tabular font-medium">
          {basis.quoteCurrency ?? '—'}
        </span>
        {basis.quoteUnitName && <> ({basis.quoteUnitName})</>} · comptes en{' '}
        <span className="font-mono font-tabular font-medium">
          {basis.reportingCurrency ?? '—'}
        </span>
        {basis.relationText && (
          <span className="text-text-secondary"> — {basis.relationText}</span>
        )}
      </div>
      {basis.bridgeText && (
        <div className="font-mono font-tabular text-xxs text-text-secondary">
          {basis.bridgeText}
        </div>
      )}
      {basis.sentence && <p className="text-xxs text-text-secondary">{basis.sentence}</p>}
    </div>
  );
}
