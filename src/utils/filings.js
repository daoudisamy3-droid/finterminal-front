/**
 * Dépôts SEC — vues PURES de `/filings` et `/filings/search`.
 *
 * ## `/filings` est l'index `submissions` BRUT de la SEC
 *
 * Le back le relaie sans le remettre en forme (c'est l'une des quatre familles
 * EDGAR qui échappent à l'invariant FMP). `filings.recent` y est en COLONNES :
 * un tableau par champ, alignés par indice. Ce module les remet en lignes.
 *
 * **Le volume est le piège.** Mesuré en production le 2026-09-16 :
 *
 * | titre | taille | lignes `recent` | dont |
 * |---|---:|---:|---|
 * | AAPL | 164 Ko | 1 000 | archives antérieures : 1 page, 1 247 dépôts |
 * | JPM | **4,6 Mo** | **26 150** | 22 718 prospectus `424B2`, 70 pages d'archives |
 *
 * Aucun paramètre ne borne la réponse côté back : le téléchargement est ce
 * qu'il est. Ce que le front maîtrise, c'est le RENDU — jamais plus d'une page
 * à l'écran, et un filtre par formulaire, sans lequel les 10-K de JPM seraient
 * noyés sous 22 718 prospectus.
 *
 * Les pages d'archives (`filings.files`) ne sont PAS téléchargées : elles sont
 * annoncées, avec leur nombre de dépôts et leur période, pour que la liste ne
 * se fasse pas passer pour l'historique complet.
 *
 * ## `/filings/search` est l'index plein texte d'EDGAR
 *
 * Réponse de type Elasticsearch (`hits.total`, `hits.hits[]._source`),
 * plafonnée à 100 résultats par la SEC. L'ordre servi est celui de la
 * PERTINENCE : il est conservé tel quel, et l'écran le dit.
 *
 * ## Hors couverture
 *
 * Un titre non US rend 404 `out_of_coverage`, que `fetchTickerData` traduit en
 * `{unavailable: true, detail}`. Les deux vues le laissent PASSER, pour que le
 * composant affiche la phrase du back et non une panne générique.
 *
 * Vérifié par `scripts/check-shown-routes.mjs`.
 */

import { formatNumber } from './format.js';
import { filterView } from './filingsFiltre.js';

export const FILINGS_PAGE_SIZE = 25;
export const SEARCH_PAGE_SIZE = 20;
export const ALL_FORMS = '__all__';

const EDGAR_ARCHIVES = 'https://www.sec.gov/Archives/edgar/data';

/** `0000320193` → `320193` : la forme que prend le chemin des archives. */
export function cikForPath(cik) {
  if (cik === null || cik === undefined) return null;
  const digits = String(cik).replace(/\D/g, '').replace(/^0+/, '');
  return digits || null;
}

/**
 * Le lien EDGAR d'un dépôt. Document principal quand il est connu, page
 * d'index du dépôt sinon — jamais un lien deviné vers un fichier qui
 * n'existerait pas.
 */
export function edgarFilingUrl(cik, accession, document) {
  const path = cikForPath(cik);
  if (!path || !accession) return null;
  const compact = String(accession).replace(/-/g, '');
  const base = `${EDGAR_ARCHIVES}/${path}/${compact}`;
  return document
    ? `${base}/${document}`
    : `${base}/${accession}-index.htm`;
}

/** `"2.02,9.01"` → `["2.02", "9.01"]`. Les rubriques d'un 8-K, servies brutes. */
function splitItems(value) {
  if (!value || typeof value !== 'string') return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Remet en lignes les colonnes de `filings.recent`. */
export function submissionsRows(data) {
  const recent = data?.filings?.recent;
  if (!recent || !Array.isArray(recent.accessionNumber)) return [];
  const cik = data.cik ?? null;
  const at = (field, i) => {
    const col = recent[field];
    return Array.isArray(col) && i < col.length ? col[i] : null;
  };

  const rows = [];
  for (let i = 0; i < recent.accessionNumber.length; i += 1) {
    const accession = at('accessionNumber', i);
    if (!accession) continue;
    const document = at('primaryDocument', i) || null;
    rows.push({
      accession,
      form: at('form', i) || null,
      filingDate: at('filingDate', i) || null,
      reportDate: at('reportDate', i) || null,
      acceptedAt: at('acceptanceDateTime', i) || null,
      // Description SEC du document principal — souvent vide ou égale au
      // formulaire. Servie telle quelle, jamais complétée.
      description: at('primaryDocDescription', i) || null,
      items: splitItems(at('items', i)),
      url: edgarFilingUrl(cik, accession, document),
    });
  }
  return rows;
}

/**
 * Plus récent d'abord : date de dépôt, puis heure d'acceptation (plusieurs
 * dépôts le même jour). Comparaison de chaînes ISO, sans passage par un fuseau.
 */
export function sortFilings(rows) {
  const key = (r) => `${r.filingDate ?? ''}|${r.acceptedAt ?? ''}`;
  return [...rows].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka === kb) return 0;
    return ka < kb ? 1 : -1;
  });
}

/** Les formulaires présents, le plus fréquent d'abord, puis par nom. */
export function formOptions(rows) {
  const counts = new Map();
  for (const r of rows) {
    if (!r.form) continue;
    counts.set(r.form, (counts.get(r.form) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([form, count]) => ({ form, count }))
    .sort((a, b) => b.count - a.count || a.form.localeCompare(b.form));
}

export function filterByForm(rows, form) {
  if (!form || form === ALL_FORMS) return rows;
  return rows.filter((r) => r.form === form);
}

/**
 * Une page. L'`offset` est RAMENÉ dans les bornes : changer de filtre en page
 * 40 ne doit pas laisser une page vide à l'écran.
 */
export function paginate(items, offset, limit) {
  const total = items.length;
  const size = Math.max(1, limit);
  const lastOffset = total === 0 ? 0 : Math.floor((total - 1) / size) * size;
  const safe = Math.min(Math.max(0, Math.floor(offset / size) * size || 0), lastOffset);
  return {
    items: items.slice(safe, safe + size),
    offset: safe,
    limit: size,
    total,
  };
}

/** Les pages d'archives non téléchargées, résumées. */
export function olderArchives(data) {
  const files = data?.filings?.files;
  if (!Array.isArray(files) || files.length === 0) return null;
  let count = 0;
  let from = null;
  let to = null;
  for (const f of files) {
    count += f.filingCount ?? 0;
    if (f.filingFrom && (!from || f.filingFrom < from)) from = f.filingFrom;
    if (f.filingTo && (!to || f.filingTo > to)) to = f.filingTo;
  }
  return { pages: files.length, count, from, to };
}

export function filingsView(response) {
  if (response?.unavailable) {
    return { state: 'unavailable', detail: response.detail ?? null };
  }
  const data = response?.data;
  if (!data || typeof data !== 'object') return { state: 'failed' };

  const rows = sortFilings(submissionsRows(data));
  return {
    state: rows.length === 0 ? 'empty' : 'ready',
    source: response.source ?? null,
    company: data.name ?? null,
    cik: data.cik ?? null,
    rows,
    total: rows.length,
    forms: formOptions(rows),
    // Bornes de la liste servie (après tri : premier = plus récent).
    newest: rows[0]?.filingDate ?? null,
    oldest: rows[rows.length - 1]?.filingDate ?? null,
    archives: olderArchives(data),
  };
}

// --- Recherche plein texte ---------------------------------------------------

export function searchHitRow(hit) {
  const src = hit?._source ?? {};
  const [idAccession, fileName] = String(hit?._id ?? '').split(':');
  const accession = src.adsh || idAccession || null;
  const cik = Array.isArray(src.ciks) && src.ciks.length ? src.ciks[0] : null;
  return {
    id: hit?._id ?? accession,
    accession,
    form: src.form || src.file_type || null,
    // Le type du FICHIER trouvé : une pièce jointe d'un 8-K porte `EX-99.1`.
    fileType: src.file_type && src.file_type !== src.form ? src.file_type : null,
    fileDate: src.file_date || null,
    periodEnding: src.period_ending || null,
    description: src.file_description || null,
    names: Array.isArray(src.display_names) ? src.display_names : [],
    // Rubriques d'un 8-K, servies par EDGAR (les mêmes que l'index `submissions`,
    // mesuré par R19-0 : 284 dépôts sur 284). Absentes hors 8-K : liste vide.
    items: Array.isArray(src.items) ? src.items : [],
    url: edgarFilingUrl(cik, accession, fileName || null),
  };
}

export function searchView(response) {
  if (response?.unavailable) {
    return { state: 'unavailable', detail: response.detail ?? null };
  }
  const hits = response?.data?.hits;
  if (!hits || !Array.isArray(hits.hits)) return { state: 'failed' };

  const rows = hits.hits.map(searchHitRow);
  const totalValue = hits.total?.value ?? rows.length;
  const relation = hits.total?.relation ?? 'eq';
  return {
    state: rows.length === 0 ? 'empty' : 'ready',
    source: response.source ?? null,
    rows,
    returned: rows.length,
    total: totalValue,
    // `gte` : Elasticsearch a cessé de compter, le total est un plancher.
    totalIsFloor: relation === 'gte',
    truncated: totalValue > rows.length,
    // R19-2 : le bloc `filter` des recherches bornées ; `null` pour la phrase seule.
    filter: filterView(response.data.filter),
  };
}

export function searchTotalLabel(view) {
  if (!view || (view.state !== 'ready' && view.state !== 'empty')) return null;
  if (view.total === 0) return 'Aucun document ne correspond';
  const total = `${view.totalIsFloor ? 'plus de ' : ''}${formatNumber(view.total, 0)}`;
  const plural = view.total > 1 ? 's' : '';
  if (!view.truncated) return `${total} document${plural} trouvé${plural}`;
  return `${total} document${plural} trouvé${plural} — les ${formatNumber(view.returned, 0)} plus pertinents sont affichés`;
}

/** Les libellés de sources de cette famille. Clé inconnue → `null`. */
export const FILINGS_SOURCES = { edgar: 'SEC EDGAR' };

export function filingsSourceLabel(source) {
  if (!source) return null;
  return FILINGS_SOURCES[source] ?? null;
}
