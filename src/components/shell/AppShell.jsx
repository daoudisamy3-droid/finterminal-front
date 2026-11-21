import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { NAV, defaultPath } from '../../navigation/manifest';
import RouteFallback from '../layout/RouteFallback';
import StatusBar from './StatusBar';
import CommandLine from './CommandLine';
import MainTabs from './MainTabs';
import SubTabs from './SubTabs';
import ViewTabs from './ViewTabs';
import UniverseRail from './UniverseRail';

// Sous 900 px, le rail n'est pas monté : la largeur va à l'écran, et ses deux
// lectures ne partent pas.
const WIDE_QUERY = '(min-width: 900px)';

function useMediaQuery(query) {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

const isTyping = (el) =>
  !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/**
 * Ce qu'une frappe déclenche, en fonction pure (`null` : rien, la frappe suit
 * son cours). Aucune touche F1-F12 n'est prise.
 *  - Alt+1…Alt+9 : l'onglet de ce numéro, y compris depuis un champ (la saisie
 *    y reste). Lu sur la TOUCHE physique (`code`) : sur un clavier AZERTY, le
 *    chiffre est la touche majuscule de « & é " ' ( … ». AltGr (Ctrl+Alt sous
 *    Windows) est une frappe de caractère, pas un raccourci.
 *  - « / » : focus de la ligne de commande, SAUF dans un champ de saisie où le
 *    caractère doit s'écrire. Lu sur le caractère produit (`key`) : sur un
 *    clavier AZERTY « / » est Maj+« : ».
 */
export function shortcutFor(event) {
  const altGr = event.getModifierState?.('AltGraph') === true || (event.ctrlKey && event.altKey);
  if (event.altKey && !altGr && !event.metaKey) {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(event.code ?? '');
    const tab = m ? NAV.find((t) => t.num === Number(m[1])) : null;
    if (tab) return { type: 'tab', path: defaultPath(tab.key) };
  }
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(event.target)) {
    return { type: 'focus' };
  }
  return null;
}

/**
 * Coquille du terminal (F1-d, portée de la tâche 6 du labo), de haut en bas :
 * barre d'état, ligne de commande, onglets 1 à 9, sous-onglets, vues ; puis le
 * rail UNIVERS (masqué sous 900 px) à côté de l'écran courant. Elle remplace
 * la barre latérale et la barre du haut que chaque page répétait : les écrans
 * ne portent plus aucun décor, ils rendent leur contenu et la coquille défile.
 */
export default function AppShell() {
  const commandRef = useRef(null);
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);

  useEffect(() => {
    const onKeyDown = (event) => {
      const action = shortcutFor(event);
      if (!action) return;
      event.preventDefault();
      if (action.type === 'tab') navigate(action.path);
      else commandRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return (
    <div data-testid="app-shell" className="flex h-screen flex-col overflow-hidden bg-bg text-text-primary">
      <header className="shrink-0">
        <StatusBar />
        <CommandLine ref={commandRef} />
        <MainTabs />
        <SubTabs />
        <ViewTabs />
      </header>

      <div className="flex min-h-0 flex-1">
        {wide && (
          <div className="w-[14%] min-w-[150px] max-w-[260px] shrink-0">
            <UniverseRail />
          </div>
        )}
        <main id="contenu" className="h-full min-w-0 flex-1 overflow-y-auto scroll-smooth">
          {/* L'attente d'un écran chargé à la demande (F16) reste dans la zone de
              contenu : la coquille ne clignote pas. */}
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
