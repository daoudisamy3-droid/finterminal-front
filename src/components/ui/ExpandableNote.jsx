import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

/**
 * Dépliage de TEXTE — des phrases, pas un calcul.
 *
 * Jumeau d'`ExpandableCalc`, et volontairement séparé de lui. `ExpandableCalc`
 * a un contrat net — « montre-moi le calcul », `terms` / `formula` / `result` —
 * et lui greffer une liste de phrases brouillerait les deux : un lecteur qui
 * ouvre « détail du calcul » attend des termes alignés à droite, pas un
 * paragraphe.
 *
 * Ce composant existe pour les `caveats` que le back sert : des réserves
 * rédigées, rendues VERBATIM. Les reformuler ferait diverger deux descriptions
 * du même compromis — même règle que `pricing.note` et `fx.approximation`
 * ailleurs sur cette page.
 *
 * `items` est numéroté quand il en porte plusieurs : les réserves du benchmark
 * sont citées par leur rang dans le reste de l'interface.
 */
export default function ExpandableNote({
  label,
  items = [],
  intro,
  outro,
  numbered = true,
  defaultOpen = false,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const entries = items.filter(Boolean);

  if (entries.length === 0 && !intro && !outro) return null;

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex items-center gap-1.5 text-xxs text-text-tertiary hover:text-text-secondary transition-colors font-sans"
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        {label}
      </button>

      {open && (
        <div className="mt-2 border border-border rounded-card bg-bg p-3 space-y-2 max-w-4xl">
          {intro && (
            <div className="text-xxs text-text-tertiary leading-relaxed">{intro}</div>
          )}

          {entries.length > 0 &&
            (numbered ? (
              <ol className="space-y-1.5 list-none">
                {entries.map((item, index) => (
                  <li
                    key={item}
                    className="text-xxs text-text-secondary leading-relaxed flex gap-2"
                  >
                    <span className="text-text-tertiary font-mono font-tabular shrink-0">
                      {index + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="space-y-1.5">
                {entries.map((item) => (
                  <p key={item} className="text-xxs text-text-secondary leading-relaxed">
                    {item}
                  </p>
                ))}
              </div>
            ))}

          {outro && (
            <div className="text-xxs text-text-tertiary leading-relaxed border-t border-border pt-2">
              {outro}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
