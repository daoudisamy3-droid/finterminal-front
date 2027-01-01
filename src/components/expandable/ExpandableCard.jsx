import { useState } from 'react';
import { Maximize2 } from 'lucide-react';

import ExpandedModal from './ExpandedModal';

/**
 * Un badge qu'on peut agrandir : une icône en haut à droite ouvre la vue plein
 * écran (`ExpandedModal`) avec ses sous-onglets. GÉNÉRIQUE : le badge est
 * `children`, les onglets viennent de l'appelant. Rien n'est monté ni lu tant
 * que la vue est fermée.
 *
 * Le bouton se pose en surimpression, en haut à droite ; `children` garde son
 * propre rendu et doit laisser ~28 px libres en haut à droite.
 */
export default function ExpandableCard({ title, subtitle = null, tabs, initialTab = null, children, className = '' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`relative ${className}`}>
      {children}
      <ExpandedModal
        open={open}
        onOpenChange={setOpen}
        title={title}
        subtitle={subtitle}
        tabs={tabs}
        initialTab={initialTab}
        trigger={
          <button
            type="button"
            aria-label={`Agrandir « ${title} »`}
            title="Agrandir"
            className="absolute top-2 right-2 p-1 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        }
      />
    </div>
  );
}
