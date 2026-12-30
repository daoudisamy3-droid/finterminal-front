import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { NAV, defaultPath } from '../../navigation/manifest';
import RouteFallback from '../layout/RouteFallback';
import StatusBar from './StatusBar';
import CommandLine from './CommandLine';
import MainTabs from './MainTabs';
import SubTabs from './SubTabs';
import ViewTabs from './ViewTabs';
import ResizableRail from './ResizableRail';
import TickerTape from './TickerTape';
import { useShellLocation } from './useShellLocation';
import { readRailPrefs, writeRailPrefs } from './railWidth';
import { useUiStore } from '../../stores/uiStore';
import { pageShortcut } from './navCommands';

// La palette (cmdk + Radix Dialog) se charge à la première ouverture : le
// fichier d'entrée ne porte ni l'une ni l'autre.
const CommandPalette = lazy(() => import('./CommandPalette'));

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

// Le stockage peut être refusé par le navigateur (navigation privée) : le choix
// du rail vaut alors pour la session seulement.
const railStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

const isTyping = (el) =>
  !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/**
 * Ce qu'une frappe déclenche, en fonction pure (`null` : rien, la frappe suit
 * son cours). Aucune touche F1-F12 n'est prise.
 *  - Alt+1…Alt+9 : l'onglet de ce numéro, y compris depuis un champ (la saisie
 *    y reste). Lu sur la TOUCHE physique (`code`) : sur un clavier AZERTY, le
 *    chiffre est la touche majuscule de « & é " ' ( … ». AltGr (Ctrl+Alt sous
 *    Windows) est une frappe de caractère, pas un raccourci.
 *  - Ctrl+K (Cmd+K sur Mac) : la palette, y compris depuis un champ.
 *  - « / » : focus de la ligne de commande, SAUF dans un champ de saisie où le
 *    caractère doit s'écrire. Lu sur le caractère produit (`key`) : sur un
 *    clavier AZERTY « / » est Maj+« : ».
 *  - « [ » : replie ou déplie le rail, hors d'un champ. Sur un clavier AZERTY
 *    « [ » est AltGr+5 : AltGr est donc admis ici, et seulement ici.
 */
export function shortcutFor(event) {
  const altGr = event.getModifierState?.('AltGraph') === true || (event.ctrlKey && event.altKey);
  if (event.altKey && !altGr && !event.metaKey) {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(event.code ?? '');
    const tab = m ? NAV.find((t) => t.num === Number(m[1])) : null;
    if (tab) return { type: 'tab', path: defaultPath(tab.key) };
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !altGr && String(event.key ?? '').toLowerCase() === 'k') {
    return { type: 'palette' };
  }
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(event.target)) {
    return { type: 'focus' };
  }
  if (event.key === '[' && !event.metaKey && (altGr || (!event.ctrlKey && !event.altKey)) && !isTyping(event.target)) {
    return { type: 'rail' };
  }
  return null;
}

/**
 * Coquille du terminal (F1-d, portée de la tâche 6 du labo ; palette et rail
 * réglable en F1-d2), de haut en bas : barre d'état, ligne de commande, onglets
 * 1 à 9, sous-onglets, vues ; puis le rail UNIVERS (masqué sous 900 px, largeur
 * réglable et mémorisée, repliable) à côté de l'écran courant. Les écrans ne
 * portent aucun décor : ils rendent leur contenu et la coquille défile.
 */
export default function AppShell() {
  const commandRef = useRef(null);
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  // Second niveau de la palette : l'onglet ouvert par Ctrl+S / P / M, dont elle liste les sous-onglets.
  const [paletteLevel, setPaletteLevel] = useState(null);
  const [rail, setRail] = useState(() => readRailPrefs(railStorage(), typeof window !== 'undefined' ? window.innerWidth : null));
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // F3-f : chaque fiche ouverte entre dans les récents, rail visible ou non.
  const { symbol } = useShellLocation();
  const pushRecent = useUiStore((s) => s.pushRecent);
  useEffect(() => {
    if (symbol) pushRecent(symbol);
  }, [symbol, pushRecent]);

  useEffect(() => {
    writeRailPrefs(railStorage(), rail);
  }, [rail]);

  useEffect(() => {
    if (!paletteOpen) setPaletteLevel(null);
  }, [paletteOpen]);

  useEffect(() => {
    const onKeyDown = (event) => {
      // Palette ouverte (dès Ctrl+K, même avant que son module soit chargé) :
      // Ctrl+S / P / M ouvrent la page, sans enregistrer ni imprimer. Fermée,
      // ces touches restent celles du navigateur.
      const page = paletteOpen ? pageShortcut(event) : null;
      if (page) {
        event.preventDefault();
        navigate(page.path);
        setPaletteLevel(page.tab);
        return;
      }
      const action = shortcutFor(event);
      if (!action) return;
      if (action.type === 'rail' && !wide) return; // rail masqué : la touche suit son cours
      event.preventDefault();
      if (action.type === 'tab') {
        setPaletteOpen(false);
        navigate(action.path);
      } else if (action.type === 'palette') {
        setPaletteLoaded(true);
        setPaletteOpen((open) => !open);
      } else if (action.type === 'rail') {
        setRail((r) => ({ ...r, collapsed: !r.collapsed }));
      } else commandRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, wide, paletteOpen]);

  return (
    <div data-testid="app-shell" className="flex h-screen flex-col overflow-hidden bg-bg text-text-primary">
      <header className="shrink-0">
        <StatusBar />
        {/* Le bandeau (F3-e) occupe la droite de la ligne de commande ; sous
            900 px il n'est pas monté et ses trois lectures ne partent pas. */}
        <div className="flex">
          <div className="min-w-0 flex-1">
            <CommandLine ref={commandRef} />
          </div>
          {wide && (
            <div className="min-w-0 flex-1">
              <TickerTape />
            </div>
          )}
        </div>
        <MainTabs />
        <SubTabs />
        <ViewTabs />
      </header>

      <div className="flex min-h-0 flex-1">
        {wide && (
          <ResizableRail
            width={rail.width}
            collapsed={rail.collapsed}
            onResize={(width) => width !== null && setRail((r) => ({ ...r, width }))}
            onToggle={() => setRail((r) => ({ ...r, collapsed: !r.collapsed }))}
          />
        )}
        <main id="contenu" className="h-full min-w-0 flex-1 overflow-y-auto scroll-smooth">
          {/* L'attente d'un écran chargé à la demande (F16) reste dans la zone de
              contenu : la coquille ne clignote pas. */}
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {paletteLoaded && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            level={paletteLevel}
            onLevelChange={setPaletteLevel}
          />
        </Suspense>
      )}
    </div>
  );
}
