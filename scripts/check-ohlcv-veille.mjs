/**
 * La séance de la veille, complétée par la cotation de clôture ou vide (F109) —
 * payload RÉEL.
 *
 * Fixture : `fixtures/ohlcv_veille_2026_12_11.json`, sortie de la vraie route
 * `GET /api/v1/ticker/{s}/ohlcv`, source rejouée depuis ce que Yahoo servait le
 * 2026-12-11 à 06:08 UTC (`gen_ohlcv_veille_2026_12_11.py`).
 *
 *     node scripts/check-ohlcv-veille.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { closingQuoteNote } from '../src/utils/ohlcvVeille.js';
import { CLOSING_QUOTE_LABELS } from '../src/components/prices/closingQuoteLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ohlcv_veille_2026_12_11.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const CHART = read('src/components/prices/PricesChart.jsx');
const UTIL = read('src/utils/ohlcvVeille.js');
const LABELS = read('src/components/prices/closingQuoteLabels.js');

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const body = (k) => FX[k].body;
const last = (k) => body(k).data.at(-1);
const withReason = (reason) => {
  const rows = body('stockholm').data;
  const row = rows.at(-1);
  return {
    data: [...rows.slice(0, -1), { ...row, closing_quote_check: { ...row.closing_quote_check, reason } }],
  };
};

console.log('Ce que la route sert');
check('provenance : vraie route, panne simulée nommée', [FX._provenance.startsWith('vraie route'), FX._provenance.includes('SIMULEE')], [true, true]);
check('Francfort : complétée', [last('rempli').closing_quote_check.status, last('rempli').Close], ['filled', 28.45]);
check('Stockholm : vide, jamais 0', [last('stockholm').closing_quote_check.reason, last('stockholm').Close], ['quote_before_session_close', null]);
check('New York : aucun bloc', 'closing_quote_check' in last('temoin'), false);

console.log('La phrase sous le graphique');
check('complétée', closingQuoteNote(body('rempli')), "Séance du 10/12 : prix de la cotation de clôture, la source ne l'a pas encore écrite.");
check('vide, cotation d’avant la fermeture', closingQuoteNote(body('stockholm')), "Séance du 10/12 : pas de bougie, la source n'a pas encore écrit la clôture et la cotation disponible date d'avant la fermeture.");
check('vide, cotation illisible', closingQuoteNote(body('illisible')), "Séance du 10/12 : pas de bougie, la source n'a pas encore écrit la clôture et la cotation de clôture n'a pas pu être lue.");
check('témoin : rien', closingQuoteNote(body('temoin')), null);
check('rien de servi : rien', [closingQuoteNote(undefined), closingQuoteNote({ data: [] }), closingQuoteNote({ data: { historical: [] } })], [null, null, null]);

console.log('Les raisons du back, toutes en français');
const REASONS = [
  'quote_unreadable',
  'place_not_measured',
  'row_not_last_closed_session',
  'quote_not_dated_session',
  'quote_before_session_close',
  'volume_differs',
  'dividend_after_session',
];
check('sept raisons connues', Object.keys(CLOSING_QUOTE_LABELS.reasons), REASONS);
check('sept phrases distinctes, sans code', new Set(REASONS.map((r) => closingQuoteNote(withReason(r))).filter((n) => !n.includes('_'))).size, 7);
check('raison neuve : dite inconnue, jamais son code', closingQuoteNote(withReason('autre_chose')).endsWith(`et ${CLOSING_QUOTE_LABELS.unknown}.`), true);

console.log('Écran');
check('le graphique pose la phrase en quotidien', /closingQuoteNote\(ohlcvEnvelope\)/.test(CHART) && /dailyOn && veilleNote/.test(CHART), true);
check('aucun verdict', /fiable|douteux|bon|mauvais|alerte|⚠/i.test(LABELS + UTIL), false);

console.log(`\n${checks - failures}/${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
