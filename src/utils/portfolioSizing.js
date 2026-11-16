/**
 * Lecture pure de la taille selon la volatilité — `GET /api/v1/portfolio/sizing`
 * (forme v2, lot 9b du back + dette D15 ; v1 encore lue en repli ; décisions et mesures dans
 * `docs/phase0/taille-volatilite.md` du back).
 *
 * CE QUE L'ÉCRAN FAIT, ET RIEN DE PLUS : il relaie une arithmétique. Les poids
 * cibles 1/σ, les plafonds qui ont mordu, les totaux par secteur et par
 * sous-jacent, et — si un montant est saisi — le panier en actions entières
 * avec son montant plancher. Le front ne recalcule aucun poids, aucune somme,
 * et n'en tire aucune consigne.
 *
 * QUATRE RÈGLES QUE LA ROUTE IMPOSE :
 *
 * 1. **L'unité du panier est `base_currency`, PAS le suffixe des champs.** En v1
 *    les montants du panier s'appelaient `amount_eur`, `price_eur`,
 *    `min_amount_eur`… alors que la route les servait EN DOLLARS (v2 : mêmes
 *    champs sans suffixe, dette D15), aux clôtures de l'`as_of` du bloc
 *    risque. Mesuré en production le 2026-11-16 : `price_eur` d'EOG vaut
 *    158,32, le cours en DOLLARS, et `base_currency` vaut `USD`. Lire le
 *    suffixe aurait affiché des dollars avec le signe euro. Aucune conversion
 *    ici : la devise servie est écrite telle quelle à côté de chaque montant.
 * 2. **Les plafonds se lisent AVANT les poids.** Sur un portefeuille de cinq
 *    sous-jacents plafonnés à 20 %, les plafonds décident de tout et la ligne
 *    la plus volatile peut être poussée vers le haut. `binding` est servi pour
 *    que ça se voie ; l'écran le place en tête.
 * 3. **Une ligne refusée n'est pas une ligne à zéro.** `lines_refused` nomme
 *    une ligne sans volatilité ; elle n'a ni poids avant ni poids après, et
 *    l'écran ne lui en invente pas.
 * 4. **Sans montant, `whole_shares` vaut `null`** : il n'y a pas de panier,
 *    et l'écran ne montre pas un panier vide.
 */

import { BINDING_KINDS, SIGMA_SOURCE_LABELS, SIZING_REASONS } from '../components/portfolio/sizingLabels.js';
import { sectorLabel } from '../components/portfolio/labels.js';
import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const weight = (v) => (isNum(v) ? formatPercent(v, { withSign: false }) : '—');
const capText = (v) => (isNum(v) ? formatPercent(v, { withSign: false, decimals: 0 }) : '—');

/**
 * Le formulaire → les paramètres de la route. Une case vide n'envoie RIEN
 * (pas de panier) ; `amount=0` serait refusé en 422 par la route, donc
 * l'écran le refuse avant. La virgule française est acceptée.
 */
export function buildSizingParams(form = {}) {
  const params = {};
  const errors = [];
  const raw = String(form.amount ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) params.amount = n;
    else errors.push('amount');
  }
  return { params, errors };
}

/** `line:KO` → { kind: 'line', target: 'KO', label }. Préfixe inconnu → label null. */
export function bindingView(code) {
  const s = String(code ?? '');
  const at = s.indexOf(':');
  const kind = at > 0 ? s.slice(0, at) : null;
  const target = at > 0 ? s.slice(at + 1) : s;
  return {
    code: s,
    kind,
    label: kind ? BINDING_KINDS[kind] ?? null : null,
    target: kind === 'sector' ? sectorLabel(target) : target,
  };
}

function basketView(ws, currency) {
  if (!isObj(ws)) return null;
  const money = (v) => (isNum(v) ? formatCurrency(v, currency) : '—');
  const lines = Array.isArray(ws.lines) ? ws.lines : [];
  const zero = Array.isArray(ws.zero_share_lines) ? ws.zero_share_lines : [];
  // v2 (PR 278 du back, dette D15) : champs sans suffixe. v1 : `*_eur` qui portaient
  // des dollars. Le nom v2 prime ; le v1 reste lu tant que la route déployée
  // peut encore le servir (le front se déploie AVANT le back). Aucune
  // conversion : la devise est `base_currency` dans les deux formes.
  const pick = (o, v2, v1) => o?.[v2] ?? o?.[v1];
  const floorsRaw = pick(ws, 'min_amount_per_line', 'min_amount_per_line_eur');
  const floors = isObj(floorsRaw) ? floorsRaw : {};
  const minAmount = pick(ws, 'min_amount', 'min_amount_eur');
  return {
    amountText: money(pick(ws, 'amount', 'amount_eur')),
    investedText: money(pick(ws, 'invested', 'invested_eur')),
    uninvestedText: money(pick(ws, 'uninvested', 'uninvested_eur')),
    zeroShareLines: zero,
    // Toutes les lignes à zéro action : rien n'est investi, et `weight_after`
    // est `null` partout (aucun dénominateur). Une phrase le dit.
    nothingBought: lines.length > 0 && lines.every((l) => l.shares === 0 || l.shares === null),
    maxDrift: ws.max_weight_drift ?? null,
    maxDriftText: weight(ws.max_weight_drift),
    minAmount: minAmount ?? null,
    minAmountText: money(minAmount),
    floors: Object.entries(floors).map(([line, v]) => ({ line, text: money(v) })),
    lines: lines.map((l) => ({
      line: l.line,
      targetWeightText: weight(l.target_weight),
      targetAmountText: money(pick(l, 'target_amount', 'target_amount_eur')),
      priceText: money(pick(l, 'price', 'price_eur')),
      shares: isNum(l.shares) ? l.shares : null,
      sharesText: isNum(l.shares) ? formatNumber(l.shares, 0) : '—',
      spentText: money(pick(l, 'spent', 'spent_eur')),
      weightAfterText: weight(l.weight_after),
      reason: l.unavailable_reason ?? null,
      reasonLabel: l.unavailable_reason ? SIZING_REASONS[l.unavailable_reason] ?? null : null,
    })),
  };
}

/**
 * Le corps servi → ce que l'écran affiche. Trois états : `unavailable`
 * (portefeuille vide, 404 `out_of_coverage` traduit en valeur par
 * `fetchPortfolioSizing` : la phrase du back telle quelle), `malformed`,
 * `ready`.
 */
export function sizingView(body) {
  if (body && body.unavailable) {
    return { state: 'unavailable', detail: typeof body.detail === 'string' ? body.detail : null };
  }
  if (!isObj(body) || !isObj(body.sizing) || !isObj(body.sizing.weights)) {
    return { state: 'malformed' };
  }
  const s = body.sizing;
  const currency = typeof body.base_currency === 'string' && body.base_currency ? body.base_currency : null;
  const sectors = isObj(body.sectors) ? body.sectors : {};
  const sigma = isObj(body.sigma_annualized_pct) ? body.sigma_annualized_pct : {};
  const before = isObj(s.weights_before_caps) ? s.weights_before_caps : {};
  const refused = isObj(s.lines_refused) ? s.lines_refused : {};
  const shared = isObj(body.lines_sharing_a_quote_ticker) ? body.lines_sharing_a_quote_ticker : {};
  const underlyingOf = {};
  for (const [u, members] of Object.entries(shared)) {
    for (const m of Array.isArray(members) ? members : []) underlyingOf[m] = u;
  }
  // L'ordre des lignes est celui SERVI (`sectors` porte toutes les lignes du
  // bloc risque, refusées comprises), jamais un tri : aucune ligne n'est
  // classée au-dessus d'une autre.
  const names = Object.keys(sectors).length ? Object.keys(sectors) : Object.keys(s.weights);
  const rows = names.map((name) => {
    const isRefused = name in refused;
    return {
      line: name,
      sectorText: sectorLabel(sectors[name] ?? null),
      sharedUnderlying: underlyingOf[name] ?? null,
      sigmaText: isNum(sigma[name]) ? formatPercent(sigma[name], { alreadyPercent: true, withSign: false }) : '—',
      refused: isRefused,
      refusedReason: isRefused ? refused[name] : null,
      refusedLabel: isRefused ? SIZING_REASONS[refused[name]] ?? null : null,
      beforeText: isRefused ? null : weight(before[name]),
      afterText: isRefused ? null : weight(s.weights[name]),
    };
  });
  const withoutSector = Array.isArray(s.lines_without_sector) ? s.lines_without_sector : [];
  return {
    state: 'ready',
    shapeVersion: body.shape_version ?? null,
    currency,
    asOfText: body.as_of ? formatDateShort(body.as_of) : '—',
    lines: body.lines ?? null,
    sigmaSource: s.sigma_source ?? null,
    sigmaSourceLabel: s.sigma_source ? SIGMA_SOURCE_LABELS[s.sigma_source] ?? null : null,
    lineCapText: capText(s.line_cap),
    sectorCapText: capText(s.sector_cap),
    binding: (Array.isArray(s.binding) ? s.binding : []).map(bindingView),
    passes: isNum(s.passes) ? s.passes : null,
    rows,
    sharedGroups: Object.entries(shared).map(([underlying, members]) => ({
      underlying,
      members: Array.isArray(members) ? members : [],
    })),
    bySector: Object.entries(isObj(s.by_sector) ? s.by_sector : {}).map(([k, v]) => ({
      key: k,
      label: sectorLabel(k),
      text: weight(v),
    })),
    byUnderlying: Object.entries(isObj(s.by_underlying) ? s.by_underlying : {}).map(([k, v]) => ({
      key: k,
      text: weight(v),
    })),
    linesWithoutSector: withoutSector,
    uncappedWeightText: withoutSector.length ? weight(s.uncapped_sector_weight) : null,
    basket: basketView(body.whole_shares, currency),
  };
}
