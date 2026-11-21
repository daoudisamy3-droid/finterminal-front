import { useEffect, useState } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { MACRO_SECTIONS } from './extendedLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Navigation interne de la page Macro — DES ANCRES, PAS DES SOUS-ONGLETS.
 *
 * `SubTabNav` de la page Marchés (retirée en F1-f) a été pris comme modèle de STYLE (même barre,
 * même soulignement ambre, mêmes tokens) mais pas de MÉCANIQUE, et c'est un
 * arbitrage, pas un oubli :
 *
 * - des sous-onglets ne montent qu'une section à la fois, donc UNE requête au
 *   lieu de deux ou trois — meilleur pour le réseau, mais ils suppriment la
 *   lecture continue qui est tout l'intérêt d'une page macro : on compare la
 *   courbe des taux aux taux réels et au crédit d'un coup d'œil, pas en
 *   cliquant trois fois ;
 * - le chargement au défilement rend le gain réseau des onglets marginal : une
 *   section non atteinte ne coûte rien de toute façon.
 *
 * Donc : une barre collante qui déplace la vue, la section active suivie par
 * `IntersectionObserver`, et le défilement natif (`scroll-behavior: smooth`
 * est déjà posé sur la page). Les liens sont de vrais `<a href="#...">` —
 * copiables, ouvrables dans un nouvel onglet, et fonctionnels sans JavaScript
 * d'ancrage.
 *
 * LES LIBELLÉS SONT COURTS À TOUTES LES LARGEURS, et c'est une mesure qui l'a
 * décidé, pas un goût. La première version basculait sur les libellés longs
 * au-dessus de 1 280 px ; à 1 600 px de fenêtre les douze entrées longues
 * débordaient encore (« Positionnement » coupé, une barre de défilement
 * horizontale sous une page qui a toute la place). Le conteneur de la page est
 * borné à `max-w-7xl`, donc élargir la fenêtre ne donne rien à la barre. Les
 * douze libellés courts tiennent sans défilement dès 1 024 px ; le libellé
 * complet reste en `title` et en `aria-label`, donc rien n'est perdu.
 *
 * À 640 et 400 px la barre défile horizontalement plutôt que de passer à la
 * ligne sur trois rangs, ce qui repousserait le contenu sous la ligne de
 * flottaison.
 */
export default function MacroNav() {
  const [active, setActive] = useState(MACRO_SECTIONS[0]?.id ?? null);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const nodes = MACRO_SECTIONS.map((section) => document.getElementById(section.id)).filter(Boolean);
    if (!nodes.length) return undefined;

    // Le seuil est haut dans la fenêtre : la section « active » est celle qu'on
    // lit, c'est-à-dire celle qui occupe le haut de l'écran, pas celle qui
    // affleure en bas.
    const observer = new IntersectionObserver(
      (entries) => {
        const shown = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (shown.length) setActive(shown[0].target.id);
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="Sections de la page macro"
      className="sticky top-0 z-10 -mx-1 px-1 bg-bg"
      style={{
        borderBottom: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        fontFamily: SANS,
      }}
    >
      {/* `overflow-y: hidden` explicite : `overflow-x-auto` seul fait passer
          l'axe Y en `auto` aussi, et à 400 px de large la barre affichait une
          seconde glissière VERTICALE sur une liste d'une seule ligne. */}
      <ul
        className="flex items-center gap-0.5 overflow-x-auto"
        style={{ scrollbarWidth: 'thin', overflowY: 'hidden' }}
      >
        {MACRO_SECTIONS.map((section) => {
          const isActive = active === section.id;
          return (
            <li key={section.id} className="shrink-0">
              <a
                href={`#${section.id}`}
                aria-current={isActive ? 'true' : undefined}
                aria-label={section.label}
                title={section.label}
                className="relative flex h-9 items-center whitespace-nowrap transition-colors"
                style={{
                  padding: '0 10px',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? SEMANTIC_COLORS.textPrimary : SEMANTIC_COLORS.textSecondary,
                }}
              >
                {section.short}
                {isActive && (
                  <span
                    className="absolute left-0 right-0 -bottom-px h-0.5"
                    style={{ backgroundColor: SEMANTIC_COLORS.amber }}
                    aria-hidden="true"
                  />
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
