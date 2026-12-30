import { NAV, defaultPath } from '../../navigation/manifest';

// Majuscules sans accents, « › », « > » et « · » ignorés, espaces simples :
// « Marchés › IPO » = « marches  ipo » = « MARCHES IPO ».
export const normalizeCommand = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[›>·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * L'UNIQUE dérivation des commandes de navigation depuis le manifeste,
 * partagée par la ligne de commande et la palette Ctrl+K. Chaque entrée porte
 * `id` (unique), `label` (ce qu'on affiche, « MACRO › Taux »), `command` (la
 * forme exacte qu'on peut taper, « MACRO TAUX »), `search` (ce sur quoi la
 * palette filtre : la commande, plus le numéro d'un onglet), `path` et `hint`.
 * Les sous-onglets de la fiche ouverte s'ajoutent quand un symbole est donné
 * (« RIO COURS »).
 */
export function navEntries(symbol = null) {
  const out = [];
  const add = (id, label, command, path, hint = null, extra = '') =>
    out.push({ id, label, command: normalizeCommand(command), search: normalizeCommand(`${extra} ${command}`), path, hint });
  for (const tab of NAV) {
    add(tab.key, `${tab.num} ${tab.label}`, tab.label, defaultPath(tab.key), 'onglet', String(tab.num));
    for (const sub of tab.subs) add(`${tab.key}/${sub.key}`, `${tab.label} › ${sub.label}`, `${tab.label} ${sub.label}`, `${tab.path}/${sub.key}`);
    if (tab.ticker && symbol) {
      for (const sub of tab.tickerSubs) {
        add(`${tab.key}/${symbol}/${sub.key}`, `${symbol} › ${sub.label}`, `${symbol} ${sub.label}`, `${tab.path}/${symbol}/${sub.key}`, 'fiche');
      }
    }
  }
  return out;
}

/** Filtre de la palette : chaque mot tapé doit apparaître dans l'entrée, dans n'importe quel ordre. */
export function matchEntries(entries, query) {
  const words = normalizeCommand(query).split(' ').filter(Boolean);
  if (words.length === 0) return entries;
  return entries.filter((e) => words.every((w) => e.search.includes(w)));
}

/** Commande tapée en entier (« MACRO TAUX ») → son adresse, ou `null`. */
export function findCommand(query, symbol = null) {
  const needle = normalizeCommand(query);
  if (!needle) return null;
  return navEntries(symbol).find((e) => e.command === needle)?.path ?? null;
}

/**
 * Raccourcis de page DANS la palette ouverte (Ctrl+K puis Ctrl+lettre, Ctrl
 * resté enfoncé ou rappuyé). Trois seulement, demandés le 30/12/2026 : Ctrl+A,
 * Ctrl+F, Ctrl+C… sont trop ancrés pour être pris, même palette ouverte.
 */
export const PAGE_SHORTCUTS = { s: 'screener', p: 'portefeuille', m: 'marches' };

/** La lettre du raccourci d'un onglet (« S » pour screener), ou `null`. */
export const shortcutLetter = (tabKey) =>
  Object.entries(PAGE_SHORTCUTS).find(([, key]) => key === tabKey)?.[0].toUpperCase() ?? null;

// 1 à 9 puis 0 : l'ordre des touches de la rangée du haut. Un onglet de plus de
// dix sous-onglets garde les suivants sans chiffre (filtre ou flèches).
const SUB_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

/**
 * Les sous-onglets d'un onglet, numérotés, lus dans le manifeste comme la barre
 * de sous-onglets : `{ id, num, label, path }`. Onglet inconnu → [].
 */
export function subEntries(tabKey) {
  const tab = NAV.find((t) => t.key === tabKey);
  if (!tab) return [];
  return tab.subs.map((sub, i) => ({
    id: `${tab.key}/${sub.key}`,
    num: SUB_DIGITS[i] ?? null,
    label: sub.label,
    path: `${tab.path}/${sub.key}`,
  }));
}

const isAltGr = (event) => event.getModifierState?.('AltGraph') === true || (event.ctrlKey && event.altKey);

/**
 * Ctrl/Cmd + S, P, M (sans Alt, AltGr ni Maj) : `{ tab, path }` de la page, ou
 * `null`. Lu sur le caractère (`key`) : sur AZERTY, M n'est pas sur la touche
 * KeyM. Ne vaut que palette ouverte : c'est la coquille qui en décide, parce
 * qu'elle sait la palette ouverte dès Ctrl+K, avant que son module soit chargé.
 */
export function pageShortcut(event) {
  const key = String(event.key ?? '').toLowerCase();
  if (!(event.ctrlKey || event.metaKey) || event.altKey || isAltGr(event) || event.shiftKey) return null;
  const tab = PAGE_SHORTCUTS[key];
  return tab ? { tab, path: defaultPath(tab) } : null;
}

/**
 * Ce qu'une frappe fait au SECOND NIVEAU de la palette (`level` : l'onglet dont
 * les sous-onglets sont listés), en fonction pure (`null` : la frappe suit son
 * cours, vers le champ de recherche ; `query` est la saisie).
 *  - Un chiffre SANS modificateur (Ctrl+1…9 change d'onglet dans le
 *    navigateur) : le sous-onglet de ce numéro. Lu sur la touche physique
 *    (`code`) : sur AZERTY, le 1 non majuscule est « & ».
 *  - Retour arrière sur un champ vide : retour au premier niveau.
 */
export function paletteKey(event, level, query) {
  const altGr = isAltGr(event);
  if (!level) return null;
  if (!event.ctrlKey && !event.metaKey && !event.altKey && !altGr) {
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(event.code ?? '');
    if (m) {
      const sub = subEntries(level).find((s) => s.num === m[1]);
      return sub ? { type: 'sub', path: sub.path } : null;
    }
    if (event.key === 'Backspace' && !query) return { type: 'back' };
  }
  return null;
}
