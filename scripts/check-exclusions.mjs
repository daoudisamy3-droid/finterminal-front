/**
 * Vérification de la page Exclusions : `/exclusions/check`,
 * `/exclusions/sources` et `/exclusions`.
 *
 * Entrées :
 * - `scripts/fixtures/exclusions_2026_11_16.json`, sorti des VRAIES routes du
 *   back sur des bases d'exemple (sociétés et symboles fictifs), produit par
 *   `gen_exclusions_2026_11_16.py` ;
 * - `scripts/fixtures/exclusions_prod_2026_11_16.json`, les corps de
 *   PRODUCTION lus par le MCP le 2026-11-16.
 *
 * Aucun payload n'est écrit à la main : les cas absents (méthode ou issue
 * inconnue, forme illisible) sont DÉRIVÉS d'un payload réel par une seule
 * modification nommée.
 *
 *     node scripts/check-exclusions.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  EXCL_FAILED,
  EXCL_IDLE,
  EXCL_MALFORMED,
  EXCL_PENDING,
  EXCL_READY,
  EXCL_UNREACHABLE,
  MAX_SYMBOLS,
  checkView,
  entriesView,
  membershipView,
  parseSymbols,
  sourcesView,
} from '../src/utils/exclusions.js';
import {
  EXCLUSION_REFUSALS,
  EXCLUSION_SOURCES,
  MATCH_METHODS,
  REFUSED_SOURCES,
  SOURCE_NEVER_READ,
  SOURCE_OUTCOMES,
} from '../src/components/exclusions/exclusionLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'exclusions_2026_11_16.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'exclusions_prod_2026_11_16.json'), 'utf-8'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);

// =============================================================================
section('Saisie des symboles');
{
  check('normalisée comme la route, dédoublonnée', parseSymbols(' rio, eog;RIO\nAIXA.de '), { symbols: ['RIO', 'EOG', 'AIXA.DE'], dropped: 0 });
  check('saisie vide → aucun symbole', parseSymbols(' , ; '), { symbols: [], dropped: 0 });
  const many = Array.from({ length: 53 }, (_, i) => `S${i}`).join(',');
  const p = parseSymbols(many);
  check('coupe à 50 COMPTÉE (le back coupe en silence)', [p.symbols.length, p.dropped], [MAX_SYMBOLS, 3]);
  check('borne = MAX_SYMBOLS de la route du back', MAX_SYMBOLS, 50);
  check('aucune saisie → idle, jamais une réponse', checkView(undefined, { idle: true }).state, EXCL_IDLE);
}

// =============================================================================
section('Production — /exclusions/check (BA, GOOGL, EOG)');
{
  const v = checkView(PROD.check);
  check('ready', v.state, EXCL_READY);
  check('sept listes sur sept : réponse complète', [v.complete, v.coverage], [true, 'Les 7 listes suivies ont été lues.']);
  check('ordre des titres SERVI', v.rows.map((r) => r.symbol), ['BA', 'GOOGL', 'EOG']);
  check('BA : sur 2 listes', v.rows[0].status, 'sur 2 liste(s) publiée(s)');
  check('EOG : le « non » dit sur combien de listes il s’appuie', v.rows[2].status, 'sur aucune des 7 listes lues');
  const [afsc, klp] = v.rows[0].memberships;
  check('motif publié mot pour mot, jamais traduit', [afsc.reason, klp.reason], ['Divestment Shortlist; Occupations', 'Controversial weapons']);
  check('méthode traduite, la plus forte en tête', [afsc.method, klp.method], [MATCH_METHODS.isin_exact, MATCH_METHODS.name_clean]);
  check('éventail servi verbatim', [afsc.notes, klp.notes], ['éventail 17', 'éventail 18']);
  check('nom de la source par sa clé', [afsc.source, klp.source], [EXCLUSION_SOURCES.afsc, EXCLUSION_SOURCES.klp]);
  check('deux dates côte à côte : la liste, notre lecture', [afsc.listDate, afsc.snapshotDate], ['31/07/2025', '08/11/2026']);
  check('ISIN servi', afsc.isin, 'US0970231058');
  check('pièce publiée = URL servie', afsc.evidenceUrl, PROD.check.data.symbols[0].memberships[0].evidence_url);
  check('réserves du back verbatim, les quatre', v.caveats, PROD.check.data.caveats);
  check('hors périmètre religieux dit verbatim', v.outOfScope, 'hors de ce périmètre : vérifié à la main sur Musaffa');
}

// =============================================================================
section('Base d’exemple — /exclusions/check, une source jamais lue');
{
  const v = checkView(FX.check);
  const d = FX.check.data;
  check('la route a mis les symboles en majuscules', v.rows.map((r) => r.symbol), ['EXA', 'EXB', 'EXC', 'EXD']);
  check('incomplet : un_sc jamais ingérée', [v.complete, d.coverage.sources_missing], [false, ['un_sc']]);
  check('la phrase de couverture nomme la liste manquante', v.coverage,
    `Réponse incomplète : 6 liste(s) lue(s) sur 7. Manque : ${EXCLUSION_SOURCES.un_sc}. Pour ces listes-là, rien n’a été vérifié.`);
  check('un « non » incomplet le dit sur la ligne même', v.rows[3].status, 'sur aucune des 6 listes lues — 1 non lue(s)');
  check('EXA : deux listes, ISIN puis nom nettoyé', v.rows[0].memberships.map((m) => m.method), [MATCH_METHODS.isin_exact, MATCH_METHODS.name_clean]);
  check('EXB : symbole publié', v.rows[1].memberships.map((m) => m.method), [MATCH_METHODS.ticker_exact]);
  check('EXC réintégrée : la route ne la sert plus → aucune liste', [v.rows[2].excluded, v.rows[2].memberships.length], [false, 0]);
  check('KLP ne date pas sa liste → tiret, jamais la date de lecture', v.rows[0].memberships[1].listDate, '—');
  const noRows = checkView(FX.check_no_base_rows);
  check('base sans aucune liste : pas un « non », rien n’a été vérifié', [noRows.complete, noRows.rows[0].status],
    [false, 'aucune liste lue : rien n’a été vérifié']);
  check('aucun symbole envoyé → refus no_symbol', [checkView(FX.check_empty).state, checkView(FX.check_empty).reason], [EXCL_UNREACHABLE, 'no_symbol']);
  check('no_symbol a son libellé propre', Boolean(EXCLUSION_REFUSALS.no_symbol), true);
}

// =============================================================================
section('/exclusions/check — les listes lues mais pas relues (F74)');
{
  const R = JSON.parse(readFileSync(join(HERE, 'fixtures', 'exclusions_relecture_2026_12_05.json'), 'utf-8'));
  const stale = (k) => checkView(R[k]).notReverified;
  check('une source en retard : nom français, date, âge, liste toujours utilisée', stale('one_late'),
    [`${EXCLUSION_SOURCES.ohchr} : dernière vérification le 08/11/2026 (il y a 27 j). Sa dernière liste lue reste celle utilisée.`]);
  check('deux sources : une phrase chacune, ordre SERVI', stale('two_late').map((l) => l.split(' : ')[0]),
    [EXCLUSION_SOURCES.klp, EXCLUSION_SOURCES.ohchr]);
  check('liste vide → aucune phrase', stale('all_fresh'), []);
  check('à la limite servie (10 j) → aucune phrase', stale('at_limit'), []);
  check('source sans date de vérification : dit, jamais un âge', stale('undated'),
    [`${EXCLUSION_SOURCES.afsc} : date de dernière vérification inconnue. Sa dernière liste lue reste celle utilisée.`]);
  check('null → non dit, jamais « toutes relues »', stale('not_said'),
    ['Le serveur ne dit pas si chaque liste a été vérifiée récemment.']);
  check('serveur d’avant le champ (production du 16/11) → rien', checkView(PROD.check).notReverified, []);
  const g = structuredClone(R.one_late);
  g.data.coverage.sources_not_reverified[0].source = 'inconnue';
  check('source inconnue → jamais la clé brute', checkView(g).notReverified[0].startsWith('source non répertoriée par l’écran : '), true);
  const h = structuredClone(R.one_late);
  h.data.coverage.sources_not_reverified = 'oui';
  check('forme illisible → non dit', checkView(h).notReverified, stale('not_said'));
  const P = JSON.parse(readFileSync(join(HERE, 'fixtures', 'exclusions_relecture_prod_2026_12_05.json'), 'utf-8'));
  check('production du 05/12 : OHCHR dite, mêmes mots que la vraie route', checkView(P).notReverified, stale('one_late'));
  check('la couverture reste celle servie', checkView(P).coverage, 'Les 7 listes suivies ont été lues.');
  check('la page écrit ces phrases',read('src/pages/ExclusionsPage.jsx').includes('view.notReverified'), true);
}

// =============================================================================
section('Base injoignable — sortie des vraies routes');
{
  for (const k of ['check', 'sources', 'entries']) {
    const fn = { check: checkView, sources: sourcesView, entries: entriesView }[k];
    const v = fn(FX.unreachable[k]);
    check(`${k} → unreachable, PAS une liste vide ni un « non »`, [v.state, v.reason], [EXCL_UNREACHABLE, 'store_unreachable']);
  }
  check('le refus dit que ce n’est pas un « non »', /PAS une absence d’exclusion/.test(EXCLUSION_REFUSALS.store_unreachable.detail), true);
  check('chargement → pending', checkView(undefined, { isLoading: true }).state, EXCL_PENDING);
  check('erreur réseau → failed', sourcesView(undefined, { isError: true }).state, EXCL_FAILED);
  check('forme illisible → malformed', checkView({ source: 'database', data: { symbols: null } }).state, EXCL_MALFORMED);
  check('source inattendue → malformed', entriesView({ source: 'yfinance', data: {} }).state, EXCL_MALFORMED);
}

// =============================================================================
section('Production — /exclusions/sources');
{
  const v = sourcesView(PROD.sources);
  check('ready, sept sources dans l’ordre servi', v.sources.map((s) => s.key), PROD.sources.data.sources.map((s) => s.source));
  check('sept lues sur sept', v.readCount, 7);
  check('libellé SERVI, pas celui de la table', v.sources[0].label, 'AFSC Investigate — jeu public');
  check('AFSC : âge de la LISTE, pas de notre lecture', v.sources[0].listDate, '31/07/2025 (il y a 473 j)');
  check('relevée le : notre écriture, à part',v.sources[0].snapshotDate, '08/11/2026');
  check('OHCHR muette : sa dernière liste reste servie, dit', v.sources[1].outcome, SOURCE_OUTCOMES.unreachable);
  check('erreur servie verbatim', v.sources[1].error, PROD.sources.data.sources[1].last_error);
  check('KLP : drapeau « daté par la source » dit tel quel', v.sources[2].datesItsFile, 'non');
  check('entrées comptées en fr-FR', v.sources[6].rows, '3 341');
  check('note servie verbatim', v.sources[1].note, PROD.sources.data.sources[1].note);
  check('six sources écartées, motif verbatim', v.refused.map((r) => r.reason), PROD.sources.data.refused.map((r) => r.reason));
  check('chaque source écartée a un nom (aucune clé brute)', v.refused.every((r) => r.label !== r.key && r.label !== 'source écartée'), true);
  check('deux régimes de date : phrase servie', v.twoDates, PROD.sources.data.convention.two_date_regimes);
}

// =============================================================================
section('Base d’exemple — /exclusions/sources, les quatre issues et la source jamais lue');
{
  const v = sourcesView(FX.sources);
  const byKey = Object.fromEntries(v.sources.map((s) => [s.key, s]));
  check('six lues sur sept', v.readCount, 6);
  check('quatre issues traduites et distinctes',
    ['eu_fsf', 'afsc', 'ohchr', 'ofac_ns_cmic'].map((k) => byKey[k].outcome),
    [SOURCE_OUTCOMES.written, SOURCE_OUTCOMES.unchanged, SOURCE_OUTCOMES.unreachable, SOURCE_OUTCOMES.refused]);
  check('libellés d’issue distincts', new Set(Object.values(SOURCE_OUTCOMES)).size, 4);
  check('un_sc jamais lue : dit, pas « — »', [byKey.un_sc.outcome, byKey.un_sc.rows, byKey.un_sc.snapshotDate], [SOURCE_NEVER_READ, '—', '—']);
  check('KLP sans date de liste → tiret, jamais notre date', byKey.klp.listDate, '—');
  const empty = sourcesView(FX.sources_empty);
  check('base vide : sept jamais lues', [empty.readCount, empty.sources.every((s) => s.outcome === SOURCE_NEVER_READ)], [0, true]);
  const g = structuredClone(FX.sources);
  g.data.sources[0].last_outcome = 'nouvelle_issue';
  check('issue inconnue → rien (jamais la clé brute)', sourcesView(g).sources[0].outcome, null);
  const h = structuredClone(PROD.sources);
  h.data.refused[0].source = 'inconnue';
  check('source écartée inconnue → libellé générique, motif gardé', [sourcesView(h).refused[0].label, sourcesView(h).refused[0].reason], ['source écartée', PROD.sources.data.refused[0].reason]);
}

// =============================================================================
section('/exclusions/sources — relevée le et vérifiée le (checked_on)');
{
  const FX2 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'exclusions_sources_2026_11_28.json'), 'utf-8'));
  const byKey = Object.fromEntries(sourcesView(FX2.sources).sources.map((s) => [s.key, s]));
  check('liste inchangée : relevée et vérifiée sont deux jours', [byKey.afsc.snapshotDate, byKey.afsc.checkedOn], ['08/11/2026', '14/11/2026']);
  check('source jamais lue : tiret, jamais la date du jour', byKey.un_sc.checkedOn, '—');
  check('réponse sans le champ (production du 16/11) → tiret, jamais la date de relevé', sourcesView(PROD.sources).sources[0].checkedOn, '—');
  const page = read('src/pages/ExclusionsPage.jsx');
  check('les deux colonnes sont nommées', ["'Liste relevée le'", "'Vérifiée le'", 's.checkedOn'].every((t) => page.includes(t)), true);
  check('plus aucun « lue le » à l’écran', /lue le/i.test(page), false);
}

// =============================================================================
section('/exclusions — les entrées et la fenêtre');
{
  const p = entriesView(PROD.list);
  check('production : 5 sur 5 029, coupe dite', [p.truncated, p.window],
    [true, '5 entrées affichées sur 5 029 : la liste est coupée. Cherche un nom ou choisis une source pour voir le reste.']);
  check('ordre SERVI (par nom, côté back)', p.rows.map((r) => r.companyName), PROD.list.data.entries.map((e) => e.company_name));
  check('motif publié verbatim', p.rows[0].reason, 'The Myanmar (Sanctions) Regulations 2021');
  check('aucun identifiant → aucune ligne d’identifiants', p.rows[0].ids, null);
  const all = entriesView(FX.entries);
  check('base d’exemple : neuf, toutes affichées', [all.truncated, all.window], [false, '9 entrée(s), toutes affichées.']);
  const withIds = all.rows.find((r) => r.ids);
  check('ISIN et symbole publiés quand la source les sert', withIds.ids, 'ISIN US0000000002 · symbole EXA');
  check('coupe à 3 sur 9', entriesView(FX.entries_cut).window, '3 entrées affichées sur 9 : la liste est coupée. Cherche un nom ou choisis une source pour voir le reste.');
  check('filtre source : seulement KLP', entriesView(FX.entries_klp).rows.every((r) => r.source === EXCLUSION_SOURCES.klp), true);
  check('recherche « usine » : deux listes, même nom publié', entriesView(FX.entries_q).rows.map((r) => r.source), [EXCLUSION_SOURCES.eu_fsf, EXCLUSION_SOURCES.uk_fcdo]);
  check('recherche sans résultat : dite avec le terme',
    entriesView(FX.entries_q_none, {}, { q: 'introuvable' }).window, 'Aucun nom publié ne contient « introuvable ».');
  check('filtre sur une source jamais lue → unknown_source', entriesView(FX.entries_unknown).reason, 'unknown_source');
  check('aucune liste ingérée → no_rows, pas une liste vide', [entriesView(FX.entries_empty).state, entriesView(FX.entries_empty).reason], [EXCL_UNREACHABLE, 'no_rows']);
  check('quatre refus distincts', new Set(Object.values(EXCLUSION_REFUSALS).map((r) => r.title)).size, 4);
}

// =============================================================================
section('Lecteur de rapprochement — cas dérivés');
{
  const base = PROD.check.data.symbols[0].memberships[0];
  check('méthode inconnue → rien', membershipView({ ...base, match_method: 'xyz' }).method, null);
  check('approx_human : date de confirmation dite',
    membershipView({ ...base, match_method: 'approx_human', match_validated_at: '2026-11-02T10:00:00+00:00' }).validatedOn, '02/11/2026');
  check('URL non http → aucun lien', membershipView({ ...base, evidence_url: 'javascript:alert(1)' }).evidenceUrl, null);
  check('source inconnue → null (l’écran dit « non répertoriée »)', membershipView({ ...base, source: 'xyz' }).source, null);
  check('cinq méthodes traduites et distinctes', [Object.keys(MATCH_METHODS), new Set(Object.values(MATCH_METHODS)).size],
    [['isin_exact', 'ticker_exact', 'name_exact', 'name_clean', 'approx_human'], 5]);
  check('les méthodes = celles que le back déclare', Object.keys(MATCH_METHODS), PROD.check.data.convention.match_methods);
  check('sept sources nommées = celles que le back sert', Object.keys(EXCLUSION_SOURCES).sort(), PROD.sources.data.sources.map((s) => s.source).sort());
  check('six sources écartées nommées = celles que le back sert', Object.keys(REFUSED_SOURCES).sort(), PROD.sources.data.refused.map((r) => r.source).sort());
}

// =============================================================================
section('Ce que l’écran s’interdit');
{
  const FILES = ['src/pages/ExclusionsPage.jsx', 'src/utils/exclusions.js', 'src/components/exclusions/exclusionLabels.js', 'src/hooks/useExclusions.js'];
  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const raw = FILES.map((f) => stripComments(read(f))).join('\n');
  // Deux exceptions MESURÉES, épinglées par leur compte plutôt que de retirer le
  // mot de la liste : `halal_verdict` est le nom du champ servi (jamais affiché,
  // c'est sa phrase verbatim qui l'est), et « Conseil de sécurité » est le nom
  // propre de l'organe de l'ONU qui publie la liste.
  check('exception : le champ halal_verdict, lu une seule fois', (raw.match(/halal_verdict/g) || []).length, 1);
  check('exception : « Conseil de sécurité », une seule fois', (raw.match(/Conseil de sécurité/g) || []).length, 1);
  const served = raw.replace(/halal_verdict/g, '').replace(/Conseil de sécurité/g, '');
  const FORBIDDEN = ['halal', 'haram', 'licite', 'illicite', 'conforme', 'interdit', 'autorisé', 'acheter', 'vendre', 'éviter', 'recommandé', 'recommandation', 'conseil', 'sûr', 'dangereux', 'risqué', 'bon', 'mauvais', 'propre', 'sale', 'éthique', 'contraire'];
  const hits = FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(served));
  check('aucun mot de jugement', hits, []);
  check('témoin accentué positif', /(^|[^\p{L}])éthique([^\p{L}]|$)/iu.test('une liste éthique'), true);
  check('témoin négatif (pas de sous-chaîne)', /(^|[^\p{L}])sale([^\p{L}]|$)/iu.test('salaire'), false);
  check('la liste contient des mots accentués', FORBIDDEN.some((w) => /[éûè]/.test(w)), true);
  check('aucune teinte sémantique', /semantic-(positive|negative|warning)/.test(served), false);
  check('aucune flèche ni badge', /TrendBadge|TrendingUp|TrendingDown|ArrowUp|ArrowDown|CheckCircle|XCircle/.test(served), false);
  check('aucun hexadécimal', /#[0-9a-fA-F]{3,6}\b/.test(served), false);
  check('aucun tri', /\.sort\(/.test(served), false);
  check('aucun appel d’écriture vers les listes', /apiClient\.(post|put|patch|delete)\(['"`]\/api\/v1\/exclusions/.test(read('src/lib/api.js')), false);
  check('trois routes branchées', ["/api/v1/exclusions/check'", "/api/v1/exclusions/sources'", "/api/v1/exclusions'"].every((p) => read('src/lib/api.js').includes(p)), true);
  check('chaque lien externe porte rel noopener', (read('src/pages/ExclusionsPage.jsx').match(/target="_blank"/g) || []).length,
    (read('src/pages/ExclusionsPage.jsx').match(/rel="noopener noreferrer"/g) || []).length);
  // F1-c : l'écran est au registre de main.jsx, l'adresse vient du manifeste.
  check('page routée', read('src/main.jsx').includes("'/exclusions': ExclusionsPage,"), true);
  // F1-d : la barre latérale est partie ; l'onglet vient du manifeste, que la coquille lit.
  check('page dans les onglets de la coquille', /key: 'exclusions',\s*num: 8,/.test(read('src/navigation/manifest.js')) && read('src/components/shell/MainTabs.jsx').includes('NAV.map'), true);
  check('page dans le smoke', read('scripts/smoke-pages.mjs').includes("'/exclusions'"), true);
}

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
