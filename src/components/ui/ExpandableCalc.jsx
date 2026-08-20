import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

/**
 * Dépliage « montre-moi le calcul ».
 *
 * Le front ne calcule rien : les `terms` sont les champs servis par l'API, et
 * `formula` / `result` ne font que les remettre dans l'ordre de l'opération pour
 * qu'un lecteur puisse la refaire à la main. Un chiffre qu'on ne peut pas
 * recomposer est un chiffre qu'il faut croire sur parole.
 *
 * Patron de dépliage repris de `governance/CompensationSection`.
 */
export default function ExpandableCalc({ label = 'Détail du calcul', terms = [], formula, result }) {
  const [open, setOpen] = useState(false);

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
        <div className="mt-2 border border-border rounded-card bg-bg p-3 space-y-2">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
            {terms.map((term) => (
              <div key={term.label} className="contents">
                <dt
                  className="text-xxs text-text-tertiary font-sans truncate"
                  title={term.hint || undefined}
                >
                  {term.label}
                </dt>
                <dd className="text-xxs text-text-primary font-mono font-tabular text-right">
                  {term.value}
                </dd>
              </div>
            ))}
          </dl>

          {formula && (
            <div className="border-t border-border pt-2 space-y-1">
              <div className="text-xxs text-text-secondary font-mono font-tabular break-all">
                {formula}
              </div>
              {result && (
                <div className="text-xxs text-text-primary font-mono font-tabular">
                  {result}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
