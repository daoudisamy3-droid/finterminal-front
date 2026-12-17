// Lecture de `/ticker/{s}/industry-reference` (back #1196, F139) — logique pure.
//
// Des moyennes de SECTEUR recopiées d'Aswath Damodaran, jamais les chiffres de
// la société. Rien n'est recalculé : chaque nombre est un champ servi, chaque
// `null` garde sa raison, et chaque bloc sa source (auteur, millésime, fichier,
// lien) — demande de Daoudi (#1095).

import { INDUSTRY_REASONS, REGION_LABELS } from '../components/valuation/industryReferenceLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v) => (isNum(v) ? v : null);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const str = (v) => (typeof v === 'string' && v ? v : null);

/** Raison servie → `{code, text}` ; un code inconnu garde son code. */
export function reasonOf(code) {
  if (!code) return null;
  return { code, text: INDUSTRY_REASONS[code] ?? null };
}

function sourceOf(s) {
  const o = obj(s);
  if (!o) return null;
  return {
    author: str(o.author),
    asOf: str(o.as_of),
    file: str(o.file),
    url: str(o.url),
    page: str(o.page),
    stale: o.stale === true,
  };
}

function marginOf(m) {
  const o = obj(m) ?? {};
  return { value: num(o.value), reason: reasonOf(o.reason) };
}

function industryOf(raw) {
  const i = obj(raw);
  if (!i) return null;
  const margins = obj(i.margins) ?? {};
  return {
    name: str(i.name),
    region: str(i.region),
    regionLabel: REGION_LABELS[i.region] ?? str(i.region),
    firms: num(i.firms),
    costOfCapital: num(i.cost_of_capital),
    costOfEquity: num(i.cost_of_equity),
    margins: {
      gross: marginOf(margins.gross),
      operating: marginOf(margins.operating),
      net: marginOf(margins.net),
    },
    sources: (Array.isArray(i.sources) ? i.sources : []).map(sourceOf).filter(Boolean),
  };
}

function countryOf(raw) {
  const c = obj(raw);
  if (!c) return null;
  return {
    name: str(c.name),
    totalPremium: num(c.total_equity_risk_premium),
    countryPremium: num(c.country_risk_premium),
    maturePremium: num(c.mature_market_premium),
    rating: str(c.moodys_rating),
    reason: reasonOf(c.unavailable_reason),
    source: sourceOf(c.source),
  };
}

/**
 * Réponse de la route → vue. `{state: 'content'}`, `{state: 'refused', reason}`
 * (titre hors de la liste de l'auteur) ou `{state: 'malformed'}`.
 */
export function industryReferenceView(response) {
  const d = obj(response?.data);
  if (!d || (d.industry === undefined && d.country === undefined)) return { state: 'malformed' };
  const industry = industryOf(d.industry);
  const country = countryOf(d.country);
  if (!industry && !country) return { state: 'refused', reason: reasonOf(d.unavailable_reason) };
  return {
    state: 'content',
    meaning: str(d.meaning),
    matchedByName: d.matched_by === 'company_name',
    industry,
    country,
  };
}
