/**
 * Témoin trimestriel 10-Q (R2-3), à côté des trimestres Yahoo.
 *
 * Deux routes du back :
 *   - `/ticker/{s}/fundamentals/quarters` (back `#495`) : cinq postes lus dans
 *     les 10-Q de la SEC, chaque point avec sa fin, son tag us-gaap, son
 *     formulaire, son dépôt ; les trimestres sans valeur nommés avec leur raison ;
 *   - `/ticker/{s}/fundamentals?period=quarter` : les trimestres Yahoo, forme
 *     yfinance `{état: {ligne: {date: valeur}}}`.
 *
 * Ce module ne calcule RIEN sur les montants : aucune somme (le quatrième
 * trimestre n'est dans aucun 10-Q, donc aucun douze-mois ne se forme ici),
 * aucun écart, aucun verdict. Il apparie deux colonnes par date de fin et
 * traduit les raisons servies. Vérifié par `npm run check:quarters-10q`.
 */

import { refusalView } from './nonUsCoverage.js';
import { currencySymbol, formatLargeNumber, formatNumber } from './format.js';
import {
  CHECK_LABELS,
  NOT_MERGED_REASONS,
  QUARTER_CONCEPTS,
  REASON_LABELS,
  UNAVAILABLE_REASONS,
} from '../components/fundamentals/quarters10qLabels.js';
import {
  ABSENT_CELL_NOTE,
  absentIncomeLines,
  absentLineNote,
} from '../components/fundamentals/absentLinesLabels.js';

// Yahoo range un trimestre à une fin de mois, la société le clôt à une fin de
// semaine : le 23 mai de Kroger est au 30 avril. Mesuré le 2026-12-20 sur 16
// titres : la bonne colonne est à 25 jours au plus, la voisine à 66 au moins,
// et aucune valeur ne diffère sous 35 jours (F159 ; 3 jours avant, qui vidaient
// aussi la colonne d'Apple).
const SAME_QUARTER_MS = 35 * 24 * 60 * 60 * 1000;

/** « 2026-09-30 » ou « 2026-09-30 00:00:00 » → « 30/09/2026 », sans fuseau. */
export function isoDayLabel(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

function dayMs(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function amount(value, unit) {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  return formatLargeNumber(value, currencySymbol(unit) ?? '');
}

/**
 * Corps de `/fundamentals/quarters` → vue. `unavailable` (404
 * `out_of_coverage`, intercepté par `fetchTickerData`) passe AVANT tout : une
 * cotation non US n'est pas un incident.
 */
export function extractQuarters10q(response) {
  if (response?.unavailable) {
    return { unavailable: true, refusal: refusalView(response) };
  }
  const data = response?.data;
  if (!data || typeof data !== 'object') return null;
  return {
    unavailable: false,
    available: data.available === true,
    reason: data.reason ?? null,
    entityName: data.entity_name ?? null,
    cik: data.cik ?? null,
    taxonomy: data.taxonomy ?? null,
    currency: data.currency ?? null,
    depth: typeof data.depth === 'number' ? data.depth : null,
    cikSource: data.cik_source ?? null,
    concepts: data.concepts && typeof data.concepts === 'object' ? data.concepts : {},
  };
}

/** Phrase de l'émetteur non lisible (`available: false`), code inconnu tel quel. */
export function unavailableLine(view) {
  if (!view || view.available) return null;
  const known = UNAVAILABLE_REASONS[view.reason];
  const served = [view.taxonomy && `taxonomie ${view.taxonomy}`, view.currency && `devise ${view.currency}`]
    .filter(Boolean)
    .join(', ');
  const head = known ?? (view.reason ? `Raison servie : ${view.reason}.` : 'Aucune raison servie.');
  return served ? `${head} Déposé : ${served}.` : head;
}

/**
 * D'où viennent les points. `merged: true` (XOM : la holding de la table et
 * l'entité qui déposait avant elle) → chaque ligne porte son CIK, et la phrase
 * dit combien de trimestres communs se recoupent. `merged: false` sans raison
 * → aucune phrase : une seule entité, rien à dire de plus que son nom.
 */
export function provenanceView(view) {
  const src = view?.cikSource;
  if (!src) return { entityLine: entityLine(view), mergeLine: null, merged: false };
  if (src.merged === true) {
    const o = src.overlap ?? {};
    const both = `${src.entity_name ?? '—'} (CIK ${src.cik ?? '—'}) et ${src.reporting_entity_name ?? '—'} (CIK ${src.reporting_cik ?? '—'})`;
    const overlap =
      typeof o.quarters_compared === 'number'
        ? ` Sur les trimestres déposés par les deux, ${o.agreeing} sur ${o.quarters_compared} concordent.`
        : '';
    return {
      entityLine: entityLine(view),
      mergeLine: `Deux entités SEC pour ce ticker, fusionnées : ${both}. L'entité de la table garde chaque trimestre qu'elle dépose, l'autre comble l'historique ; chaque ligne dit son CIK.${overlap}`,
      merged: true,
    };
  }
  const why = src.not_merged_reason;
  return {
    entityLine: entityLine(view),
    mergeLine: why ? (NOT_MERGED_REASONS[why] ?? `Non fusionné : ${why}.`) : null,
    merged: false,
  };
}

function entityLine(view) {
  if (!view?.entityName && !view?.cik) return null;
  return `Déposé à la SEC par ${view.entityName ?? '—'}${view.cik ? ` (CIK ${view.cik})` : ''}.`;
}

/**
 * Index des trimestres Yahoo, par poste apparié puis par date de fin.
 * Seule la forme yfinance est lue : une autre source (FMP) n'a pas les lignes
 * appariées par R2-0b, et l'apparier à l'œil serait une décision de plus.
 */
export function yahooQuarterIndex(response) {
  if (!response || response.unavailable) return { served: false, reason: 'not_served' };
  const data = response.data;
  if (response.source !== 'yfinance' || !data || typeof data !== 'object' || Array.isArray(data)) {
    return { served: false, reason: 'other_source', source: response.source ?? null };
  }
  // F160 : les lignes du compte de résultat que le back nomme absentes chez
  // Yahoo (D236-3) ; `null` (back d'avant #1299) laisse les phrases d'avant.
  const absent = absentIncomeLines(response);
  const byConcept = {};
  for (const c of QUARTER_CONCEPTS) {
    const statement = c.yahooStatement === 'cashflow' ? data.cashflow : data.income;
    const line = statement && typeof statement === 'object' ? statement[c.yahooLine] : null;
    const named = c.yahooStatement === 'income' && Boolean(absent?.includes(c.yahooLine));
    byConcept[c.key] = {
      absentNote: named ? absentLineNote(c.yahooLine) : null,
      lineServed: Boolean(line && typeof line === 'object'),
      // Toutes les dates du cadre, même celles dont la case est vide : une case
      // vide n'est pas une date hors fenêtre.
      columns: Object.keys(statement && typeof statement === 'object' ? firstLine(statement) : {}),
      points: line && typeof line === 'object' ? Object.entries(line) : [],
    };
  }
  return { served: true, byConcept };
}

function firstLine(statement) {
  for (const v of Object.values(statement)) if (v && typeof v === 'object') return v;
  return {};
}

/** La date de `dates` la plus proche de `target`, `null` au-delà de la tolérance. */
function nearestDate(dates, target) {
  const t = dayMs(target);
  if (t === null) return null;
  let best = null;
  let gap = SAME_QUARTER_MS;
  for (const d of dates) {
    const ms = dayMs(d);
    if (ms !== null && Math.abs(ms - t) <= gap) {
      best = d;
      gap = Math.abs(ms - t);
    }
  }
  return best;
}

// `ends` : toutes les fins du poste. Une colonne ne sert que la fin dont elle
// est la plus proche, donc jamais deux trimestres.
function yahooCell(index, conceptKey, end, ends) {
  if (!index?.served) return { display: null, note: null, dateLabel: null };
  const c = index.byConcept[conceptKey];
  if (c?.absentNote) return { display: null, note: ABSENT_CELL_NOTE, dateLabel: null };
  if (!c?.lineServed) return { display: null, note: `ligne non servie par Yahoo`, dateLabel: null };
  const column = nearestDate([...c.columns, ...c.points.map(([d]) => d)], end);
  if (column === null || nearestDate(ends, column) !== end) {
    return { display: null, note: 'hors des trimestres servis par Yahoo', dateLabel: null };
  }
  const dateLabel = dayMs(column) === dayMs(end) ? null : isoDayLabel(column);
  const v = c.points.find(([d]) => dayMs(d) === dayMs(column))?.[1];
  if (typeof v === 'number' && !Number.isNaN(v)) return { display: v, note: null, dateLabel };
  return { display: null, note: 'case vide chez Yahoo pour ce trimestre', dateLabel };
}

/** « 16 semaines » pour un trimestre que le back dit long, `null` sinon. */
function durationLabel(point) {
  if (point.long_quarter !== true) return null;
  if (typeof point.days !== 'number') return 'trimestre long';
  return point.days % 7 === 0 ? `${point.days / 7} semaines` : `${point.days} jours`;
}

/** La phrase des trimestres longs, une fois pour tous les postes ; `null` sans eux. */
export function longQuarterLine(view) {
  const point = Object.values(view?.concepts ?? {})
    .flatMap((block) => block?.quarters ?? [])
    .find((p) => p.long_quarter === true);
  if (!point) return null;
  return `Les trimestres marqués « ${durationLabel(point)} » durent plus longtemps que les autres trimestres de cette société : leurs montants ne se comparent pas à ceux d'un trimestre de 12 semaines.`;
}

/** Phrase de recoupement d'un point déclaré. Les montants sont ceux SERVIS. */
export function checkLine(check, unit) {
  if (!check) return 'aucun neuf-mois de même début pour le recouper';
  const label = CHECK_LABELS[check.status] ?? `recoupement : ${check.status}`;
  const at = isoDayLabel(check.nine_months_end);
  if (check.status === 'concordant') return `${label} au ${at}`;
  return `${label} au ${at} : neuf mois ${amount(check.nine_months_value, unit) ?? '—'}, trois trimestres ${amount(check.quarters_sum, unit) ?? '—'}`;
}

/**
 * Les lignes d'un poste : une par fin de trimestre servie, dans l'ordre servi
 * (le plus récent d'abord). Jamais retriées, jamais additionnées.
 */
export function conceptRows(view, yahooIndex, conceptKey) {
  const block = view?.concepts?.[conceptKey];
  const unit = block?.unit ?? view?.currency ?? null;
  const merged = view?.cikSource?.merged === true;
  const ends = (block?.quarters ?? []).map((p) => p.end);
  return (block?.quarters ?? []).map((p) => {
    const reported = typeof p.value === 'number' && !Number.isNaN(p.value);
    const reason = reported ? null : (REASON_LABELS[p.reason] ?? (p.reason ? `Raison servie : ${p.reason}.` : 'Valeur non servie, sans raison.'));
    const filedLine = p.form || p.filed
      ? `${p.form ?? 'formulaire non servi'}${p.filed ? ` déposé le ${isoDayLabel(p.filed)}` : ''}`
      : null;
    const yahoo = yahooCell(yahooIndex, conceptKey, p.end, ends);
    return {
      end: p.end,
      endLabel: isoDayLabel(p.end),
      startLabel: isoDayLabel(p.start),
      durationLabel: durationLabel(p),
      tenqDisplay: reported ? amount(p.value, unit) : null,
      reasonLabel: reason,
      filedValueLine:
        p.reason === 'scale_refused' && typeof p.value_filed === 'number'
          ? `Valeur déposée : ${formatNumber(p.value_filed, 0)} ${unit ?? ''}`.trim()
          : null,
      tag: p.tag ?? null,
      filedLine,
      accn: p.accn ?? null,
      checkLine: reported || p.reason === 'scale_refused' ? checkLine(p.nine_month_check, unit) : null,
      cik: merged ? (p.cik ?? null) : null,
      yahooDisplay: yahoo.display === null ? null : amount(yahoo.display, unit),
      yahooNote: yahoo.note,
      yahooDateLabel: yahoo.dateLabel,
    };
  });
}

/** Ce que la coupe laisse derrière : « 12 fins servies sur 74 déposées ». */
export function depthLine(view, conceptKey) {
  const block = view?.concepts?.[conceptKey];
  if (!block) return null;
  const served = (block.quarters ?? []).length;
  const total = block.quarter_ends_available;
  if (served === 0) return 'Aucun trimestre déposé sous les tags de ce poste.';
  return typeof total === 'number'
    ? `${served} fins de trimestre les plus récentes, sur ${total} connues à la SEC.`
    : `${served} fins de trimestre.`;
}

export { QUARTER_CONCEPTS };
