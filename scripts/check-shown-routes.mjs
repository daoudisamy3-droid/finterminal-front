/**
 * Vérification des QUATRE routes servies par le back et enfin affichées :
 *
 *   /ticker/{s}/halal               → src/utils/halal.js
 *   /portfolio/watchlist/calendar   → src/utils/watchlistCalendar.js
 *   /ticker/{s}/filings (+ /search) → src/utils/filings.js
 *   /markets/ipo-calendar           → src/utils/ipoCalendar.js
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : la logique vit en
 * fonctions PURES, les composants ne sont qu'un rendu au-dessus. Même découpage
 * que `check-sector.mjs` et `check-watchlist.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-16, en LECTURE
 * SEULE (GET), dans `scripts/fixtures/` :
 *
 *   halal_never_verified_2026_09_16.json          AIXA — aucune ligne en base
 *   watchlist_calendar_2026_09_16.json            6 titres, 3 statuts présents
 *   filings_aapl_trimmed_2026_09_16.json          80 premières lignes sur 1 000
 *   filings_search_tmdx_trimmed_2026_09_16.json   6 résultats gardés sur 100, total 130
 *   filings_search_empty_2026_09_16.json          0 résultat
 *   filings_out_of_coverage_2026_09_16.json       404 AIXA.DE, corps plat
 *   ipo_calendar_2026_09_16.json                  5 IPO, dont une sans prix
 *
 * Ce qui n'existait PAS en production, et qui est donc construit ici à la
 * main, en suivant `build_payload` du back (`app/services/halal_status.py`) :
 * les états halal `verified`, `expired` et `store_unreachable` — le
 * 2026-09-16, les six titres interrogés rendaient tous `never_verified`.
 *
 *     node scripts/check-shown-routes.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  daysLabel,
  freshnessLine,
  halalView,
  verdictToneClasses,
} from '../src/utils/halal.js';
import {
  calendarTruncationNotice,
  calendarView,
  spreadLabel,
} from '../src/utils/watchlistCalendar.js';
import {
  ALL_FORMS,
  cikForPath,
  edgarFilingUrl,
  filingsView,
  filterByForm,
  paginate,
  searchTotalLabel,
  searchView,
  submissionsRows,
} from '../src/utils/filings.js';
import {
  cacheLabel,
  formatCount,
  ipoView,
  parseIpoPrice,
} from '../src/utils/ipoCalendar.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) =>
  JSON.parse(readFileSync(join(HERE, 'fixtures', name), 'utf-8'));

const HALAL = load('halal_never_verified_2026_09_16.json');
const CALENDAR = load('watchlist_calendar_2026_09_16.json');
const FILINGS = load('filings_aapl_trimmed_2026_09_16.json');
const SEARCH = load('filings_search_tmdx_trimmed_2026_09_16.json');
const SEARCH_EMPTY = load('filings_search_empty_2026_09_16.json');
const OUT_OF_COVERAGE = load('filings_out_of_coverage_2026_09_16.json');
const IPO = load('ipo_calendar_2026_09_16.json');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok
        ? ''
        : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

function section(title) {
  console.log(`\n=== ${title}`);
}

/** Même traduction que `fetchTickerData` sur un 404 `out_of_coverage`. */
function asUnavailable(body) {
  return { unavailable: true, detail: body.detail ?? null, symbol: body.symbol };
}

// =============================================================================
section('Halal — payload réel `never_verified`');

{
  const v = halalView(HALAL);
  check('état never_verified', v.state, 'never_verified');
  check('aucun verdict exposé', 'verdict' in v, false);
  check('source nommée comme une saisie', v.sourceLabel, 'saisie manuelle');
  check('libellé d’état', v.stateLabel, 'Jamais vérifié');
  check('clé servie telle quelle', v.symbol, 'AIXA');
  check('chargement → pending', halalView(undefined, { isLoading: true }).state, 'pending');
  check('erreur → failed', halalView(undefined, { isError: true }).state, 'failed');
  check('réponse vide → failed', halalView({}).state, 'failed');
}

// Construits d'après `build_payload` : même clés, même arithmétique.
function halalRow(overrides) {
  return {
    source: 'manual_entry',
    symbol: 'XYZ',
    family: 'halal_status',
    data: {
      symbol: 'XYZ',
      state: 'verified',
      verdict: 'COMPLIANT',
      verified_source: 'Certificateur X',
      verified_at: '2026-09-06',
      valid_for_days: 90,
      expires_at: '2026-12-04',
      age_days: 10,
      expired_since_days: null,
      isin: null,
      company: 'Xyz Corp',
      notes: null,
      ...overrides,
    },
  };
}

section('Halal — états construits (absents de la prod le 2026-09-16)');

{
  const v = halalView(halalRow({}));
  check('verified → verdict Conforme', v.verdict?.label, 'Conforme');
  check('verified → teinte positive', v.verdict?.tone, 'positive');
  check(
    'phrase de fraîcheur, lue sur les champs servis',
    v.freshness,
    'vérifié il y a 10 jours · valable jusqu’au 04/12/2026 inclus'
  );
  check('source humaine rendue telle quelle', v.verifiedSource, 'Certificateur X');

  const e = halalView(
    halalRow({
      state: 'expired',
      verdict: 'NON_COMPLIANT',
      verified_at: '2026-06-03',
      expires_at: '2026-08-31',
      age_days: 105,
      expired_since_days: 16,
    })
  );
  check('expired → état conservé', e.state, 'expired');
  check('expired → verdict CONSERVÉ', e.verdict?.label, 'Non conforme');
  check(
    'expired → âge et péremption dits',
    e.freshness,
    'vérifié il y a 105 jours · périmé depuis 16 jours (échéance le 31/08/2026)'
  );
  check(
    'expired → aucune teinte sémantique pleine',
    /semantic/.test(verdictToneClasses(e.verdict.tone, { expired: true })),
    false
  );
  check(
    'verified → teinte sémantique présente',
    /semantic-negative/.test(verdictToneClasses('negative')),
    true
  );

  const q = halalView(halalRow({ verdict: 'QUESTIONABLE' }));
  check('QUESTIONABLE → ni vert ni rouge', q.verdict?.tone, 'warning');
  check('QUESTIONABLE → libellé propre', q.verdict?.label, 'Douteux');

  const unknown = halalView(halalRow({ verdict: 'PENDING' }));
  check('verdict inconnu → aucun libellé deviné', unknown.verdict, null);
  check('verdict inconnu → valeur brute gardée pour l’infobulle', unknown.verdictRaw, 'PENDING');

  // `store_unreachable_payload` : le payload never_verified, état à null.
  const unreachable = halalView({
    source: 'none',
    symbol: 'XYZ',
    family: 'halal_status',
    data: { ...HALAL.data, symbol: 'XYZ', state: null, unavailable_reason: 'store_unreachable' },
  });
  check('base injoignable → unreachable, PAS never_verified', unreachable.state, 'unreachable');
  check('base injoignable → raison traduite', /n’a pas répondu/.test(unreachable.reason), true);

  check(
    'never_verified + verdict → incohérent',
    halalView({ ...HALAL, data: { ...HALAL.data, verdict: 'COMPLIANT' } }).state,
    'inconsistent'
  );
  check(
    'verified sans verdict → incohérent',
    halalView(halalRow({ verdict: null })).state,
    'inconsistent'
  );
  check(
    'état inconnu → incohérent',
    halalView(halalRow({ state: 'pending_review' })).state,
    'inconsistent'
  );

  check('âge 0 → aujourd’hui', freshnessLine({ state: 'verified', ageDays: 0, expiresAt: null }), 'vérifié aujourd’hui');
  check('singulier', daysLabel(1), '1 jour');
  check('âge négatif → dit, pas écrêté', /postérieure/.test(freshnessLine({ state: 'verified', ageDays: -2 })), true);
}

// =============================================================================
section('Calendrier watchlist — payload réel');

{
  const v = calendarView(CALENDAR);
  check('état ready', v.state, 'ready');
  check(
    'ordre : date la plus proche, puis symbole',
    v.rows.map((r) => r.symbol),
    ['RS', 'KEX', 'ARDX', 'MPWR', '6525.T', 'TTAN']
  );
  check('décompte par statut', v.counts, {
    confirmed: 1,
    estimated: 4,
    single_source: 1,
    undated: 0,
  });

  const rs = v.rows.find((r) => r.symbol === 'RS');
  check('confirmed → une date', rs.dates.map((d) => d.dateLabel), ['21/10/2026']);
  check(
    'confirmed → les deux routes sur la date, avec leur source',
    rs.dates[0].routes.map((r) => `${r.label} · ${r.source}`),
    ['calendrier des résultats · Finnhub', 'historique des BPA · yfinance']
  );
  check('confirmed → libellé de concordance', rs.status.label, 'Concordante');

  const mpwr = v.rows.find((r) => r.symbol === 'MPWR');
  check('estimated → les DEUX dates servies', mpwr.dates.map((d) => d.dateLabel), [
    '28/10/2026',
    '29/10/2026',
  ]);
  check(
    'estimated → chaque date porte sa route',
    mpwr.dates.map((d) => d.routes.map((r) => r.key)),
    [['earnings_calendar'], ['earnings_surprises']]
  );
  check(
    'estimated → valeur source brute gardée (décalage yfinance)',
    mpwr.dates[1].routes[0].sourceValue,
    '2026-10-29T16:00:00-04:00'
  );
  check('estimated → écart servi', spreadLabel(mpwr.spreadDays), '1 jour d’écart');
  check('estimated → aucune cause', mpwr.cause, null);
  check('écart pluriel', spreadLabel(2), '2 jours d’écart');

  const jp = v.rows.find((r) => r.symbol === '6525.T');
  check('single_source → statut', jp.status.label, 'Source unique');
  check('single_source → cause définitive', /ne changera pas/.test(jp.cause), true);
  check(
    'source sautée nommée avec son motif',
    jp.routeDetails.flatMap((r) => r.skipped),
    [{ source: 'Finnhub', reason: 'cotation hors États-Unis' }]
  );
  check('note du back verbatim', v.note, CALENDAR.note);
  check('pas de troncature', calendarTruncationNotice(v), null);
  check('as_of servi', v.asOf, '2026-09-16');
}

section('Calendrier watchlist — cas construits');

{
  const undated = {
    symbol: 'AAA',
    status: null,
    dates: [],
    spread_days: null,
    single_source_cause: null,
    unavailable_reason: 'not_published',
    routes: {
      earnings_calendar: { source: 'finnhub', next_date: null, source_value: null, unavailable_reason: 'not_published', skipped_sources: {} },
      earnings_surprises: { source: 'yfinance', next_date: null, source_value: null, unavailable_reason: 'not_published', skipped_sources: {} },
    },
  };
  const odd = { ...CALENDAR.items[1], symbol: 'ZZZ', status: 'teleported' };
  const v = calendarView({
    ...CALENDAR,
    items: [undated, ...CALENDAR.items, odd],
    count: 8,
    total: 10,
  });
  check('ligne sans date → en fin de liste', v.rows.at(-1).symbol, 'AAA');
  check('ligne sans date → raison traduite', v.rows.at(-1).reason, 'aucune date à venir annoncée par les sources jointes');
  check('ligne sans date → comptée à part', v.counts.undated, 1);
  check('statut inconnu → aucun libellé', v.rows.find((r) => r.symbol === 'ZZZ').status, null);
  check('statut inconnu → ni compté ni « sans date »', v.counts.confirmed + v.counts.estimated + v.counts.single_source + v.counts.undated, 7);
  check(
    'troncature dite',
    calendarTruncationNotice(v),
    'Calendrier tronqué : 2 favoris ne sont pas interrogés (plafond de 100).'
  );
  check('liste vide → empty', calendarView({ ...CALENDAR, items: [], count: 0, total: 0 }).state, 'empty');
  check('erreur → failed', calendarView(undefined, { isError: true }).state, 'failed');
  check('chargement → pending', calendarView(undefined, { isLoading: true }).state, 'pending');
}

// =============================================================================
section('Dépôts SEC — liste (AAPL, 80 lignes réelles)');

{
  const v = filingsView(FILINGS);
  check('état ready', v.state, 'ready');
  check('toutes les lignes gardées', v.total, 80);
  check('source traduisible', v.source, 'edgar');
  check('plus récent en tête', v.newest, '2026-09-10');
  check(
    'tri décroissant tenu sur toute la liste',
    v.rows.every((r, i) => i === 0 || `${v.rows[i - 1].filingDate}` >= `${r.filingDate}`),
    true
  );
  check(
    'lien EDGAR du document principal',
    v.rows[0].url,
    'https://www.sec.gov/Archives/edgar/data/320193/000114036126036226/xslF345X06/form4.xml'
  );
  check('formulaires : total = lignes', v.forms.reduce((s, f) => s + f.count, 0), 80);
  check(
    'formulaires : le plus fréquent d’abord',
    v.forms.every((f, i) => i === 0 || v.forms[i - 1].count >= f.count),
    true
  );
  check('filtre « 4 »', filterByForm(v.rows, '4').every((r) => r.form === '4'), true);
  check('filtre « tous »', filterByForm(v.rows, ALL_FORMS).length, 80);
  check('archives annoncées, non chargées', v.archives, {
    pages: 1,
    count: 1247,
    from: '1994-01-26',
    to: '2015-07-22',
  });

  const eightK = v.rows.find((r) => r.form === '8-K' && r.items.length > 0);
  check('8-K : rubriques découpées', eightK ? eightK.items.every((x) => /^\d+\.\d+$/.test(x)) : 'aucun 8-K', true);

  const p0 = paginate(v.rows, 0, 25);
  check('page 1 : 25 lignes', p0.items.length, 25);
  check('dernière page : le reste', paginate(v.rows, 75, 25).items.length, 5);
  check('offset hors bornes → ramené à la dernière page', paginate(v.rows, 1000, 25).offset, 75);
  check('offset non aligné → aligné', paginate(v.rows, 30, 25).offset, 25);
  check('offset négatif → 0', paginate(v.rows, -5, 25).offset, 0);
  check('liste vide → page vide, offset 0', paginate([], 50, 25), { items: [], offset: 0, limit: 25, total: 0 });
}

section('Dépôts SEC — volume (forme JPM, 26 150 lignes)');

{
  // JPM le 2026-09-16 : 4,6 Mo, 26 150 lignes, dont 22 718 `424B2`. On
  // reproduit la FORME (colonnes alignées) à ce volume.
  const N = 26150;
  const cols = {
    accessionNumber: [], filingDate: [], reportDate: [], acceptanceDateTime: [],
    form: [], items: [], primaryDocument: [], primaryDocDescription: [],
  };
  for (let i = 0; i < N; i += 1) {
    const day = String(1 + (i % 28)).padStart(2, '0');
    cols.accessionNumber.push(`0000000000-26-${String(i).padStart(6, '0')}`);
    cols.filingDate.push(`2026-0${1 + (i % 9)}-${day}`);
    cols.reportDate.push('');
    cols.acceptanceDateTime.push(`2026-0${1 + (i % 9)}-${day}T12:00:00.000Z`);
    cols.form.push(i < 22718 ? '424B2' : i % 2 ? '8-K' : '10-Q');
    cols.items.push('');
    cols.primaryDocument.push('doc.htm');
    cols.primaryDocDescription.push('');
  }
  const started = Date.now();
  const v = filingsView({ source: 'edgar', data: { cik: '0000019617', name: 'JPMORGAN', filings: { recent: cols, files: [] } } });
  const ms = Date.now() - started;
  check('26 150 lignes remises en forme', v.total, N);
  check('424B2 en tête des formulaires', v.forms[0], { form: '424B2', count: 22718 });
  check('filtre 10-Q : les 424B2 écartés', filterByForm(v.rows, '10-Q').some((r) => r.form === '424B2'), false);
  check('une page reste une page', paginate(v.rows, 0, 25).items.length, 25);
  check('aucune archive → null', v.archives, null);
  console.log(`         (vue calculée en ${ms} ms)`);

  // Colonnes désalignées : pas d'exception, des null.
  const ragged = submissionsRows({ cik: '1', filings: { recent: { accessionNumber: ['a-1', 'a-2'], form: ['4'] } } });
  check('colonne courte → null, pas d’exception', ragged.map((r) => r.form), ['4', null]);
  check('document absent → page d’index', ragged[1].url, 'https://www.sec.gov/Archives/edgar/data/1/a2/a-2-index.htm');
}

section('Dépôts SEC — hors couverture et recherche');

{
  const u = filingsView(asUnavailable(OUT_OF_COVERAGE));
  check('404 out_of_coverage → unavailable', u.state, 'unavailable');
  check('phrase du back conservée', u.detail, OUT_OF_COVERAGE.detail);
  check('recherche hors couverture → unavailable', searchView(asUnavailable(OUT_OF_COVERAGE)).state, 'unavailable');
  check('réponse illisible → failed', filingsView({ source: 'edgar' }).state, 'failed');

  const s = searchView(SEARCH);
  check('recherche : ready', s.state, 'ready');
  check('recherche : total servi', s.total, 130);
  check('recherche : tronquée à ce qui est servi', s.truncated, true);
  check(
    'recherche : ordre de pertinence conservé',
    s.rows.map((r) => r.id),
    SEARCH.data.hits.hits.map((h) => h._id)
  );
  const first = SEARCH.data.hits.hits[0]._source;
  check(
    'recherche : lien vers le fichier trouvé',
    s.rows[0].url,
    `https://www.sec.gov/Archives/edgar/data/${cikForPath(first.ciks[0])}/000119312519112722/d628655ds1a.htm`
  );
  const exhibit = s.rows.find((r) => r.form === '8-K');
  check('recherche : pièce jointe nommée', exhibit?.fileType, 'EX-99.1');
  check(
    'recherche : libellé du total',
    searchTotalLabel(s),
    `130 documents trouvés — les ${s.returned} plus pertinents sont affichés`
  );

  const e = searchView(SEARCH_EMPTY);
  check('recherche vide : empty', e.state, 'empty');
  check('recherche vide : libellé', searchTotalLabel(e), 'Aucun document ne correspond');

  const floor = searchView({
    ...SEARCH,
    data: { ...SEARCH.data, hits: { ...SEARCH.data.hits, total: { value: 10000, relation: 'gte' } } },
  });
  check('total plancher dit « plus de »', /^plus de /.test(searchTotalLabel(floor)), true);
  check('CIK sans zéros de tête', cikForPath('0000320193'), '320193');
  check('lien impossible sans CIK', edgarFilingUrl(null, 'x', 'y'), null);
}

// =============================================================================
section('IPO — payload réel');

{
  const v = ipoView(IPO);
  check('état ready', v.state, 'ready');
  check('source', v.source, 'Finnhub');
  check('cache dit', cacheLabel(v.cached), 'lu chez la source à cette requête');
  check(
    'ordre : date croissante, puis nom',
    v.rows.map((r) => r.symbol),
    ['ETRA', 'HNUC', 'OIG', 'BMB', 'PTT']
  );
  check('bornes', [v.first, v.last], ['2026-09-18', '2026-09-30']);

  const ptt = v.rows.find((r) => r.symbol === 'PTT');
  check('sans prix → tiret', ptt.priceLabel, '—');
  check('sans prix → le 0 de Finnhub n’est pas un montant', ptt.value, null);
  check('sans prix → raison dite', /faute de prix/.test(ptt.valueWhy), true);
  check('statut traduit', ptt.status, 'attendue');

  const bmb = v.rows.find((r) => r.symbol === 'BMB');
  check('fourchette lue', bmb.price, { low: 18, high: 20 });
  check('fourchette affichée', bmb.priceLabel, '18,00 – 20,00');
  check('montant servi tel quel', bmb.value, 805000000);
  check('montant formaté sans devise', formatCount(bmb.value), '805,00 M');
}

section('IPO — cas construits');

{
  check('source none → unavailable, PAS vide', ipoView({ source: 'none', data: [] }).state, 'unavailable');
  check('Finnhub sans IPO → empty', ipoView({ source: 'finnhub', data: [], cached: true }).state, 'empty');
  check('cache servi', cacheLabel(true), 'servi depuis le cache du serveur (1 h au plus)');
  check('cache non dit → rien affirmé', cacheLabel(undefined), null);
  check('prix nombre', parseIpoPrice(15), { low: 15, high: 15 });
  check('prix chaîne unique', parseIpoPrice('12.50'), { low: 12.5, high: 12.5 });
  check('prix illisible → null', parseIpoPrice('TBD'), null);
  const zero = ipoView({ source: 'finnhub', data: [{ date: '2026-10-01', name: 'A', price: '10.00', totalSharesValue: 0 }] });
  check('0 AVEC prix → reste un 0', zero.rows[0].value, 0);
  check('statut inconnu → rien', ipoView({ source: 'finnhub', data: [{ date: '2026-10-01', status: 'rumoured' }] }).rows[0].status, null);
  check('erreur → failed', ipoView(undefined, { isError: true }).state, 'failed');
  check('petit nombre', formatCount(12), '12');
}

section('IPO — liste vide ou illisible (F77, vraie route)');

{
  const R = load('ipo_calendar_2026_12_05.json');
  check('liste vide de Finnhub → empty', ipoView(R.vide.body).state, 'empty');
  const why = (name) => ipoView(R[name].body).why;
  check('forme inattendue dite', why('forme_inattendue'), 'Finnhub a répondu dans une forme inattendue.');
  check('lecture échouée dite', why('source_muette'), 'La lecture chez Finnhub a échoué.');
  check('client absent dit', why('sans_client'), 'Finnhub n’est pas configuré sur le serveur.');
  check(
    'sans raison → la phrase d’avant',
    ipoView({ source: 'none', data: [] }).why,
    'Finnhub n’a pas répondu ou n’est pas configuré sur le serveur.'
  );
  check(
    'raison inconnue → son code',
    ipoView({ source: 'none', data: [], unavailable_reason: 'x' }).why,
    'Raison servie non reconnue : x.'
  );
}

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
