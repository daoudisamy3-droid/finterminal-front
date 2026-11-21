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
