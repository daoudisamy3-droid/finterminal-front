/**
 * Vérification du sous-onglet « Portefeuille › Fiche d'ordre » :
 * `GET /portfolio/order-ticket` (forme v4).
 *
 * Entrées :
 * - `scripts/fixtures/order_ticket_2026_11_16.json`, sorti de la VRAIE route
 *   du back (`bfc9d1e`) sur une base SQLite d'exemple à symboles fictifs ;
 *   l'écart lu par le vrai `YFinanceService` sur KO et SPY ; produit par
 *   `gen_order_ticket_2026_11_16.py` ;
 * - `scripts/fixtures/order_ticket_prod_2026_11_16.json`, le corps de
 *   PRODUCTION lu par le MCP le 2026-11-16, sans paramètre.
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue, un
 * `false` servi par erreur, forme illisible) sont DÉRIVÉS d'un payload réel
 * par une seule modification nommée.
 *
 *     node scripts/check-order-ticket.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { buildOrderTicketParams, clockOf, orderTicketView } from '../src/utils/orderTicket.js';
import {
  FORBIDDEN_TICKET_WORDS,
  FX_REASONS,
  LIMIT_VERDICT_REASONS,
  LOCAL_TAX_REASONS,
  MISSING_COMPONENT_LABELS,
  SESSION_REASONS,
  SPREAD_REASONS,
  TICKET_UNAVAILABLE,
} from '../src/components/portfolio/orderTicketLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'order_ticket_2026_11_16.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'order_ticket_prod_2026_11_16.json'), 'utf-8'));
const P20 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'order_ticket_prod_2026_12_20.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);
// Intl fr-FR sépare les milliers par une espace fine insécable : on normalise.
const plain = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

// =============================================================================
section('Les fixtures sont celles qu’on croit');

check('forme v4 sur toutes les réponses 200', Object.entries(FX)
  .filter(([k, v]) => k !== '_provenance' && !v._http_status)
  .every(([, v]) => v.shape_version === 4), true);
check('production : forme v4', PROD.bare.shape_version, 4);
check('exemple : 8 ordres rapprochés, 6 payés, 2 gratuits', [
  FX.bare.order_fee.orders_reconciled, FX.bare.order_fee.orders_paid, FX.bare.order_fee.orders_free,
], [8, 6, 2]);
check('exemple : un ordre écarté par le vrai rapprochement', FX.bare.order_fee.orders_excluded.length, 1);
check('place hors des cinq : 422 réel', FX.exchange_refused._http_status, 422);
check('production : 19 ordres rapprochés, 14 payés', [
  PROD.bare.order_fee.orders_reconciled, PROD.bare.order_fee.orders_paid,
], [19, 14]);

// =============================================================================
section('Production, sans paramètre');

const prod = orderTicketView(PROD.bare);
check('état ready', prod.state, 'ready');
check('médiane gardée à quatre décimales (jamais « 1,00 € »)', plain(prod.fee.observedText), '0,9971 €');
check('trois montants d’équilibre servis, dans l’ordre', prod.fee.breakEven.map((b) => plain(b.text)), [
  '99,71 €', '199,41 €', '498,53 €',
]);
check('les trois montants sont les champs servis, au bit près', prod.fee.breakEven.map((b) => b.value), [
  PROD.bare.order_fee.break_even_amount_eur,
  PROD.bare.order_fee.break_even_amount_eur_with_conversion,
  PROD.bare.order_fee.break_even_amount_eur_with_weekend_conversion,
]);
check('aucun montant : pas de verdict, phrase no_amount', [prod.limitExceeded, prod.verdictReasonLabel], [
  null, LIMIT_VERDICT_REASONS.no_amount,
]);
check('aucun montant : amount null', prod.amount, null);
check('période des ordres en dates françaises', prod.fee.periodText, 'du 03/03/2026 au 09/09/2026');
check('ordres payés au-dessus de la limite : 14', prod.fee.paidOverLimit, 14);
check('limite écrite « 1 % »', prod.limitText, '1 %');
check('séance : aucune place → phrase nommée', prod.session.reasonLabel, SESSION_REASONS.no_exchange);
check('écart : aucun symbole → aucun bloc', prod.spread, null);
check('conversion non déclarée : phrase, pas zéro', [prod.schedule.fx.feeText, prod.schedule.fx.reasonLabel], [
  null, FX_REASONS.account_or_order_currency_not_declared,
]);
check('barème : contredit le frais observé, dit', prod.schedule.commission.contradictsObserved, true);
check('barème : total non chiffré sans montant', prod.schedule.totalText, null);
check('mois du palier écrit à la française', prod.schedule.commission.month, '11/2026');
check('trois composantes manquantes, toutes traduites', prod.missing.map((m) => m.label !== null), [true, true, true]);

// =============================================================================
section('Un ordre converti, au-dessus de la limite (exemple, KO)');

const conv = orderTicketView(FX.converted_over_limit);
check('état ready', conv.state, 'ready');
check('verdict true', conv.limitExceeded, true);
check('montant écrit', plain(conv.amountText), '150,00 €');
check('frais observé de l’exemple', plain(conv.fee.observedText), '0,9600 €');
check('conversion : 0,5 % de 150 € = 0,75 € servi', plain(conv.schedule.fx.feeText), '0,75 €');
check('… la paire nommée', conv.schedule.fx.pairText, 'EUR → USD');
check('borne basse = champ servi à quatre décimales', plain(conv.lowerBoundText), `${String(FX.converted_over_limit.complete_cost_lower_bound_eur.toFixed(4)).replace('.', ',')} €`);
check('taxe XNYS : taux nul chiffré (0,00 €), pas « pas de ligne »', [plain(conv.schedule.tax.feeText), conv.schedule.tax.reasonLabel], [
  '0,00 €', null,
]);
check('séance du 16/11/2026, ouverte', [conv.session.isSession, conv.session.session.dateText], [true, '16/11/2026']);
check('heures lues dans l’ISO servi, sans conversion de fuseau', [
  conv.session.session.openLocal, conv.session.session.closeLocal, conv.session.session.openUtc, conv.session.session.closeUtc,
], ['09:30', '16:00', '14:30', '21:00']);
check('écart KO servi avec sa bande', [conv.spread.estimate !== null, conv.spread.band !== null], [true, true]);
check('écart en pourcentage depuis la fraction servie', plain(conv.spread.estimateText),
  `${(FX.converted_over_limit.spread.spread_estimate * 100).toFixed(2).replace('.', ',')} %`);
check('252 séances sur 252, aucune écartée', [conv.spread.sessions, conv.spread.windowSessions, conv.spread.sessionsDropped], [252, 252, 0]);

// =============================================================================
section('Les autres chemins servis par la vraie route');

const low = orderTicketView(FX.same_currency_lower_bound);
check('1 000 € sans conversion : null, jamais false', low.limitExceeded, null);
check('… avec la phrase de la borne basse', low.verdictReasonLabel, LIMIT_VERDICT_REASONS.complete_cost_is_a_lower_bound);
check('même devise : phrase dédiée', low.schedule.fx.reasonLabel, FX_REASONS.same_currency_no_conversion);
check('XETR : « aucune ligne au barème », distinct du taux nul', [low.schedule.tax.feeText, low.schedule.tax.reasonLabel], [
  null, LOCAL_TAX_REASONS.no_line_for_this_market_in_the_schedule,
]);
const lon = orderTicketView(FX.london_tax);
check('Londres : 0,50 % de 500 € = 2,50 €', [lon.schedule.tax.rateText, plain(lon.schedule.tax.feeText)], ['0,50 %', '2,50 €']);
const nodecl = orderTicketView(FX.currencies_not_declared);
check('devises non déclarées : conversion non chiffrée', nodecl.schedule.fx.reason, 'account_or_order_currency_not_declared');
check('… le total du barème ne compte que ce qu’il chiffre', nodecl.schedule.totalText !== null, true);
const closed = orderTicketView(FX.closed_day);
check('samedi 21/11 : fermé, séance suivante le lundi 23/11', [closed.session.isSession, closed.session.session.dateText], [false, '23/11/2026']);
const early = orderTicketView(FX.early_close);
check('27/11 à New York : clôture anticipée à 13:00', [early.session.session.earlyClose, early.session.session.closeLocal], [true, '13:00']);
const outside = orderTicketView(FX.outside_calendar);
check('hors calendrier : phrase nommée, jamais « fermé »', [outside.session.session, outside.session.reasonLabel], [
  null, SESSION_REASONS.outside_calendar_bounds,
]);
// Le 16/11, SPY était servi au-dessus du plancher ; en production le 20/12 il est
// dessous (D232) : le contrôle qui exigeait un nombre pour SPY ne vaut que pour
// SA fixture, et la production a la sienne plus bas.
check('SPY, fixture du 16/11 : estimation servie au-dessus du plancher', orderTicketView(FX.spread_spy).spread.reason, null);
check('série coupée : insufficient_sessions traduit', orderTicketView(FX.spread_insufficient).spread.reasonLabel, SPREAD_REASONS.insufficient_sessions);
check('symbole inconnu : source_unavailable traduit', orderTicketView(FX.spread_unknown_symbol).spread.reasonLabel, SPREAD_REASONS.source_unavailable);
check('sans service : même raison, même phrase', orderTicketView(FX.spread_no_service).spread.reasonLabel, SPREAD_REASONS.source_unavailable);
const empty = orderTicketView(FX.empty_book);
check('aucun ordre payé : état unavailable, pas une panne', [empty.state, empty.reasonLabel], ['unavailable', TICKET_UNAVAILABLE.no_paid_order]);

// =============================================================================
section('Écart absent sous le plancher : la phrase le dit (production du 20/12/2026, forme 5)');

check('forme 5 sur les trois corps', [P20.eog, P20.koss, P20.spy].map((b) => b.shape_version), [5, 5, 5]);
const eogSpread = orderTicketView(P20.eog).spread;
check('EOG : aucun écart, raison below_measurement_floor', [eogSpread.estimate, eogSpread.reason], [null, 'below_measurement_floor']);
check('EOG : la phrase nomme le plancher de CE titre, 0,70 %', plain(eogSpread.reasonLabel).includes('plancher propre à ce titre : 0,70 %'), true);
check('EOG : la phrase dit que l’écart n’est pas nul', eogSpread.reasonLabel.includes('ne veut pas dire que l’écart est nul'), true);
check('EOG : aucune ancienne formule « son biais »', eogSpread.reasonLabel.includes('biais'), false);
const spySpread = orderTicketView(P20.spy).spread;
check('SPY : lui aussi sous le plancher (0,50 %), nombre absent', [spySpread.estimate, plain(spySpread.reasonLabel).includes('0,50 %')], [null, true]);
check('deux titres, deux planchers, deux phrases', eogSpread.reasonLabel !== spySpread.reasonLabel, true);
const kossSpread = orderTicketView(P20.koss).spread;
check('KOSS : écart servi, aucune phrase d’absence', [plain(kossSpread.estimateText), kossSpread.reasonLabel], ['1,91 %', null]);
check('KOSS : la bande nomme la volatilité simulée, 2,00 % par jour', plain(kossSpread.band.volatilityText), '2,00 %');
check('KOSS : … à côté de l’écart vrai simulé, 2,00 %', plain(kossSpread.band.trueText), '2,00 %');
const noFloor = clone(P20.eog);
noFloor.spread.measurement_floor = null;
const nf = orderTicketView(noFloor).spread.reasonLabel;
check('plancher non servi : phrase entière, rien d’inventé, aucune accolade', [nf.includes('{'), nf.includes('plancher propre'), nf.includes('n’est pas mesurable ici')], [false, false, true]);
const sectionSrc = read('src/components/portfolio/OrderTicketSection.jsx');
check('la carte écrit la volatilité de la bande', sectionSrc.includes('spread.band.volatilityText'), true);

// =============================================================================
section('Le refus de place (422) est une valeur');

const refusedBody = { refused: true, detail: FX.exchange_refused.detail };
const refused = orderTicketView(refusedBody);
check('état refused', refused.state, 'refused');
check('phrase du back gardée telle quelle', refused.detail, FX.exchange_refused.detail);
check('… elle nomme la place refusée', refused.detail.includes('XPAR'), true);

// =============================================================================
section('Cas dérivés d’un payload réel');

const falseServed = clone(FX.same_currency_lower_bound);
falseServed.limit_exceeded = false;
check('un false servi par erreur n’est jamais lu « sous la limite »', orderTicketView(falseServed).limitExceeded, null);
const unknownVerdict = clone(FX.same_currency_lower_bound);
unknownVerdict.limit_verdict_reason = 'raison_future';
const uv = orderTicketView(unknownVerdict);
check('raison inconnue : aucune phrase inventée, code gardé', [uv.verdictReasonLabel, uv.verdictReason], [null, 'raison_future']);
const unknownTax = clone(FX.same_currency_lower_bound);
unknownTax.published_schedule.local_tax.unavailable_reason = 'raison_future';
check('raison de taxe inconnue : aucune phrase', orderTicketView(unknownTax).schedule.tax.reasonLabel, null);
check('corps sans order_fee → malformed', orderTicketView({ shape_version: 4 }).state, 'malformed');
check('rien du tout → malformed', orderTicketView(null).state, 'malformed');
const noBand = clone(FX.converted_over_limit);
noBand.spread.simulation_band = null;
check('estimation sans bande : la bande n’est pas inventée', orderTicketView(noBand).spread.band, null);

// =============================================================================
section('Toutes les raisons servies ont leur phrase');

const served = { verdict: new Set(), fx: new Set(), tax: new Set(), session: new Set(), spread: new Set(), missing: new Set() };
for (const body of [...Object.values(FX), PROD.bare]) {
  if (!body || typeof body !== 'object' || !body.order_fee) continue;
  if (body.limit_verdict_reason) served.verdict.add(body.limit_verdict_reason);
  if (body.published_schedule.fx_conversion.unavailable_reason) served.fx.add(body.published_schedule.fx_conversion.unavailable_reason);
  if (body.published_schedule.local_tax.unavailable_reason) served.tax.add(body.published_schedule.local_tax.unavailable_reason);
  if (body.session?.unavailable_reason) served.session.add(body.session.unavailable_reason);
  if (body.spread?.unavailable_reason) served.spread.add(body.spread.unavailable_reason);
  for (const m of body.missing_components) served.missing.add(m);
}
check('verdict', [...served.verdict].every((k) => k in LIMIT_VERDICT_REASONS), true);
check('conversion', [...served.fx].every((k) => k in FX_REASONS), true);
check('taxe', [...served.tax].every((k) => k in LOCAL_TAX_REASONS), true);
check('séance', [...served.session].every((k) => k in SESSION_REASONS), true);
check('écart', [...served.spread].every((k) => k in SPREAD_REASONS), true);
check('composantes manquantes', [...served.missing].every((k) => k in MISSING_COMPONENT_LABELS), true);
check('les phrases d’une même table sont distinctes', [LIMIT_VERDICT_REASONS, FX_REASONS, LOCAL_TAX_REASONS, SESSION_REASONS, SPREAD_REASONS]
  .every((t) => new Set(Object.values(t)).size === Object.values(t).length), true);

// =============================================================================
section('La saisie → les paramètres');

check('virgule française acceptée', buildOrderTicketParams({ amount: '150,5' }).params, { amount_eur: 150.5 });
check('montant nul refusé côté écran', buildOrderTicketParams({ amount: '0' }).errors, ['amount']);
check('montant illisible refusé', buildOrderTicketParams({ amount: 'abc' }).errors, ['amount']);
check('cases vides : aucun paramètre envoyé', buildOrderTicketParams({ amount: '', exchange: '', symbol: '  ' }).params, {});
check('place hors des cinq : non envoyée', buildOrderTicketParams({ exchange: 'XPAR' }).params, {});
check('symbole en majuscules, devises gardées', buildOrderTicketParams({ symbol: ' ko ', accountCurrency: 'EUR', orderCurrency: 'USD', exchange: 'XNYS' }).params, {
  exchange: 'XNYS', symbol: 'KO', account_currency: 'EUR', order_currency: 'USD',
});
check('date au format AAAA-MM-JJ seulement', [
  buildOrderTicketParams({ sessionDate: '2026-11-21' }).params, buildOrderTicketParams({ sessionDate: '21/11/2026' }).params,
], [{ session_date: '2026-11-21' }, {}]);
check('heure absente → tiret', clockOf(null), '—');

// =============================================================================
section('Aucune consigne, aucun calcul, aucune couleur de jugement');

const FILES = [
  'src/utils/orderTicket.js',
  'src/components/portfolio/orderTicketLabels.js',
  'src/components/portfolio/OrderTicketSection.jsx',
  'src/hooks/useOrderTicket.js',
];
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const servedCode = FILES.map((f) => ({ f, src: stripComments(read(f)) }));
// Contrôle du contrôle : la liste contient des mots accentués, et la frontière
// de mot les trouve (un `[eé]` multioctet ne trouvait rien sous Git Bash).
const wordRe = (w) => new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'iu');
check('la liste porte des mots accentués', FORBIDDEN_TICKET_WORDS.some((w) => /[éèà]/.test(w)), true);
check('témoin positif accentué', wordRe('défavorable').test('un ordre défavorable'), true);
check('témoin négatif (« cher » dans « chercher »)', wordRe('cher').test('chercher'), false);
const labelsSrc = stripComments(read('src/components/portfolio/orderTicketLabels.js'));
const listBlock = labelsSrc.slice(labelsSrc.indexOf('FORBIDDEN_TICKET_WORDS'));
for (const { f, src } of servedCode) {
  const body = f.endsWith('orderTicketLabels.js') ? src.replace(listBlock, '') : src;
  const hits = FORBIDDEN_TICKET_WORDS.filter((w) => wordRe(w).test(body));
  check(`${f} : aucun mot de jugement`, hits, []);
  check(`${f} : ni teinte sémantique ni hex`, /semantic-(positive|negative|warning)|#[0-9a-fA-F]{3,6}\b|TrendBadge|TrendingUp|TrendingDown/.test(src), false);
}
const util = stripComments(read('src/utils/orderTicket.js'));
// Opérateur entouré d'espaces, la forme du dépôt : sans elles, le motif
// confondait la fin des expressions régulières (`/\s/g`) avec une division.
check('le lecteur ne divise ni ne multiplie aucun montant servi', /[\w)\]]\s+[*/]\s+[\w(]/.test(util), false);
check('… et le contrôle trouverait une division', /[\w)\]]\s+[*/]\s+[\w(]/.test('const r = fee / amount;'), true);
check('aucun toLocaleString (l’heure du lecteur n’est jamais la bonne)', servedCode.some(({ src }) => src.includes('toLocaleString')), false);
check('aucun « || 0 » : un compte absent n’est pas zéro', servedCode.some(({ src }) => /\|\|\s*0\b/.test(src)), false);
const page = read('src/pages/PortfolioPage.jsx');
check('sous-onglet déclaré dans PANELS', /id: 'fiche-ordre', Panel: \(\) => <OrderTicketSection active \/>/.test(page), true);
const pkg = JSON.parse(read('package.json'));
check('check:order-ticket déclaré dans package.json', pkg.scripts['check:order-ticket'], 'node scripts/check-order-ticket.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
