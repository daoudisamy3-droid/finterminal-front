/**
 * Macro › Pays, réserves de pétrole et de gaz (F200, back R149-5d `#1600`).
 *
 * `GET /api/v1/macro/states/petroleum-gas/{code}` sert une PHOTO DE 2021 : le
 * Factbook de la CIA, seule source libre, est fermé depuis février 2026. Tout
 * ce module tient à une règle : le chiffre ne s'écrit jamais sans son année et
 * sans la fermeture de la source à côté. Un champ absent de la fiche est « — »
 * avec sa raison servie, jamais 0 (la Suisse n'a « rien » dans la fiche, ce
 * qui ne dit pas qu'elle n'a pas de réserves).
 */

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// Quatre chiffres significatifs au plus : la fiche n'en donne jamais plus
// (« 61.719 million barrels », « 9.423 trillion cubic meters »), en écrire
// davantage inventerait une précision.
// Au-delà de mille, les unités entières : « 13.402 trillion » fait 13 402
// milliards de m³, et quatre chiffres significatifs l'auraient arrondi à 13 400.
const sig4 = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 4 });
const whole = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const sig = { format: (n) => (Math.abs(n) >= 1000 ? whole.format(n) : sig4.format(n)) };

/** « 2026-02 » → « février 2026 » ; illisible → le texte servi tel quel. */
export function monthText(raw) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(raw ?? ''));
  if (!m) return raw ?? null;
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${month} ${m[1]}` : raw;
}

/** Barils : en millions sous le milliard, en milliards au-delà. 0 reste « 0 baril ». */
export function oilText(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value === 0) return '0 baril';
  if (Math.abs(value) >= 1e9) return `${sig.format(value / 1e9)} milliards de barils`;
  if (Math.abs(value) >= 1e6) return `${sig.format(value / 1e6)} millions de barils`;
  return `${sig.format(value)} barils`;
}

/**
 * Gaz : toujours en milliards de m³, pour qu'aucun « billion » (mille
 * milliards en français, un milliard en anglais) ne se glisse entre la fiche
 * et l'écran. 0 reste « 0 m³ ».
 */
export function gasText(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value === 0) return '0 m³';
  return `${sig.format(value / 1e9)} milliards de m³`;
}

function fieldView(field, format) {
  if (!field || typeof field !== 'object') return { text: '—', year: null, sourceText: null, reason: 'champ absent de la réponse' };
  const served = field.value !== null && field.value !== undefined && Number.isFinite(field.value);
  return {
    text: served ? format(field.value) : '—',
    year: served ? field.year ?? null : null,
    sourceText: served ? field.text ?? null : null,
    reason: served ? null : field.absent_reason ?? 'non servi',
  };
}

/**
 * Vue du bloc. `response` est ce que rend `fetchStatePetroleumGas` : le corps
 * servi, ou `{ outOfPanel: true, detail }` pour le 404 du panel de 40.
 */
export function petroleumGasView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  if (response?.outOfPanel) {
    return {
      state: 'unavailable',
      unavailableReasonLabel: `Pays hors du panel de 40 de cette source (${response.detail ?? 'réponse du serveur'}) : ce n’est pas une panne, il n’y a pas de fiche à lire.`,
    };
  }
  const d = response?.data;
  if (!d || typeof d !== 'object' || !d.oil || !d.gas) return { state: 'empty' };
  return {
    state: 'ready',
    code: d.iso3 ?? null,
    name: d.name ?? d.iso3 ?? null,
    asOf: d.as_of ?? null,
    frozen: d.frozen_at_source === true,
    closedSince: monthText(d.source_closed_since),
    oil: fieldView(d.oil, oilText),
    gas: fieldView(d.gas, gasText),
    rule: d.rule ?? null,
    attribution: d.attribution ?? null,
    licence: d.licence?.text ?? null,
    licenceUrl: d.licence?.url ?? null,
    readOn: d.copy?.read_on ?? null,
    fiche: d.fiche ?? null,
  };
}
