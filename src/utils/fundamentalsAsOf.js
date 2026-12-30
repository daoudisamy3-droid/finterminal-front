/**
 * Les comptes annuels TELS QU'ON LES CONNAISSAIT à une date passée
 * (`GET /ticker/{s}/fundamentals/as-of?date=`, back R121-1 `#1525`).
 *
 * Logique pure, rejouée sur les corps de la vraie route par
 * `npm run check:fundamentals-as-of` et `tests/fondamentauxAUneDate.test.jsx`.
 *
 * Règles :
 * - **L'exercice est écrit à côté de CHAQUE valeur**, jamais supposé être celui
 *   des autres lignes : relu le 2026-12-30, RIO au 15/03/2022 sert le passif
 *   courant de l'exercice 2017 comme le plus récent connu, EOG au 15/03/2024
 *   le nombre d'actions de fin d'exercice 2012.
 * - Un chiffre corrigé depuis (`revised`) garde sa valeur d'alors et montre
 *   celle d'aujourd'hui À CÔTÉ, avec son dépôt ; aucune flèche, aucun écart
 *   calculé, aucune teinte.
 * - Les montants s'écrivent en millions sans arrondi perdu : 21 094 M $ contre
 *   21 115 M $ resteraient « 21,09 Md » contre « 21,12 Md », et un écart
 *   d'impôt de 22 M $ (8 258 contre 8 236) se lirait mal.
 * - Rien de connu à la date : la raison servie, et le premier rapport déposé
 *   après, jamais un tableau vide. Code inconnu : écrit comme tel.
 */
import { CONCEPT_LABELS, CONCEPT_ORDER } from '../components/fundamentals/longHistoryLabels.js';
import { currencySymbol } from './format.js';
import { formatDateShort } from './date.js';

/** Pourquoi rien n'est connu à la date (réponse entière). */
export const NOTHING_KNOWN_REASONS = {
  not_yet_public: 'Aucun rapport annuel n’avait encore été déposé auprès de la SEC à cette date.',
  before_xbrl:
    'Un rapport annuel existait à cette date, mais pas sous forme de données structurées (XBRL) : cette source ne sait pas le lire.',
  index_does_not_reach_date:
    'L’index des dépôts lu par le serveur ne remonte pas jusqu’à cette date : impossible de dire si un rapport existait.',
  index_unavailable:
    'L’index des dépôts de la SEC n’a pas pu être lu : la raison pour laquelle rien n’est connu reste inconnue.',
};

/** Pourquoi un poste est vide alors que des rapports étaient connus. */
export const CONCEPT_EMPTY_REASONS = {
  not_reported_by_date: 'non déposé à cette date',
};

const TAXONOMY_LABELS = { 'us-gaap': 'US GAAP', 'ifrs-full': 'IFRS' };

const unknownCode = (code) => `raison servie, non traduite ici : ${code}`;

const number = (value, maxDecimals) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: maxDecimals }).format(value);

/**
 * Un montant dans SON unité servie (`USD`, `USD/shares`, `shares`). Une unité
 * inconnue est écrite après le nombre ; aucune n'est jamais supposée.
 */
export function amountText(value, unit) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const v = Number(value);
  if (unit === 'shares') return `${number(v, 0)} actions`;
  const perShare = typeof unit === 'string' && unit.endsWith('/shares');
  const code = perShare ? unit.slice(0, -'/shares'.length) : unit;
  if (typeof code === 'string' && /^[A-Z]{3}$/.test(code)) {
    const sym = currencySymbol(code);
    if (perShare) return `${number(v, 4)} ${sym} par action`;
    if (Math.abs(v) >= 1e6) return `${number(v / 1e6, 3)} M ${sym}`;
    return `${number(v, 2)} ${sym}`;
  }
  return unit ? `${number(v, 4)} ${unit}` : number(v, 4);
}

const reportText = (report) =>
  report ? `${report.form ?? 'formulaire non précisé'} déposé le ${formatDateShort(report.filed)}` : null;

function todayView(point, unit) {
  const status = point.today_status;
  if (status === 'same') return { kind: 'same', text: 'identique aujourd’hui' };
  if (status === 'absent_today') return { kind: 'absent', text: 'absent des comptes servis aujourd’hui' };
  if (status === 'revised') {
    const t = point.today ?? {};
    const filed = t.filed ? ` (${t.form ?? 'dépôt'} du ${formatDateShort(t.filed)})` : '';
    return { kind: 'revised', text: `corrigé depuis : ${amountText(t.value, unit)} aujourd’hui${filed}` };
  }
  return { kind: 'unknown', text: status ? `statut servi, non traduit ici : ${status}` : 'statut non servi' };
}

function pointView(point, unit) {
  return {
    fiscalYear: point.fiscal_year ?? null,
    end: point.end ? formatDateShort(point.end) : '—',
    value: amountText(point.value, unit),
    filed: point.filed ? formatDateShort(point.filed) : '—',
    form: point.form ?? '—',
    tag: point.tag_used ?? null,
    today: todayView(point, unit),
  };
}

/**
 * Vue de l'enveloppe servie (`{source, data}`) ou du refus intercepté par
 * `fetchTickerData` (`{unavailable, detail}`). États : `unavailable`,
 * `empty` (corps illisible), `nothing` (aucun rapport connu), `content`.
 */
export function asOfView(payload) {
  if (payload?.unavailable) return { state: 'unavailable' };
  const data = payload?.data;
  if (!data || typeof data !== 'object' || !data.concepts || typeof data.concepts !== 'object') {
    return { state: 'empty' };
  }
  const head = {
    entity: data.entity_name ?? null,
    asOf: data.as_of ? formatDateShort(data.as_of) : '—',
    nextReport: reportText(data.next_annual_report),
  };
  if (!data.annual_reports_known) {
    const code = data.reason ?? null;
    return {
      ...head,
      state: 'nothing',
      reason: code ? (NOTHING_KNOWN_REASONS[code] ?? unknownCode(code)) : 'Aucune raison servie.',
    };
  }

  const keys = Object.keys(data.concepts);
  const ordered = [...CONCEPT_ORDER.filter((k) => keys.includes(k)), ...keys.filter((k) => !CONCEPT_ORDER.includes(k))];
  let points = 0;
  let revised = 0;
  let absent = 0;
  const rows = ordered.map((key) => {
    const block = data.concepts[key] ?? {};
    const list = Array.isArray(block.points) ? block.points : [];
    points += list.length;
    revised += list.filter((p) => p.today_status === 'revised').length;
    absent += list.filter((p) => p.today_status === 'absent_today').length;
    const code = block.reason ?? null;
    return {
      key,
      label: CONCEPT_LABELS[key] ?? key,
      points: list.map((p) => pointView(p, block.unit ?? null)),
      emptyReason: list.length ? null : code ? (CONCEPT_EMPTY_REASONS[code] ?? unknownCode(code)) : 'aucune raison servie',
    };
  });

  return {
    ...head,
    state: 'content',
    taxonomy: data.taxonomy ? (TAXONOMY_LABELS[data.taxonomy] ?? data.taxonomy) : null,
    currency: data.currency ?? null,
    reportsKnown: data.annual_reports_known,
    lastReport: reportText(data.last_annual_report_known),
    counts: { points, revised, absent },
    rows,
  };
}

/** Une date AAAA-MM-JJ lisible ; le serveur reste juge du « passé ». */
export function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/** Le refus du serveur d'une date (422) dit avec SA phrase ; sinon `null`. */
export function dateRefusalText(error) {
  if (error?.response?.status !== 422) return null;
  const detail = error.response.data?.detail;
  // Un format illisible rend la liste de validation de FastAPI, en anglais.
  return typeof detail === 'string' ? detail : 'Le serveur a refusé cette date.';
}
