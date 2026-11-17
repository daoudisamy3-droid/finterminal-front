// Lecture de `/ticker/{s}/news` (back #358, R46-2) — logique pure.
//
// Règles (mesures du back, `docs/phase0/actualites-hors-us-nom-long.md`) :
//  - la forme servie est PLATE (`url`, `site`, `publishedDate`, `text`) sur les
//    trois chemins — Finnhub, FMP et la recherche Yahoo. L'ancien lecteur ne
//    lisait que la forme imbriquée de yfinance (`content.clickThroughUrl`) :
//    sur la forme plate le lien sortait nul et tous les articles étaient
//    écartés (EOG en production le 2026-11-17 : 2 servis, 0 affiché) ;
//  - hors US, quand rien n'a répondu, la route cherche sur Yahoo par le nom :
//    `name_search` dit le nom envoyé et compte lus, rattachés, écartés ;
//    `attached_by` dit, par article, s'il est étiqueté à la cotation, titré au
//    nom, ou les deux — jamais de quoi il parle ;
//  - `empty_read` (200 vide de Yahoo) n'est pas une absence d'articles ;
//  - l'ordre servi est gardé, rien n'est trié.

import {
  ATTACHMENT_LABELS,
  NAME_FIELD_LABELS,
  NO_SOURCE_REASONS,
  RETRYABLE_REASONS,
  SOURCE_LABELS,
} from '../components/news/tickerNewsLabels.js';

const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/;

/**
 * « 2026-11-17T13:45:00+00:00 » → « 17/11/2026 13:45 UTC », tranché dans
 * l'ISO, jamais converti au fuseau du lecteur. Un autre décalage est écrit
 * tel que servi ; une autre forme est rendue telle quelle.
 */
export function publishedText(iso) {
  if (typeof iso !== 'string' || !iso) return null;
  const m = ISO_TIME.exec(iso);
  if (!m) return iso;
  const tz = m[6];
  const zone = !tz ? '' : tz === 'Z' || tz === '+00:00' ? ' UTC' : ` (${tz})`;
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}${zone}`;
}

function attachmentCode(by) {
  if (!by || typeof by !== 'object') return null;
  const tag = by.listing_tag === true;
  const name = by.name_in_title === true;
  if (tag && name) return 'both';
  if (tag) return 'tag';
  if (name) return 'name';
  return null;
}

function str(v) {
  return typeof v === 'string' && v.trim() ? v : null;
}

/** Un article servi → vue ; `null` s'il manque le titre ou le lien. */
export function articleView(item) {
  if (!item || typeof item !== 'object') return null;
  // Forme imbriquée de yfinance (`content`), gardée pour un corps ancien.
  const c = item.content && typeof item.content === 'object' ? item.content : null;
  const title = str(c ? c.title : item.title);
  const url = str(c ? c.clickThroughUrl?.url ?? c.canonicalUrl?.url : item.url ?? item.link);
  if (!title || !url) return null;
  const published = str(c ? c.pubDate ?? c.displayTime : item.publishedDate ?? item.date);
  const code = attachmentCode(item.attached_by);
  return {
    key: url,
    title,
    url,
    site: str(c ? c.provider?.displayName : item.site ?? item.publisher),
    summary: str(c ? c.summary : item.text),
    image: str(c ? null : item.image),
    published,
    publishedText: publishedText(published),
    attachment: code,
    attachmentLabel: code ? ATTACHMENT_LABELS[code] : null,
  };
}

function nameSearchView(ns) {
  if (!ns || typeof ns !== 'object') return null;
  return {
    query: ns.query ?? null,
    fieldCode: ns.name_field ?? null,
    // Un champ inconnu garde son nom servi.
    fieldLabel: NAME_FIELD_LABELS[ns.name_field] ?? ns.name_field ?? null,
    status: ns.status ?? null,
    read: ns.read ?? null,
    attached: ns.attached ?? null,
    discarded: ns.discarded ?? null,
  };
}

/**
 * Corps servi (enveloppe `{source, data, name_search, …}`, ou
 * `{unavailable, detail}` de `fetchTickerData`) → vue. `null` pendant le
 * chargement.
 */
export function tickerNewsView(body) {
  if (body == null) return null;
  if (body.unavailable === true) return { state: 'refused', detail: body.detail ?? null };
  if (typeof body !== 'object' || !Array.isArray(body.data)) return { state: 'malformed' };

  const source = body.source ?? null;
  const sourceLabel = SOURCE_LABELS[source] ?? source;
  const nameSearch = nameSearchView(body.name_search);

  if (source === 'none') {
    // Clé absente (corps d'avant #358) : `undefined`, gardé à part de `null`.
    const code = body.name_search_unavailable_reason;
    return {
      state: 'no_source',
      reasonCode: code ?? null,
      reasonText: code == null ? null : NO_SOURCE_REASONS[code] ?? null,
      retryable: RETRYABLE_REASONS.includes(code),
    };
  }

  const articles = body.data.map(articleView).filter(Boolean);
  const base = {
    source,
    sourceLabel,
    nameSearch,
    articles,
    served: body.data.length,
    // Servi sans titre ou sans lien : écarté ici, et compté.
    unreadable: body.data.length - articles.length,
    tagOnly: articles.filter((a) => a.attachment === 'tag').length,
  };

  if (nameSearch && nameSearch.status === 'empty_read') return { ...base, state: 'empty_read', retryable: true };
  if (nameSearch && nameSearch.status != null && nameSearch.status !== 'read') {
    return { ...base, state: 'unknown_status', statusCode: nameSearch.status };
  }
  if (body.data.length === 0) {
    return { ...base, state: nameSearch ? 'none_attached' : 'source_empty' };
  }
  return { ...base, state: 'content' };
}
