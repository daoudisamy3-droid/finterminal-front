// Cartes du bandeau Macro › Situation (F81) : la valeur, sa date et un écart en
// points. Aucun qualificatif ni borne : les anciens (4 % / 2 % appliqués aux deux
// banques centrales) n'étaient ni mesurés ni sourcés, et rendaient le même mot
// pour 2,50 % (BCE) et 3,88 % (Fed), servis le 2026-12-06.
import { formatDateShort } from './date.js';
import { formatNumber } from './format.js';
import { monthText } from './macroMomentum.js';

const ECB_TARGET_PCT = 2;

// Arrondi avant le signe : un résidu de soustraction ne s'écrit pas « -0,00 ».
function points(value) {
  const rounded = Math.round(value * 100) / 100 || 0;
  return `${rounded > 0 ? '+' : ''}${formatNumber(rounded, 2)} pts`;
}

const day = (iso) => (iso ? `Au ${formatDateShort(iso)}` : null);

function card(key, label, entry, format, lines) {
  if (!Number.isFinite(entry?.value)) return { key, label, value: '—', lines: [] };
  return { key, label, value: format(entry.value), lines: lines(entry).filter(Boolean) };
}

const percent = (value) => `${formatNumber(value, 2)} %`;
const overYear = (entry) =>
  Number.isFinite(entry.change_1y_abs) ? `${points(entry.change_1y_abs)} sur un an` : null;

function spreadSign(value) {
  if (value < 0) return 'Écart négatif : courbe inversée';
  return value > 0 ? 'Écart positif' : 'Écart nul';
}

export function situationCards(euData, usData) {
  return [
    card('ecb', 'Taux directeur BCE', euData?.ecb_main_rate, percent, (e) => [day(e.date), overYear(e)]),
    // FEDFUNDS est une MOYENNE MENSUELLE (label servi « … (moyenne mensuelle) ») :
    // à côté du taux BCE du jour, le titre doit le dire (Z4-10, audit 2026-12-25).
    card('fed', 'Fed Funds, moyenne du mois', usData?.fed_funds_rate, percent, (e) => [monthText(e.date), overYear(e)]),
    card('hicp', 'Inflation zone euro', euData?.hicp, percent, (e) => [
      monthText(e.date),
      `${points(e.value - ECB_TARGET_PCT)} par rapport à la cible BCE de ${percent(ECB_TARGET_PCT)}`,
    ]),
    card('spread', 'Taux US 10 ans − 2 ans', usData?.spread_10y_2y, points, (e) => [day(e.date), spreadSign(e.value)]),
  ];
}
