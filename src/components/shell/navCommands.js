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
 * L'UNIQUE dérivation des commandes de navigation depuis le manifeste. Chaque
 * entrée porte `label` (ce qu'on affiche, « MACRO › Taux »), `command` (la
 * forme exacte qu'on peut taper, « MACRO TAUX ») et `path`. Les sous-onglets de
 * la fiche ouverte s'ajoutent quand un symbole est donné (« RIO COURS »).
 */
export function navEntries(symbol = null) {
  const out = [];
  const add = (label, command, path) => out.push({ label, command: normalizeCommand(command), path });
  for (const tab of NAV) {
    add(`${tab.num} ${tab.label}`, tab.label, defaultPath(tab.key));
    for (const sub of tab.subs) add(`${tab.label} › ${sub.label}`, `${tab.label} ${sub.label}`, `${tab.path}/${sub.key}`);
    if (tab.ticker && symbol) {
      for (const sub of tab.tickerSubs) {
        add(`${symbol} › ${sub.label}`, `${symbol} ${sub.label}`, `${tab.path}/${symbol}/${sub.key}`);
      }
    }
  }
  return out;
}

/** Commande tapée en entier (« MACRO TAUX ») → son adresse, ou `null`. */
export function findCommand(query, symbol = null) {
  const needle = normalizeCommand(query);
  if (!needle) return null;
  return navEntries(symbol).find((e) => e.command === needle)?.path ?? null;
}
