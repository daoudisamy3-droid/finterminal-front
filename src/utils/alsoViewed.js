// Lecture de `/ticker/{s}/also-viewed` (back #345, R37-2) — logique pure.
//
// Règles (mesures du back, `docs/phase0/pairs-alternatifs.md`) :
//  - les lignes gardent l'ORDRE SERVI, qui est le rang de Yahoo ; rien n'est
//    trié ni filtré ici ;
//  - `in_universe: false` → les champs `null` restent absents, nommés une fois,
//    jamais remplacés par une nature devinée ;
//  - le 404 `data_unavailable` (symbole inconnu de Yahoo) et la liste vide
//    d'un titre connu (`no_recommendation`) sont deux états distincts ;
//  - l'heure de lecture est tranchée dans l'ISO servi (UTC), jamais convertie
//    vers le fuseau du lecteur.

import { SECTOR_LABELS } from '../components/portfolio/labels.js';
import {
  ALSO_VIEWED_REASONS,
  RANKING_LABELS,
  SOURCE_KIND_LABELS,
} from '../components/valuation/alsoViewedLabels.js';

const ISO_UTC = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?Z$/;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** « 2026-11-17T12:29:06Z » → « 17/11/2026 12:29 UTC » ; autre forme → servie telle quelle. */
export function readAtText(iso) {
  if (typeof iso !== 'string' || !iso) return null;
  const m = ISO_UTC.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]} UTC` : iso;
}

/** « 2026-08-02 » → « 02/08/2026 » ; autre forme → servie telle quelle. */
export function dayText(iso) {
  if (typeof iso !== 'string' || !iso) return null;
  const m = ISO_DAY.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

function rowView(r) {
  const inUniverse = r.in_universe === true;
  return {
    rank: r.rank ?? null,
    symbol: r.symbol,
    inUniverse,
    name: inUniverse ? r.name ?? null : null,
    // Un secteur inattendu se VOIT sous son nom servi plutôt que de disparaître.
    sector: inUniverse && r.sector ? SECTOR_LABELS[r.sector] ?? r.sector : null,
    // Les industries ne sont pas traduites : aucune traduction mesurée (même
    // règle que la présélection mondiale du screener).
    industry: inUniverse ? r.industry ?? null : null,
    country: inUniverse ? r.country ?? null : null,
  };
}

/**
 * Corps servi (ou `{unknown, detail}` de `fetchTickerAlsoViewed`) → vue.
 * `null` pendant le chargement.
 */
export function alsoViewedView(body) {
  if (body == null) return null;
  if (body.unknown === true) return { state: 'unknown', detail: body.detail ?? null };
  if (!Array.isArray(body.data)) return { state: 'malformed' };

  const common = {
    label: body.label ?? null,
    readAt: readAtText(body.read_at),
    readAtIso: body.read_at ?? null,
    sourceKindCode: body.source_kind ?? null,
    sourceKindText: SOURCE_KIND_LABELS[body.source_kind] ?? null,
    rankingCode: body.ranking ?? null,
    rankingText: RANKING_LABELS[body.ranking] ?? null,
  };

  if (body.data.length === 0) {
    return {
      ...common,
      state: 'empty',
      reasonCode: body.reason ?? null,
      reasonText: ALSO_VIEWED_REASONS[body.reason] ?? null,
    };
  }

  const rows = body.data.map(rowView);
  return {
    ...common,
    state: 'content',
    rows,
    outsideCount: rows.filter((r) => !r.inUniverse).length,
    universeSource: body.universe_source ?? null,
    universeDate: dayText(body.universe_snapshot_date),
  };
}
