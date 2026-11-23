// Lecture du bloc `justified_multiples` de `/ticker/{s}/equity-valuation`
// (back #348, R38-2) — logique pure.
//
// Règles tranchées au back (`docs/phase0/multiples-justifies.md` §5) que
// l'écran doit garder :
//
// 1. **Les croissances implicites passent devant** (C2 : ±1 point de
//    croissance déplace le P/E justifié de 34,6 % en médiane). Le multiple du
//    modèle ne s'affiche jamais seul : sa grille entière, ou rien.
// 2. **Aucune croissance par défaut** (C3 : la croissance durable dépassait r
//    sur 6 distributeurs sur 6) : la croissance durable est un constat, lue à
//    part, jamais injectée dans une colonne.
// 3. **Le multiple observé est sur la base du modèle** (P / B₀, P / BPA₁) : le
//    P/E courant valait le double du P/E en avant sur EOG et XOM.
// 4. Le statut avant la valeur ; un `null` porte sa raison servie ; une
//    valeur négative garde son signe (EOG : g_PB −8,0 % ; ARDX : P/B justifié
//    −3,10 à 0 %). Rien n'est recalculé ici : chaque nombre est un champ servi.

import { reasonOf as equityReasonOf, statusOf } from './equityValuation.js';
import { JUSTIFIED_REASONS } from '../components/valuation/justifiedMultiplesLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v) => (isNum(v) ? v : null);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

/** Raison servie → `{code, text}` : table du bloc, puis celles du module. */
export function reasonOf(code) {
  if (!code) return null;
  if (JUSTIFIED_REASONS[code]) return { code, text: JUSTIFIED_REASONS[code] };
  return equityReasonOf(code);
}

function termOf(b) {
  return { status: statusOf(b?.status), reason: reasonOf(b?.reason) };
}

/**
 * Grille servie `{"0.00": v, "0.01": v, …}` → colonnes dans l'ordre SERVI.
 * Une colonne `null` (g ≥ r) fait tomber la grille entière.
 */
export function gridView(grid) {
  const g = obj(grid);
  if (!g) return { cells: [], complete: false };
  const cells = Object.keys(g).map((key) => ({ key, rate: Number(key), value: num(g[key]) }));
  const complete = cells.length > 0 && cells.every((c) => c.value !== null && Number.isFinite(c.rate));
  return { cells: complete ? cells : [], complete };
}

/**
 * Bloc servi → vue. `undefined` (serveur d'avant #348) → `{state: 'not_served'}`.
 */
export function justifiedView(block) {
  if (block === undefined) return { state: 'not_served' };
  const b = obj(block);
  if (!b) return { state: 'malformed' };
  const top = termOf(b);
  if (top.status?.code !== 'computed') {
    return { state: 'refused', ...top, growthByDefault: b.growth_by_default ?? null };
  }
  const ig = obj(b.implied_growth) ?? {};
  const igPb = obj(ig.price_to_book) ?? {};
  const igPe = obj(ig.forward_pe) ?? {};
  const pb = obj(b.price_to_book) ?? {};
  const pe = obj(b.forward_pe) ?? {};
  const sg = obj(b.sustainable_growth) ?? {};
  const peTerm = termOf(pe);
  return {
    state: 'content',
    growthByDefault: b.growth_by_default ?? null,
    implied: {
      priceToBook: { ...termOf(igPb), value: num(igPb.value), formula: igPb.formula ?? null },
      // Le même chiffre que le Gordon inversé : le back le renvoie, il ne le recopie pas ailleurs.
      forwardPe: { value: num(igPe.value), sameAs: igPe.same_as ?? null },
    },
    priceToBook: {
      observed: num(pb.observed),
      observedBasis: pb.observed_basis ?? null,
      roeNext: num(pb.roe_next),
      formula: pb.formula ?? null,
      grid: gridView(pb.grid),
      swing: num(pb.swing),
    },
    forwardPe: {
      ...peTerm,
      computed: peTerm.status?.code === 'computed',
      observed: num(pe.observed),
      observedBasis: pe.observed_basis ?? null,
      payout: num(pe.payout_forward),
      payoutBasis: pe.payout_basis ?? null,
      formula: pe.formula ?? null,
      grid: gridView(pe.grid),
      swing: num(pe.swing),
    },
    sustainable: {
      ...termOf(sg),
      value: num(sg.value),
      // Tri-état : seul `true` ou `false` servi dit une position par rapport à r.
      aboveCostOfEquity: sg.above_cost_of_equity === true ? true : sg.above_cost_of_equity === false ? false : null,
      formula: sg.formula ?? null,
      role: sg.role ?? null,
    },
    measurementDoc: b.measurement_doc ?? null,
  };
}
