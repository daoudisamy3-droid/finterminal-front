/**
 * Vérification du sous-onglet « Portefeuille › Taille selon la volatilité » :
 * `GET /portfolio/sizing` (forme v2, lot 9b du back + dette D15 ; v1 lue en repli).
 *
 * Entrée : `scripts/fixtures/portfolio_sizing_v2_2026_11_16.json`, sorti de la
 * VRAIE route du back (branche D15, `a629245`, forme v2) avec les vrais `RiskService` et
 * `YFinanceService`, sur une base SQLite d'exemple (titres publics, jamais le
 * vrai portefeuille) ; produit par `gen_portfolio_sizing_2026_11_16.py`. L'ancienne fixture v1
 * (`portfolio_sizing_2026_11_16.json`, `main` `7e839a3`) reste la preuve du repli. Le
 * corps de PRODUCTION a été lu par le MCP le 2026-11-16 et n'est pas figé ici
 * (il porte les lignes du vrai portefeuille) : ce qu'il a établi — la devise
 * du panier — est recoupé sur la fixture, qui sert la même forme.
 *
 * Aucun payload n'est écrit à la main : les cas absents (préfixe de plafond
 * inconnu, raison inconnue, forme illisible) sont DÉRIVÉS d'un payload réel
 * par une seule modification nommée.
 *
 *     node scripts/check-sizing.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { bindingView, buildSizingParams, sizingView } from '../src/utils/portfolioSizing.js';
import { BINDING_KINDS, SIGMA_SOURCE_LABELS, SIZING_REASONS } from '../src/components/portfolio/sizingLabels.js';
import { formatCurrency } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_sizing_v2_2026_11_16.json'), 'utf-8'));
const FX1 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_sizing_2026_11_16.json'), 'utf-8'));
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

const ok200 = Object.entries(FX).filter(([k, v]) => k !== '_provenance' && !v._http_status);
check('quatre réponses 200, toutes en forme v2', [ok200.length, ok200.every(([, v]) => v.shape_version === 'v2')], [4, true]);
check('l’ancienne fixture reste en v1', Object.entries(FX1).filter(([k, v]) => k !== '_provenance' && !v._http_status).every(([, v]) => v.shape_version === 'v1'), true);
check('mesurées en USD (base_currency servie)', ok200.every(([, v]) => v.base_currency === 'USD'), true);
check('portefeuille vide : 404 out_of_coverage réel', [FX.empty_book._http_status, FX.empty_book.error], [404, 'out_of_coverage']);
check('montant nul : 422 réel de la validation', FX.special_amount_zero._http_status, 422);
check('sans montant : whole_shares null, jamais un bloc vide', [FX.diverse.whole_shares, FX.special.whole_shares], [null, null]);
check('special : deux lignes, un sous-jacent (KO)', FX.special.lines_sharing_a_quote_ticker, { KO: ['KO', 'EXKO'] });
check('special : le plafond de secteur a mordu', FX.special.sizing.binding.includes('sector:Information Technology'), true);
check('special : une ligne refusée faute de volatilité', FX.special.sizing.lines_refused, { ZZZQEXEMPLE: 'no_volatility' });
check('special : SPY hors universe, secteur inconnu', FX.special.sizing.lines_without_sector, ['SPY']);

// =============================================================================
section('LA DEVISE DU PANIER EST base_currency, JAMAIS LE SUFFIXE « _eur »');

const big = sizingView(FX.diverse_amount_10000);
const ws = FX.diverse_amount_10000.whole_shares;
check('v2 : les champs servis n’ont plus de suffixe *_eur (D15)', [['amount', 'min_amount', 'invested'].every((k) => k in ws), Object.keys(ws).concat(ws.lines.flatMap(Object.keys)).some((k) => k.endsWith('_eur'))], [true, false]);
check('v1 : le piège existait (*_eur servis en dollars)', ['amount_eur', 'min_amount_eur', 'invested_eur'].every((k) => k in FX1.diverse_amount_10000.whole_shares), true);
check('… et la vue lit la devise servie', big.currency, 'USD');
check('plancher écrit en dollars, au champ servi près', plain(big.basket.minAmountText), plain(formatCurrency(ws.min_amount, 'USD')));
check('aucun montant du panier ne porte le signe euro', [
  big.basket.amountText, big.basket.investedText, big.basket.uninvestedText, big.basket.minAmountText,
  ...big.basket.lines.flatMap((l) => [l.targetAmountText, l.priceText, l.spentText]),
  ...big.basket.floors.map((f) => f.text),
].some((t) => t.includes('€')), false);
check('… mais le signe dollar, oui', big.basket.minAmountText.includes('$'), true);
const noCur = clone(FX.diverse_amount_10000);
noCur.base_currency = null;
check('devise absente : montant nu, jamais un signe deviné', sizingView(noCur).basket.minAmountText.includes('$') || sizingView(noCur).basket.minAmountText.includes('€'), false);
const util = read('src/utils/portfolioSizing.js');
check('le lecteur n’écrit jamais la devise EUR en dur', /'EUR'/.test(util.replace(/\/\*[\s\S]*?\*\//g, '')), false);

// =============================================================================
section('Six titres de six secteurs (exemple diverse)');

const div = sizingView(FX.diverse);
check('état ready', div.state, 'ready');
check('plafonds écrits 20 % et 40 %', [div.lineCapText, div.sectorCapText], ['20 %', '40 %']);
check('les plafonds qui ont mordu, dans l’ordre servi', div.binding.map((b) => [b.label, b.target]), [
  [BINDING_KINDS.line, 'KO'], [BINDING_KINDS.line, 'JNJ'],
]);
check('nombre de passes servi', div.passes, FX.diverse.sizing.passes);
check('lignes dans l’ordre servi, jamais triées', div.rows.map((r) => r.line), Object.keys(FX.diverse.sectors));
check('poids après plafonds = champ servi formaté', div.rows.map((r) => r.afterText), Object.keys(FX.diverse.sectors)
  .map((k) => `${(FX.diverse.sizing.weights[k] * 100).toFixed(2).replace('.', ',')} %`));
check('poids avant plafonds servis à côté', div.rows.find((r) => r.line === 'KO').beforeText,
  `${(FX.diverse.sizing.weights_before_caps.KO * 100).toFixed(2).replace('.', ',')} %`);
check('volatilité en pourcentage déjà servi (pas ×100)', div.rows.find((r) => r.line === 'KO').sigmaText,
  `${FX.diverse.sigma_annualized_pct.KO.toFixed(2).replace('.', ',')} %`);
check('secteurs en français, depuis la seule table du front', div.rows.find((r) => r.line === 'MSFT').sectorText, 'Technologies de l’information');
check('aucun sous-jacent partagé : aucune phrase', div.sharedGroups, []);
check('aucun secteur inconnu : aucune phrase (0 mesuré non affiché)', [div.linesWithoutSector, div.uncappedWeightText], [[], null]);
check('source du σ traduite', div.sigmaSourceLabel, SIGMA_SOURCE_LABELS.position_own_history_annualized);
check('sans montant : aucun panier', div.basket, null);
check('date du calcul en français', div.asOfText, '13/11/2026');

// =============================================================================
section('Les cas de contrat (exemple special)');

const sp = sizingView(FX.special);
check('sous-jacent partagé nommé', sp.sharedGroups, [{ underlying: 'KO', members: ['KO', 'EXKO'] }]);
check('plafond de secteur traduit', sp.binding.find((b) => b.kind === 'sector'), {
  code: 'sector:Information Technology', kind: 'sector', label: BINDING_KINDS.sector, target: 'Technologies de l’information',
});
const z = sp.rows.find((r) => r.line === 'ZZZQEXEMPLE');
check('ligne refusée : ni poids avant ni poids après, jamais 0 %', [z.refused, z.beforeText, z.afterText], [true, null, null]);
check('… sa raison traduite', z.refusedLabel, SIZING_REASONS.no_volatility);
check('… et sa volatilité absente dite « — »', z.sigmaText, '—');
const spy = sp.rows.find((r) => r.line === 'SPY');
check('secteur inconnu : « non classé », pas un tiret', spy.sectorText, 'non classé');
check('poids hors plafond de secteur compté et écrit', [sp.linesWithoutSector, sp.uncappedWeightText], [['SPY'], '20,00 %']);
check('totaux par secteur : SPY n’y est pas', sp.bySector.map((s) => s.key).includes(null), false);
check('totaux par sous-jacent dans l’ordre servi', sp.byUnderlying.map((u) => u.key), Object.keys(FX.special.sizing.by_underlying));

// =============================================================================
section('Le panier : sous le plancher et au-dessus');

const small = sizingView(FX.special_amount_500).basket;
check('500 $ : aucune action entière nulle part', small.nothingBought, true);
check('… rien d’investi, et le non-investi est le montant', [plain(small.investedText), plain(small.uninvestedText)], ['$ 0,00', '$ 500,00']);
check('… aucun écart de poids inventé (null servi)', small.maxDriftText, '—');
check('… poids obtenus absents, jamais 0 %', small.lines.every((l) => l.weightAfterText === '—'), true);
check('… le plancher dit à partir de combien', plain(small.minAmountText), plain(formatCurrency(FX.special_amount_500.whole_shares.min_amount, 'USD')));
check('… sept lignes à zéro action, dans l’ordre servi', small.zeroShareLines, FX.special_amount_500.whole_shares.zero_share_lines);
check('… la ligne refusée n’entre pas dans le panier', small.lines.some((l) => l.line === 'ZZZQEXEMPLE'), false);
check('10 000 $ : des actions partout, aucune ligne à zéro', [big.basket.nothingBought, big.basket.zeroShareLines], [false, []]);
check('… nombres d’actions entiers, servis', big.basket.lines.map((l) => l.shares), ws.lines.map((l) => l.shares));
check('… plancher par ligne dans l’ordre servi', big.basket.floors.map((f) => f.line), Object.keys(ws.min_amount_per_line));

// =============================================================================
section('Le repli v1 : le front se déploie AVANT le back');

// v1 réel (fixture de `main`) : mêmes montants servis sous les anciens noms.
const w1 = FX1.diverse_amount_10000.whole_shares;
const b1 = sizingView(FX1.diverse_amount_10000).basket;
check('v1 réel : le plancher se lit sous `min_amount_eur`', plain(b1.minAmountText), plain(formatCurrency(w1.min_amount_eur, 'USD')));
check('v1 réel : le prix de la première ligne se lit sous `price_eur`', plain(b1.lines[0].priceText), plain(formatCurrency(w1.lines[0].price_eur, 'USD')));
check('v1 réel : aucun montant du panier n’est un tiret', [b1.amountText, b1.investedText, b1.uninvestedText, b1.minAmountText, ...b1.lines.flatMap((l) => [l.targetAmountText, l.priceText, l.spentText])].includes('—'), false);
// Dérivé du v2 réel par UNE modification nommée : remettre les noms v1.
const RENAME = { amount: 'amount_eur', invested: 'invested_eur', uninvested: 'uninvested_eur', min_amount: 'min_amount_eur',
  min_amount_per_line: 'min_amount_per_line_eur', target_amount: 'target_amount_eur', price: 'price_eur', spent: 'spent_eur' };
const renamed = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [RENAME[k] ?? k, v]));
const asV1 = clone(FX.diverse_amount_10000);
asV1.shape_version = 'v1';
asV1.whole_shares = { ...renamed(asV1.whole_shares), lines: asV1.whole_shares.lines.map(renamed) };
check('v2 renommé en v1 : la vue du panier est identique', sizingView(asV1).basket, big.basket);
const both = clone(FX.diverse_amount_10000);
both.whole_shares.price_eur = 1;
both.whole_shares.lines[0].price_eur = 1;
check('les deux noms servis : le nom v2 prime', sizingView(both).basket, big.basket);

// =============================================================================
section('Le portefeuille vide est une valeur, et les cas dérivés');

const empty = sizingView({ unavailable: true, detail: FX.empty_book.detail });
check('404 out_of_coverage → état unavailable, phrase du back telle quelle', [empty.state, empty.detail], ['unavailable', FX.empty_book.detail]);
check('préfixe de plafond inconnu : aucun libellé inventé', bindingView('futur:X').label, null);
const unknownReason = clone(FX.special);
unknownReason.sizing.lines_refused.ZZZQEXEMPLE = 'raison_future';
const ur = sizingView(unknownReason).rows.find((r) => r.line === 'ZZZQEXEMPLE');
check('raison de refus inconnue : code gardé, aucune phrase', [ur.refusedLabel, ur.refusedReason], [null, 'raison_future']);
check('corps sans sizing → malformed', sizingView({ shape_version: 'v2' }).state, 'malformed');
check('rien du tout → malformed', sizingView(null).state, 'malformed');
check('les phrases de raison sont distinctes', new Set(Object.values(SIZING_REASONS)).size, Object.keys(SIZING_REASONS).length);

// =============================================================================
section('La saisie → les paramètres');

check('virgule française acceptée', buildSizingParams({ amount: '1 000,5' }).params, { amount: 1000.5 });
check('montant nul refusé côté écran (la route le refuse en 422)', buildSizingParams({ amount: '0' }).errors, ['amount']);
check('montant illisible refusé', buildSizingParams({ amount: 'abc' }).errors, ['amount']);
check('case vide : aucun paramètre, donc aucun panier', buildSizingParams({ amount: '  ' }).params, {});

// =============================================================================
section('Aucune consigne, aucun calcul, aucune couleur de jugement');

// La liste vit ICI et nulle part ailleurs : un module ne peut pas citer les mots
// qu'il interdit.
const FORBIDDEN = [
  'acheter', 'achète', 'vendre', 'vends', 'conseil', 'conseillé', 'recommandé', 'recommande',
  'favorable', 'défavorable', 'optimal', 'optimale', 'idéal', 'idéale', 'risqué', 'dangereux',
  'surpondérer', 'sous-pondérer', 'renforcer', 'alléger', 'bon', 'mauvais', 'meilleur', 'pire',
];
const FILES = [
  'src/utils/portfolioSizing.js',
  'src/components/portfolio/sizingLabels.js',
  'src/components/portfolio/SizingSection.jsx',
  'src/hooks/usePortfolioSizing.js',
];
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const wordRe = (w) => new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'iu');
check('contrôle du contrôle : la liste porte des mots accentués', FORBIDDEN.some((w) => /[éèà]/.test(w)), true);
check('… témoin positif accentué', wordRe('défavorable').test('un poids défavorable'), true);
check('… témoin négatif (« bon » dans « bonne » et « abonné »)', [wordRe('bon').test('abonné'), wordRe('bon').test('bonne')], [false, false]);
for (const f of FILES) {
  const raw = read(f);
  const src = stripComments(raw);
  check(`${f} : aucun mot de jugement`, FORBIDDEN.filter((w) => wordRe(w).test(src)), []);
  check(`${f} : ni teinte sémantique, ni hex, ni flèche`, /semantic-(positive|negative|warning)|#[0-9a-fA-F]{3,6}\b|TrendBadge|TrendingUp|TrendingDown/.test(raw), false);
  check(`${f} : aucun tri`, /\.sort\(/.test(src), false);
}
const utilSrc = stripComments(util);
check('le lecteur ne divise ni ne multiplie aucune valeur servie', /[\w)\]]\s+[*/]\s+[\w(]/.test(utilSrc), false);
check('… et le contrôle trouverait une division', /[\w)\]]\s+[*/]\s+[\w(]/.test('const r = spent / amount;'), true);
check('aucun « || 0 » : une absence n’est pas zéro', FILES.some((f) => /\|\|\s*0\b/.test(stripComments(read(f)))), false);
const page = read('src/pages/PortfolioPage.jsx');
// F1-f-2 : la barre locale est partie, le sous-onglet vient de l'adresse et
// `PANELS` associe sa clé à son panneau ; `active` câble toujours le hook.
check('sous-onglet déclaré dans PANELS', /id: 'taille'/.test(page), true);
check('… et rendu par SizingSection, hook ouvert', /id: 'taille', Panel: \(\) => <SizingSection active \/>/.test(page), true);
const api = read('src/lib/api.js');
check('fetchPortfolioSizing intercepte le SEUL 404 out_of_coverage', /portfolio\/sizing[\s\S]{0,300}status === 404 && body\?\.error === 'out_of_coverage'/.test(api), true);
const pkg = JSON.parse(read('package.json'));
check('check:sizing déclaré dans package.json', pkg.scripts['check:sizing'], 'node scripts/check-sizing.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
