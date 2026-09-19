import { Lock } from 'lucide-react';

/**
 * Un refus `out_of_coverage`, rendu avec SA raison.
 *
 * ## LE CODE EST PARTAGÉ, LA JUSTIFICATION NE L'EST PAS
 *
 * Treize familles du back rendent `404 out_of_coverage`, et depuis
 * `feat/non-us-coverage` elles le font pour **trois raisons distinctes** —
 * mesuré sur ASML.AS le 2026-09-19 :
 *
 *   /governance, /holders  « couverture SEC limitée aux émetteurs US »
 *   /dcf, /valuation-bands, /cost-of-capital, /shareholder-returns
 *                          « ces blocs exigent dix exercices au moins et un
 *                          nombre d'actions daté de son dépôt… `/fundamentals/long`
 *                          et `/quality`, eux, répondent sur cette cotation »
 *   /relative-valuation    « les percentiles sectoriels viennent de l'API SEC
 *                          `frames`, qui ne connaît que `us-gaap` »
 *
 * La phrase maison qui coiffait ces refus — « Cet émetteur est hors de la
 * couverture SEC : la ressource n'existe pas » — était donc **fausse sur cinq
 * familles sur treize**, et elle contredisait, deux lignes plus bas, le `detail`
 * qui disait explicitement que `/fundamentals/long` répond. Ce composant ne
 * nomme plus aucune cause : il dit que ce n'est pas un incident, puis il rend le
 * `detail` du serveur.
 *
 * Les accents graves du `detail` deviennent du `font-mono` : les mots sont
 * identiques au caractère près, seuls les délimiteurs deviennent du style.
 */
export default function CoverageRefusal({ view, title = null }) {
  if (!view) return null;
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      {title && <h3 className="text-sm font-semibold text-text-primary">{title}</h3>}
      <div className="flex items-start gap-2">
        <Lock size={13} strokeWidth={1.5} className="text-text-tertiary mt-0.5 shrink-0" />
        <div className="space-y-2 min-w-0">
          <p className="text-xs text-text-secondary leading-relaxed">{view.frame}</p>
          <p className="text-xs text-text-primary leading-relaxed">
            {view.segments.length > 0 ? (
              view.segments.map((segment, index) =>
                segment.code ? (
                  <code
                    key={index}
                    className="font-mono text-[11px] bg-bg px-1 py-0.5 rounded border border-border"
                  >
                    {segment.text}
                  </code>
                ) : (
                  <span key={index}>{segment.text}</span>
                )
              )
            ) : (
              <>{view.reason}</>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
