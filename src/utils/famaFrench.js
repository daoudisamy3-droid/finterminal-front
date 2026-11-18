// Classement Fama-French à 48 industries dans le Screener (R62-2).
//
// Le back (`#387`) range chaque code SIC dans une industrie par la table
// publiée de K. R. French et sert, par ligne, `ff48` (code court) et
// `ff48_number` ; les libellés et les effectifs vivent UNE fois dans
// `/screener/options` (`ff48_industries`), avec la source et le copyright
// (`ff48_source`). Ce module ne range rien lui-même : il ne lit que ce qui est
// servi, et dit pourquoi une ligne n'a pas d'industrie.

import { formatNumber } from './format.js';
import { FF48_REASONS } from '../components/screener/famaFrenchLabels.js';

/** Le serveur sert-il le classement ? (clé présente = route après `#387`) */
export function ff48Served(options) {
  return Array.isArray(options?.ff48_industries);
}

/**
 * Les industries proposées au filtre, dans l'ORDRE SERVI (celui de la
 * source, par numéro). Une entrée sans code ou sans effectif numérique est
 * écartée : elle ne peut ni s'envoyer ni s'afficher juste.
 */
export function ff48Industries(options) {
  if (!ff48Served(options)) return [];
  return options.ff48_industries.filter(
    (entry) =>
      entry &&
      typeof entry.code === 'string' &&
      entry.code !== '' &&
      typeof entry.count === 'number' &&
      Number.isFinite(entry.count)
  );
}

/** Libellé d'une option : libellé publié, effectif de toute la base. */
export function ff48OptionLabel(entry) {
  const label = typeof entry.label === 'string' && entry.label ? entry.label : entry.code;
  return `${label} (${formatNumber(entry.count, 0)})`;
}

/** Date ISO servie → « JJ/MM/AAAA », tranchée dans la chaîne, sans fuseau. */
function isoDay(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

/**
 * La citation de la source, telle que servie. `null` si le bloc manque :
 * aucune source n'est écrite à la place du serveur. Un lien qui n'est pas en
 * `https://` n'est pas rendu cliquable.
 */
export function ff48SourceView(source) {
  if (!source || typeof source !== 'object') return null;
  const name = typeof source.name === 'string' ? source.name : null;
  if (!name) return null;
  const url = typeof source.url === 'string' && /^https:\/\//.test(source.url) ? source.url : null;
  return {
    name,
    url,
    copyright: typeof source.copyright === 'string' ? source.copyright : null,
    readOn: isoDay(source.read_on),
  };
}

/**
 * La cellule « Industrie FF48 » d'une ligne du screener.
 *
 * Quatre états : `classified` (libellé publié, lu dans la liste servie par
 * son CODE — jamais par le secteur de la ligne), `unclassified` (un code SIC
 * existe mais n'entre dans aucune industrie nommée, fourre-tout compris),
 * `no_sic` (aucun code à ranger), `not_served` (champ absent : serveur
 * d'avant `#387`). Un code servi absent de la liste garde son code brut.
 */
export function ff48CellView(item, industries = []) {
  if (!item || !('ff48' in item)) {
    return { state: 'not_served', text: '—', title: FF48_REASONS.not_served };
  }
  if (typeof item.ff48 === 'string' && item.ff48 !== '') {
    const entry = industries.find((e) => e.code === item.ff48) ?? null;
    const number = item.ff48_number ?? entry?.number ?? null;
    return {
      state: 'classified',
      text: entry?.label ?? item.ff48,
      title:
        `Fama-French ${number !== null ? `n° ${number} · ` : ''}code ${item.ff48}` +
        (item.sic !== null && item.sic !== undefined ? ` · SIC ${item.sic}` : ''),
    };
  }
  if (item.sic === null || item.sic === undefined) {
    return { state: 'no_sic', text: '—', title: FF48_REASONS.no_sic };
  }
  return {
    state: 'unclassified',
    text: '—',
    title: `SIC ${item.sic} : ${FF48_REASONS.unclassified}`,
  };
}
