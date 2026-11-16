/**
 * Les nouveaux dépôts SEC de la watchlist (R22-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/watchlist_filings_2026_11_16.json`, produite par le vrai
 * `load_filings` / `build_payload` du back (`#305`) sur les index figés de sa
 * Phase 0 (`gen_watchlist_filings_2026_11_16.py`). Rien n'est écrit à la main.
 * Le corps de production a été relu au MCP le 2026-11-16 (23 dépôts à 30 jours,
 * six titres dont 6525.T hors couverture).
 *
 *     node scripts/check-watchlist-filings.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  FILINGS_FAMILY_LABELS,
  FILINGS_STATUS_LABELS,
  filingsTruncationNotice,
  filingsView,
  isoDayDisplay,
} from '../src/utils/watchlistFilings.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_filings_2026_11_16.json'), 'utf-8')
);
const SRC = [
  'src/utils/watchlistFilings.js',
  'src/components/portfolio/WatchlistFilings.jsx',
  'src/hooks/useWatchlistFilings.js',
].map((p) => readFileSync(join(HERE, '..', p), 'utf-8'));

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

const ok = { isLoading: false, isError: false };
const nominal = filingsView(FX.NOMINAL, ok);
const bySym = Object.fromEntries(nominal.symbols.map((s) => [s.symbol, s]));

console.log('Nominal');
check('état ready', nominal.state, 'ready');
check('21 dépôts à 30 jours, comme la Phase 0', nominal.total, 21);
check('21 lignes servies', nominal.rows.length, 21);
check('initiés + autres = total', nominal.insider.length + nominal.other.length, 21);
check('fenêtre de 30 jours', nominal.days, 30);
check('six titres', nominal.symbols.length, 6);
check('comptes par titre : RS 4, MPWR 8, KEX 4, ARDX 2, TTAN 3',
  ['RS', 'MPWR', 'KEX', 'ARDX', 'TTAN'].map((s) => bySym[s].inWindow), [4, 8, 4, 2, 3]);
check('pas de coupe', filingsTruncationNotice(nominal), null);
check('aucun index à relire', nominal.anyRetryable, false);
check('la phrase de fraîcheur du back est reprise telle quelle',
  nominal.freshnessNote, FX.NOMINAL.freshness.note);

console.log('\nHeure d’acceptation : UTC, jamais convertie');
const accepted = FX.NOMINAL.items.map((i) => i.accepted_at);
check('ordre servi conservé (décroissant sur l’heure)',
  accepted.every((a, i) => i === 0 || accepted[i - 1] >= a), true);
check('heure tranchée dans l’ISO', nominal.rows[0].acceptedDisplay,
  (() => { const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(accepted[0]); return `${m[2]}/${m[1]} à ${m[3]}:${m[4]} UTC`; })());
const evening = FX.NOMINAL.items.filter((i) => i.accepted_at.slice(0, 10) !== i.filing_date);
check('au moins un dépôt dont la date diffère du jour UTC d’acceptation (Phase 0 : 9 sur 62)', evening.length >= 1, true);
check('la date de dépôt est montrée à côté', nominal.rows[0].filingDay, isoDayDisplay(FX.NOMINAL.items[0].filing_date));
check('isoDayDisplay 2026-11-16', isoDayDisplay('2026-11-16'), '16/11/2026');
for (const bad of [null, undefined, '', '16/11/2026', 20261116, '2026-1-1']) {
  check(`date illisible ${JSON.stringify(bad)} → null`, isoDayDisplay(bad), null);
}

console.log('\nFamille : un type de formulaire, jamais une importance');
check('libellés de famille', FILINGS_FAMILY_LABELS, { insider: 'Initié', other: 'Autre' });
check('les formes d’initiés servies sont groupées',
  nominal.insider.every((r) => r.family === 'insider'), true);
check('74 % de formes d’initiés environ (46 sur 62 en Phase 0) : ici au moins la moitié',
  nominal.insider.length > nominal.other.length, true);
const unknownFamily = filingsView({ ...FX.NOMINAL, items: [{ ...FX.NOMINAL.items[0], family: 'inconnue' }] }, ok);
check('famille inconnue : aucun libellé, jamais la clé brute', unknownFamily.rows[0].familyLabel, null);
check('famille inconnue : classée « autre », jamais initié', unknownFamily.insider.length, 0);

console.log('\n8-K : les rubriques servies ; ailleurs null');
const withItems = nominal.rows.filter((r) => r.form === '8-K');
check('les 8-K portent leurs rubriques', withItems.every((r) => Array.isArray(r.items)), true);
check('hors 8-K : items null', nominal.rows.filter((r) => r.form !== '8-K').every((r) => r.items === null), true);

console.log('\nLiens');
check('chaque lien est une page EDGAR', nominal.rows.every((r) => r.url && r.url.startsWith('https://www.sec.gov/')), true);
const evil = filingsView({ ...FX.NOMINAL, items: [{ ...FX.NOMINAL.items[0], url: 'javascript:alert(1)' }] }, ok);
check('un lien hors sec.gov est écarté', evil.rows[0].url, null);

console.log('\nTitres : chacun dit son état');
check('6525.T : hors couverture, structurel, jamais à relancer',
  [bySym['6525.T'].status, bySym['6525.T'].retryable, bySym['6525.T'].inWindow], ['out_of_coverage', false, null]);
check('6525.T : phrase de couverture', bySym['6525.T'].statusLabel, FILINGS_STATUS_LABELS.out_of_coverage);
check('6525.T : la raison du back est reprise', bySym['6525.T'].reason, FX.NOMINAL.symbols.find((s) => s.symbol === '6525.T').reason);
check('RS : dernier dépôt accepté, en UTC', bySym.RS.latestDisplay, '28/10 à 20:31 UTC');

const muet = filingsView(FX.SOURCE_MUETTE, ok);
const mpwr = muet.symbols.find((s) => s.symbol === 'MPWR');
check('source muette : MPWR source_unavailable', mpwr.status, 'source_unavailable');
check('source muette : seule la source muette vaut un nouvel essai', mpwr.retryable, true);
check('source muette : ce n’est PAS « aucun dépôt »', mpwr.emptyWindow, false);
check('source muette : pas de compte inventé', mpwr.inWindow, null);
check('source muette : le panneau le dit', muet.anyRetryable, true);
check('source muette : les autres titres restent affichés', muet.rows.length, 13);

const nonSec = filingsView(FX.NON_SEC, ok).symbols.find((s) => s.symbol === 'RS');
check('absent de la table SEC : état distinct', nonSec.status, 'not_in_sec_tickers');
check('absent de la table SEC : ni muet ni vide', [nonSec.retryable, nonSec.emptyWindow], [false, false]);

const vide = filingsView(FX.FENETRE_VIDE, ok);
check('fenêtre vide : état ready, pas empty ni failed', vide.state, 'ready');
check('fenêtre vide : zéro dépôt', vide.rows.length, 0);
check('fenêtre vide : « aucun dépôt » sur les cinq titres lus', vide.symbols.filter((s) => s.emptyWindow).length, 5);
check('fenêtre vide : 6525.T n’est pas dit « sans dépôt »', vide.symbols.find((s) => s.symbol === '6525.T').emptyWindow, false);

console.log('\nCoupe');
const coupe = filingsView(FX.COUPE, ok);
check('coupe : 5 sur 21', [coupe.count, coupe.total, coupe.truncated], [5, 21, true]);
check('coupe : dite avec ses deux comptes', filingsTruncationNotice(coupe),
  'Liste coupée : 5 dépôts affichés sur 21, les plus récemment acceptés d’abord.');

console.log('\nQuatre états');
check('chargement', filingsView(undefined, { isLoading: true, isError: false }).state, 'pending');
check('erreur', filingsView(undefined, { isLoading: false, isError: true }).state, 'failed');
check('aucune donnée', filingsView(undefined, ok).state, 'failed');
check('corps sans liste', filingsView({ items: null, symbols: [] }, ok).state, 'failed');
check('watchlist vide : 200 avec items []', filingsView(FX.VIDE, ok).state, 'empty');

console.log('\nHeure absente : jamais fabriquée');
const noTime = filingsView({
  ...FX.NOMINAL,
  items: [{ ...FX.NOMINAL.items[0], accepted_at: null, accepted_at_unavailable_reason: 'not_published' }],
}, ok).rows[0];
check('pas d’heure : null', noTime.acceptedDisplay, null);
check('pas d’heure : la raison, et la date de dépôt reste', [noTime.acceptedWhy, noTime.filingDay !== null], ['heure non publiée', true]);
const odd = filingsView({
  ...FX.NOMINAL,
  items: [{ ...FX.NOMINAL.items[0], accepted_at: null, accepted_at_unavailable_reason: 'autre' }],
}, ok).rows[0];
check('raison inconnue : phrase générale, jamais la clé brute', odd.acceptedWhy, 'heure indisponible');

console.log('\nCode : aucun verdict, aucune couleur directionnelle, aucun fuseau');
const stripped = SRC.map((s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, ''));
const words = /\b(alerte|alerter|important|importante|suspect|suspecte|achat|vente|acheter|vendre|haussier|baissier|signal|risque|danger|opportunit)/i;
check('aucun mot de verdict dans le code affiché', stripped.some((s) => words.test(s)), false);
const hasToLocale = stripped.some((s) => /toLocale(Time|Date)String|Intl\.DateTimeFormat|new Date\(/.test(s));
check('aucune conversion de fuseau', hasToLocale, false);
check('aucune couleur directionnelle', stripped.some((s) => /semantic-positive|semantic-negative|TrendingUp|TrendingDown|#[0-9a-fA-F]{3,6}\b/.test(s)), false);
check('aucun tri côté front', stripped.some((s) => /\.sort\(|\.toSorted\(/.test(s)), false);
check('le staleTime vaut le cache du back (900 s)', /staleTime: 15 \* 60 \* 1000/.test(SRC[2]) && FX.NOMINAL.freshness.index_cache_seconds === 900, true);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : 'ÉCHEC'} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
