import { useMemo } from 'react';

import { useMarketColors } from '../markets/colors';
import { useMacroExtendedGroup } from '../../hooks/useMacroExtended';
import { groupView } from '../../utils/macroExtended';
import { SECTION_INDICATORS } from './extendedLabels';
import IndicatorTile from './IndicatorTile';
import SectionShell, { BackNote, SectionFooter } from './SectionShell';

/**
 * Section générique adossée à UN groupe de `/macro/us/extended`.
 *
 * Elle porte les sections Taux réels, Crédit, Cycle, Stress financier et
 * Matières premières. La Courbe et la Liquidité ont leur composant propre :
 * la première ajoute un graphique de courbe, la seconde une valeur de tête
 * dans une autre unité — deux besoins qu'une grille de tuiles ne couvre pas.
 *
 * `visible` vient de `LazySection` et commande `enabled` du hook : hors de
 * l'écran, AUCUNE requête n'est émise.
 */
export default function ExtendedGroupSection({ id, group, title, hint, visible, columns }) {
  const C = useMarketColors();
  const query = useMacroExtendedGroup(group, { enabled: visible });
  const keys = SECTION_INDICATORS[id];
  const view = useMemo(() => (query.data ? groupView(query.data, group, keys) : null), [query.data, group, keys]);

  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
      : columns === 4
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5';

  return (
    <SectionShell id={id} title={title} hint={hint} visible={visible} query={query} view={view} skeletonHeight={240}>
      {view && (
        <>
          {/* `partial` est ANNONCÉ, jamais substitué au contenu : une série en
              panne chez FRED ne doit pas cacher les onze autres. */}
          {view.status === 'partial' && (
            <div className="mb-2.5 text-[11px]" style={{ color: C.amber }}>
              {view.statusLabel}
              {view.missingCount > 0 && ` ${view.missingCount} indicateur${view.missingCount > 1 ? 's' : ''} sans valeur.`}
            </div>
          )}

          <div className={gridClass}>
            {view.indicators.map((indicator) => (
              <IndicatorTile key={indicator.key} indicator={indicator} />
            ))}
          </div>

          {view.notes.map((note) => (
            <BackNote key={note.text} note={note} />
          ))}

          <SectionFooter
            source={view.source}
            dateText={view.latestDate ? view.indicators.find((i) => i.date === view.latestDate)?.dateText : null}
            cached={view.cached}
            extra={`${view.indicators.length} série${view.indicators.length > 1 ? 's' : ''}`}
          />
        </>
      )}
    </SectionShell>
  );
}
