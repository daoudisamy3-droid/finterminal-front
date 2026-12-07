import { unvaluedLine } from './unvaluedLine.js';

/**
 * Marchés › Devises, « Impact sur votre portefeuille » (F104).
 *
 * Le bloc additionnait `current_value_native`, `current_value_eur` et
 * `fx_effect_eur` avec `|| 0` : une ligne en dollars non valorisée (back D137,
 * `valuation_unavailable_reason`) restait nommée mais comptait pour 0 dans la
 * valeur, l'effet devise et la simulation, sans que l'écran le dise. Ici chaque
 * chiffre ne compte que les lignes qui le servent, nomme les autres, et vaut
 * `null` quand aucune ne le sert. `0` est une valeur, pas une absence.
 */

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

function figure(rows, key) {
  const kept = rows.filter((p) => isNumber(p[key]));
  return {
    value: kept.length ? kept.reduce((s, p) => s + p[key], 0) : null,
    missing: rows.filter((p) => !isNumber(p[key])).map((p) => p.ticker),
  };
}

/** « Hors NVDA, TTAN » sous un chiffre ; `null` quand il compte toutes les lignes. */
export function missingText(names) {
  return names.length ? `Hors ${names.join(', ')}` : null;
}

/** `null` quand il n'y a rien à montrer : réponse absente ou aucune ligne en dollars. */
export function forexImpactView(summary) {
  const rows = (summary?.open_positions ?? []).filter((p) => p.currency === 'USD');
  if (rows.length === 0) return null;

  const usd = figure(rows, 'current_value_native');
  const eur = figure(rows, 'current_value_eur');
  const fxEffect = figure(rows, 'fx_effect_eur');

  // Une phrase par ligne écartée d'au moins un chiffre : celle de F103 quand la
  // raison est servie, sinon la ligne est nommée sans qu'on lui prête une cause.
  const left = new Set([...usd.missing, ...eur.missing, ...fxEffect.missing]);
  const notes = rows
    .filter((p) => left.has(p.ticker))
    .map((p) => {
      const line = unvaluedLine(p);
      return line ? `${p.ticker} n’est pas valorisée : ${line.long}.` : `${p.ticker} n’est pas comptée : sa valeur n’est pas servie.`;
    });

  return {
    tickers: rows.map((p) => p.ticker),
    usd,
    fxEffect,
    simulation: {
      value: eur.value === null ? null : eur.value * (1 / 1.05 - 1),
      missing: eur.missing,
    },
    notes,
  };
}
