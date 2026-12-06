/**
 * F28 — pages Marchés : la séance de chaque cours et la variation absente.
 *
 * Fixture : `fixtures/markets_session_2026_11_28.json`, sortie des vraies
 * routes du back (`gen_markets_session_2026_11_28.py`).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { dayCounts, dayCountsValue } from '../src/utils/dayCounts.js';
import { changeReason, closesBasisGroups, discardedQuotes, missingChanges, sessionDay, sessionLabel } from '../src/utils/marketSession.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_session_2026_11_28.json'), 'utf-8'));

let n = 0;
let failed = 0;
const ok = (cond, label) => {
  n += 1;
  if (!cond) {
    failed += 1;
    console.log(`ECHEC ${label}`);
  }
};

// --- chaque entrée servie porte une date qui se lit
for (const key of ['indices', 'forex', 'commodities']) {
  const entries = Object.entries(F[key].body.data);
  ok(F[key].http_status === 200 && entries.length > 0, `${key} servi`);
  for (const [name, e] of entries) {
    ok(sessionLabel(e.price_date) === `Séance du ${e.price_date.slice(8, 10)}/${e.price_date.slice(5, 7)}`, `${key} ${name} daté`);
    ok(changeReason(e) === null, `${key} ${name} : variation servie, aucune raison`);
  }
}

// --- les variations retirées sont nommées, avec leur raison française
const PHRASES = {
  previous_close_unavailable: 'clôture précédente non servie par la source',
  official_quote_unavailable: 'cotation officielle non servie par la source',
};
let withheld = 0;
for (const key of ['indices', 'forex', 'commodities']) {
  for (const [name, e] of Object.entries(F[`${key}_sans_variation`].body.data)) {
    if (e.percent_change !== null) continue;
    withheld += 1;
    ok(e.change === null, `${key} ${name} : écart nul aussi`);
    ok(changeReason(e) === PHRASES[e.change_unavailable_reason], `${key} ${name} : raison traduite`);
  }
}
ok(withheld === Object.keys(F._withheld).length, 'chaque symbole amputé sort sans variation');

const idx = F.indices_sans_variation.body.data;
const groups = missingChanges(Object.entries(idx).map(([label, entry]) => ({ label, entry })));
ok(groups.length === 2, 'deux raisons, deux groupes');
ok(groups.some((g) => g.labels.includes('DAX')) && groups.some((g) => g.labels.includes('VIX')), 'DAX et VIX nommés');
ok(missingChanges(Object.entries(F.indices.body.data).map(([label, entry]) => ({ label, entry }))).length === 0, 'rien à dire quand tout est servi');

// --- la carte des liens porte les mêmes champs
const macro = F.macro_sans_variation.body.positions_with_index.flatMap((p) => [p.index_ref, ...p.commodities]).filter(Boolean);
ok(macro.every((e) => e.price_date), 'liens : chaque cours daté');
ok(macro.some((e) => changeReason(e) !== null), 'liens : une variation absente');

// --- absences : jamais un jour ni une raison inventés
ok(sessionLabel(undefined) === 'Séance non datée' && sessionDay(null) === 'non datée', 'date absente');
ok(changeReason({ percent_change: null }) === 'aucun motif servi', 'raison absente');
ok(changeReason({ percent_change: null, change_unavailable_reason: 'xyz' }) === 'xyz', 'code inconnu gardé');
ok(changeReason({ percent_change: 0 }) === null, 'un zéro est une valeur');

// --- le code : pas de flèche calculée sur une variation absente
const hero = readFileSync(join(HERE, '..', 'src', 'components', 'markets', 'forex', 'EurUsdHero.jsx'), 'utf-8');
ok(hero.includes('reason ? null : pair.percent_change >= 0'), 'EUR/USD : la flèche exige une variation');

// --- F76 : la cotation du samedi écartée (fixture lue un samedi par la vraie route)
const W = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_weekend_2026_12_05.json'), 'utf-8'));
// F91 : la phrase ne dit plus « samedi » (D112 dimanche, D115 vendredi soir).
const SAMEDI = 'cotation publiée marché fermé (du vendredi 17 h au dimanche 17 h à New York), écartée : la veille n’est pas établie';
const REMPLACE = {
  forex: 'le cours affiché est le dernier échange du vendredi, lu sur une barre d’une heure d’avant 17 h à New York',
  forex_sans_barre: 'le cours affiché vient de la dernière ligne quotidienne de semaine, faute de barre d’une heure du vendredi',
};
for (const key of ['forex', 'forex_sans_barre']) {
  const items = Object.entries(W[key].body.data).map(([label, entry]) => ({ label, entry }));
  const ecartes = items.filter(({ entry }) => entry.discarded_quote);
  ok(ecartes.length > 0, `${key} : des cotations écartées`);
  ok(ecartes.every(({ entry }) => changeReason(entry) === SAMEDI), `${key} : raison en français`);
  const lots = discardedQuotes(items);
  ok(lots.length === 1 && lots[0].day === '05/12', `${key} : un seul jour écarté`);
  ok(lots[0]?.replacement === REMPLACE[key], `${key} : d'où vient le cours affiché`);
  ok(
    lots[0]?.points.length === ecartes.length
      && ecartes.every(({ label, entry }) => lots[0].points.some((p) => p.label === label && p.price === entry.discarded_quote.price)),
    `${key} : chaque point écarté avec son cours servi`,
  );
}
const point = (extra) => [{ label: 'X', entry: { discarded_quote: { price_date: '2026-12-05', price: 1, ...extra } } }];
ok(discardedQuotes(point({ replaced_by: 'xyz' }))[0].replacement === 'remplacement : xyz', 'remplacement inconnu : code gardé');
ok(discardedQuotes(point({}))[0].replacement === null, 'remplacement absent : rien d’inventé');
ok(discardedQuotes([{ label: 'X', entry: { discarded_quote: null } }]).length === 0, 'rien d’écarté, rien à dire');
ok(discardedQuotes(Object.entries(F.forex.body.data).map(([label, entry]) => ({ label, entry }))).length === 0, 'champ absent, rien à dire');

// --- F91 : écartée un vendredi soir ou un dimanche, pas seulement un samedi
// (vraie route lue le dimanche 06/12, `gen_markets_fermeture_2026_12_06.py`)
const M = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_fermeture_2026_12_06.json'), 'utf-8'));
const fermes = Object.entries(M.forex.body.data).map(([label, entry]) => ({ label, entry }));
const ecartesM = fermes.filter(({ entry }) => entry.discarded_quote);
ok(M.forex.http_status === 200 && fermes.length === 10, 'F91 : dix paires servies');
ok(ecartesM.length === 8 && ecartesM.every(({ entry }) => changeReason(entry) === SAMEDI), 'F91 : huit écartées, une seule raison');
ok(!SAMEDI.includes('samedi'), 'F91 : la raison ne nomme aucun jour');
const joursM = Object.fromEntries(discardedQuotes(fermes).map((l) => [l.day, l.points.map((p) => p.label).sort()]));
ok(Object.keys(joursM).sort().join() === '04/12,05/12,06/12', 'F91 : vendredi, samedi et dimanche nommés à part');
ok(joursM['04/12']?.join() === 'EUR/GBP,EUR/USD' && joursM['06/12']?.join() === 'GBP/USD', 'F91 : les paires de chaque jour');
ok(joursM['05/12']?.join() === 'AUD/USD,EUR/CHF,EUR/JPY,NZD/USD,USD/CAD', 'F91 : les cinq du samedi');
const note = readFileSync(join(HERE, '..', 'src', 'components', 'markets', 'shared', 'DiscardedQuoteNote.jsx'), 'utf-8');
ok(note.includes('publié marché fermé, écarté') && !/du samedi/.test(note), 'F91 : la note dit « publié marché fermé »');

// --- F78 : sur quoi reposent les performances des devises (`closes_basis`, D105)
const B = JSON.parse(readFileSync(join(HERE, 'fixtures', 'forex_base_2026_12_05.json'), 'utf-8'));
const BASES = {
  forex: { warning: false, mot: '17 h à New York' },
  forex_sans_heures: { warning: true, mot: 'proche de l’ouverture du jour, pas sa clôture' },
};
for (const [key, attendu] of Object.entries(BASES)) {
  const items = Object.entries(B[key].body.data).map(([label, entry]) => ({ label, entry }));
  const groups = closesBasisGroups(items);
  ok(B[key].http_status === 200 && items.length === 10, `${key} : dix paires servies`);
  ok(groups.length === 1 && groups[0].all === true && groups[0].labels.length === 10, `${key} : une seule base, toutes les paires`);
  ok(groups[0]?.warning === attendu.warning, `${key} : avertissement ou non`);
  ok(groups[0]?.text.includes(attendu.mot), `${key} : la base en français`);
}
const base = (code) => ({ label: code ?? 'sans', entry: code === undefined ? {} : { closes_basis: code } });
ok(closesBasisGroups([base('xyz')])[0].text === 'base des clôtures : xyz', 'base inconnue : code gardé');
ok(closesBasisGroups([base(undefined), base(null)]).length === 0, 'base absente : rien d’inventé');
const mixte = closesBasisGroups([base('fx_daily_bar_near_open'), base(undefined)]);
ok(mixte.length === 1 && mixte[0].all === false, 'une paire sans base : les autres sont nommées');

// --- F80 : les bandeaux servent le compte du jour, aucun jugement tiré de la part de hausses
const COMPTES = {
  indices: [12, 0, 0, 0],
  indices_sans_variation: [11, 0, 0, 1],
  commodities: [7, 2, 0, 0],
  commodities_sans_variation: [5, 2, 0, 2],
};
for (const [key, [up, down, flat, missing]] of Object.entries(COMPTES)) {
  const lines = Object.entries(F[key].body.data).filter(([name]) => name !== 'VIX').map(([, e]) => e);
  const c = dayCounts(lines);
  ok(c.up === up && c.down === down && c.flat === flat && c.missing === missing, `${key} : comptes`);
  ok(c.total === up + down + flat + missing, `${key} : chaque ligne est comptée une fois`);
}
ok(dayCountsValue(dayCounts([{ percent_change: null }, null])) === '—', 'aucune ligne lisible : un tiret, jamais « 0 hausse »');
ok(dayCountsValue(dayCounts([])) === '—', 'aucune ligne : un tiret');
ok(dayCountsValue(dayCounts([{ percent_change: 0 }])) === '0 hausse · 0 baisse', 'un zéro n’est ni une hausse ni une baisse');
const BANDEAUX = ['indices/IndicesKpiBanner.jsx', 'commodities/CommoditiesKpiBanner.jsx'];
const JUGEMENTS = /risk-o|demande (forte|faible)|sentiment|mitigé|upratio|\b0\.[46]\b|tintOf|accent=/i;
ok(['Risk-On', 'Demande faible', 'Mitigé', 'ratio > 0.6'].every((t) => JUGEMENTS.test(t)), 'témoin : le motif reconnaît les anciens textes');
for (const file of BANDEAUX) {
  const src = readFileSync(join(HERE, '..', 'src', 'components', 'markets', ...file.split('/')), 'utf-8');
  ok(!JUGEMENTS.test(src), `${file} : ni qualificatif, ni seuil, ni fond coloré`);
  ok(src.includes('dayCountsValue('), `${file} : le compte vient du module pur`);
}
ok(
  !readFileSync(join(HERE, '..', 'src', 'components', 'markets', 'indices', 'IndicesKpiBanner.jsx'), 'utf-8').includes('C.greenMid'),
  'le meilleur du jour : aucune teinte verte fixe',
);

console.log(failed ? `${failed}/${n} vérifications en échec` : `OK — ${n}/${n} vérifications passent`);
process.exit(failed ? 1 : 0);
