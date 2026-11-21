import { useLocation } from 'react-router-dom';
import { NAV, resolveLocation } from '../../navigation/manifest';

/**
 * L'adresse courante lue par le manifeste, avec les objets qu'elle désigne :
 * l'onglet, la liste de sous-onglets qui s'applique (ceux d'une fiche quand un
 * symbole est présent), le sous-onglet et la vue. `null` partout sur une
 * adresse inconnue : aucune barre n'allume rien qu'elle ne connaît pas.
 */
export function useShellLocation() {
  const { pathname } = useLocation();
  return shellLocation(pathname);
}

/** Version pure de `useShellLocation`, testable sans routeur. */
export function shellLocation(pathname) {
  const loc = resolveLocation(pathname);
  const tab = loc ? NAV.find((t) => t.key === loc.tab) : null;
  const subs = tab ? (loc.symbol ? tab.tickerSubs : tab.subs) : [];
  const sub = loc?.sub ? subs.find((s) => s.key === loc.sub) ?? null : null;
  const view = sub && loc.view ? (sub.views ?? []).find((v) => v.key === loc.view) ?? null : null;
  return { loc, tab, subs, sub, view, symbol: loc?.symbol ?? null };
}

/** Adresse d'un sous-onglet, en gardant le symbole d'une fiche. */
export function subPath(tab, sub, symbol) {
  return symbol ? `${tab.path}/${symbol}/${sub.key}` : `${tab.path}/${sub.key}`;
}

/** Adresse d'une vue d'un sous-onglet. */
export function viewPath(tab, sub, view, symbol) {
  return `${subPath(tab, sub, symbol)}/${view.key}`;
}

/** Adresse de la fiche d'un titre (sa Synthèse). */
export function tickerPath(symbol) {
  return `/actions/${encodeURIComponent(String(symbol).trim().toUpperCase())}/synthese`;
}
