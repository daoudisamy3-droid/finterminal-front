/**
 * Les dividendes par pays au format 2047 (F53) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/dividendes_pays_2026_12_01.json`, produite par la VRAIE
 * route `GET /api/v1/portfolio/dividends/by-country` du back avec le vrai change
 * BCE sur des dividendes d'EXEMPLE (`gen_dividendes_pays_2026_12_01.py`).
 *
 *     node scripts/check-dividendes-pays.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { dividendsByCountryView } from '../src/utils/dividendsByCountry.js';
import { COLUMNS_2047 } from '../src/components/portfolio/dividendsByCountryLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'dividendes_pays_2026_12_01.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');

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
const view = (k) => dividendsByCountryView(FX[k].body);
const flat = (s) => s.replace(/\s/g, ' ');

console.log('La fixture sort de la vraie route');
check('quatre réponses à 200', ['lines', 'profile_mute', 'ecb_mute', 'empty'].map((k) => FX[k]._http_status), [200, 200, 200, 200]);

console.log('\nLes lignes du formulaire, dans l’ordre');
check('203 à 207', COLUMNS_2047.map((c) => c.label.slice(0, 3)).filter((n) => /^\d/.test(n)), ['203', '204', '205', '206', '207']);
check('la 205 est dite plafond', COLUMNS_2047.find((c) => c.label.startsWith('205')).label.includes('Plafond'), true);
const v = view('lines');
check('une ligne par dividende, ordre servi', v.lines.map((r) => `${r.ticker} ${r.paidOn}`), FX.lines.body.lines.map((r) => `${r.ticker} ${r.paid_on.split('-').reverse().join('/')}`));
check('pays en français', v.lines.map((r) => r.country), ['Royaume-Uni', 'Danemark', 'Suisse', '—', 'États-Unis']);
check('origine du pays', [v.lines[0].countryNote.includes('certificat américain'), v.lines[2].countryNote.includes('ISIN'), v.lines[3].countryNote], [true, true, null]);
check('taux en pourcentage', flat(v.lines[0].l204), '17,6 %');
check('203 et 205 à quatre décimales', [v.lines[0].l203, v.lines[0].l205].map((s) => /,\d{4}/.test(s)), [true, true]);

console.log('\nUne retenue absente reste « — »');
check('206 et 207 absentes, jamais 0', v.lines.map((r) => [r.l206, r.l207]), v.lines.map(() => ['—', '—']));
check('raison dite', v.lines.every((r) => r.l206Note === 'non saisie'), true);
check('aucun excédent annoncé', v.lines.every((r) => r.excess === null), true);

console.log('\nRetenue saisie');
const w = view('withholding').lines;
check('206, 207 et excédent', [flat(w[0].l206), flat(w[0].l207), flat(w[0].excess)], ['4,0000 €', '1,9360 €', '2,0640 €']);
check('au-delà de 15 % : dit', w[0].caveats.some((t) => t.includes('15 % du brut')), true);

console.log('\nRaisons et points à vérifier en clair');
check('pays sans taux', v.lines[2].reasons, ['pas de taux transcrit pour ce pays : aucun plafond calculé']);
check('sans ISIN', v.lines[3].reasons, ['dividende saisi sans code ISIN : pays inconnu']);
check('statut ADR inconnu', view('profile_mute').lines[0].reasons[0].includes('certificat'), true);
check('BCE muette', view('ecb_mute').lines[0].reasons.some((t) => t.includes('BCE')), true);
check('BCE muette : 203 absent', view('ecb_mute').lines[0].l203, '—');
check('ADR sans témoin SEC', v.lines[1].caveats.some((t) => t.includes('SEC')), true);
check('deux points généraux avec leur source', v.toVerify.map((i) => i.source), ['Brochure de l’impôt sur le revenu 2026 (revenus étrangers), page 4, folio 368', 'Notice de la 2047 (2026), page 1, NOTA']);
const texts = ['lines', 'profile_mute', 'ecb_mute', 'withholding'].map((k) => JSON.stringify(view(k)).replace(/"(key|id)":"[^"]*",?/g, ''));
check('ni code ni champ ni fichier à l’écran', texts.some((t) => /\.md\b|adr_|_notice|_entered|_deposited|_unknown|no_isin|no_ecb|_15pct/.test(t)), false);
check('code inconnu : toujours dit', dividendsByCountryView({ lines: [{ country_unavailable_reason: 'nouveau', to_verify: ['autre'] }], to_verify: [] }).lines.map((r) => [r.reasons, r.caveats]), [[['donnée non disponible'], ['un point à vérifier sur cette ligne']]]);

console.log('\nLes autres états');
check('aucun dividende', view('empty').lines.length, 0);
check('chargement, erreur, corps illisible',
  [dividendsByCountryView(undefined, { isLoading: true }).state, dividendsByCountryView(undefined, { isError: true }).state, dividendsByCountryView({}).state],
  ['loading', 'failed', 'malformed']);

console.log('\nLecture seule, aucun total, aucun impôt');
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = [
  'src/utils/dividendsByCountry.js',
  'src/components/portfolio/DividendsByCountryCard.jsx',
  'src/hooks/useDividendsByCountry.js',
].map((p) => strip(read(p))).join('\n');
check('aucune somme, aucun tri', /\.reduce\(|\.sort\(|\+=\s*r\./.test(code), false);
check('aucune écriture', /useMutation|\.post\(|\.put\(|createTransaction/i.test(code), false);
check('aucune couleur sémantique', /semantic-|TrendBadge/.test(code), false);
check('la page le monte', read('src/pages/PortfolioPage.jsx').includes('<DividendsByCountryCard />'), true);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
