/**
 * Le secteur — DEUX objets, jamais le même, et ce module tient les deux à
 * distance l'un de l'autre.
 *
 * | | `/portfolio/summary` v11 | `/portfolio/watchlist` v2 |
 * |---|---|---|
 * | nature | **EXPOSITION** — combien d'argent | **COMPOSITION** — combien de titres |
 * | pondération | `current_value_eur` | aucune : une liste de veille ne porte pas d'argent |
 * | forme servie | un **bloc** `totals.sector_exposure` | un **champ** `sector` par ligne |
 * | agrégation serveur | oui | **non**, délibérément — le front compte |
 *
 * `sectorExposureView` lit le bloc servi et ne recalcule aucune part.
 * `sectorCompositionView` compte des lignes et ne pondère aucun montant. Les
 * deux chiffres ne se comparent pas et ne se réconcilient pas : 43,90 % d'un
 * portefeuille est une part de valeur, 37,50 % d'une watchlist est une part de
 * titres. Le mot « exposition » est réservé au portefeuille, et il n'apparaît
 * nulle part dans le chemin watchlist.
 *
 * Aucun rendu ici : le dépôt n'a pas de lanceur de tests React (cf.
 * `CLAUDE.md`), donc la logique sort du composant et se vérifie par
 * `scripts/check-sector.mjs` sur les deux payloads RÉELS du 2026-09-14. Même
 * découpage que `watchlist.js`, `watchlistChart.js`, `cashCard.js` et
 * `portfolioSeries.js`.
 *
 * ## LA PART NON CLASSÉE : servie, nommée, JAMAIS répartie
 *
 * Deux fautes symétriques, toutes deux interdites ici :
 *
 * 1. **la répartir au prorata** sur les autres secteurs — elle inventerait une
 *    exposition que personne n'a mesurée ;
 * 2. **la retirer du total** — les autres parts gonfleraient toutes, et un
 *    camembert à 100 % masquerait qu'un titre n'est pas classé.
 *
 * Les parts somment donc à 1 **part non classée comprise**, des deux côtés, et
 * `check:sector` le vérifie sur les deux payloads.
 *
 * ## `null` ≠ 0, DANS LES DEUX SENS — et c'est le piège de cet écran
 *
 * Les deux cas existent réellement, mesurés le 2026-09-14 :
 *
 * | payload | cas | valeur | ce que ça veut dire |
 * |---|---|---|---|
 * | `/summary` | `unknown.pct` | **`0`** | on a regardé, et 6 lignes sur 6 sont classées — un ZÉRO MESURÉ, qui s'affiche |
 * | `/watchlist` | `6525.T` → `sector` | **`null`** | un titre `in_universe: true` que personne n'a classé — une ABSENCE, jamais un secteur vide |
 *
 * La part non classée du portefeuille vaut 0 % et reste affichée : la masquer
 * ferait disparaître l'information le jour où elle cesse d'être nulle. Celle de
 * la watchlist vaut 12,5 % et porte un nom. **La part est donc vide là où on la
 * regarderait en premier et pleine là où on l'oublierait** — ce qui est
 * exactement la raison de ne jamais la masquer.
 *
 * ## « Non classé » N'EST PAS un secteur
 *
 * Il ne prend aucune couleur de `SECTOR_COLORS` et ne rentre jamais dans cette
 * table. C'est un sac de titres sans rapport entre eux ; lui donner une teinte
 * de la palette en ferait une douzième valeur de la taxonomie, qui ne se
 * filtrerait pas, ne se traduirait pas et ne se corrigerait pas. Il reçoit une
 * teinte NEUTRE et un contour discontinu, les deux hors palette.
 *
 * ## AUCUN verdict, et aucun HHI sectoriel
 *
 * Une couleur est attribuée par NOM de secteur, jamais par taille ni par rang :
 * aucune tranche ne peut donc porter un jugement, et les deux teintes
 * sémantiques du dépôt (`#00D395` positif, `#FF3B5C` négatif) sont exclues de
 * la palette pour qu'aucun secteur n'emprunte le vocabulaire du gain et de la
 * perte. 43,90 % se lit tel quel. La classification est **approximée par la
 * communauté** (FinanceDatabase) et datée : le back le dit dans ses `note`, et
 * `snapshot_date` en donne l'âge.
 *
 * Le back ne sert **aucun HHI sectoriel** — c'est une décision écrite
 * (`docs/sector-exposure.md` §5), pas un oubli : il ne serait pas comparable au
 * HHI de lignes, qui n'a pas le même dénominateur. Ce module n'en calcule
 * donc aucun, et ne doit pas en acquérir un.
 */

import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import {
  sectorLabel,
  sectorSourceLabel,
  taxonomyLabel,
} from '../components/portfolio/labels.js';

/**
 * LA PALETTE SECTORIELLE — onze teintes pour les onze valeurs de GICS niveau 1.
 *
 * Hex et non classes Tailwind : les libs de graphique veulent des couleurs,
 * c'est l'exception documentée dans `CLAUDE.md`. Le vocabulaire est celui du
 * dépôt (`info`, `premium`, `warning`, `sunset`, plus les teintes déjà
 * introduites par `SERIES_COLORS`), étendu à onze hues séparées.
 *
 * **La clé est le NOM du secteur, pas un indice.** Un secteur garde donc la
 * même teinte d'un écran à l'autre et d'un rendu à l'autre : l'Énergie est
 * orange dans le portefeuille comme dans la watchlist. Une palette indexée sur
 * la position aurait donné deux couleurs différentes au même secteur selon la
 * vue, ce qui est exactement ce qu'une légende ne doit pas faire.
 *
 * Ni `#00D395` ni `#FF3B5C` n'y figurent : ce sont les teintes du gain et de la
 * perte, et une tranche sectorielle ne porte aucun verdict.
 */
export const SECTOR_COLORS = {
  Energy: '#FA8000',
  Materials: '#C2410C',
  Industrials: '#FFB800',
  'Consumer Staples': '#7BC62D',
  'Health Care': '#14B8A6',
  Utilities: '#00B8D9',
  'Information Technology': '#2D7FF9',
  Financials: '#6366F1',
  'Real Estate': '#8B5CF6',
  'Communication Services': '#C026D3',
  'Consumer Discretionary': '#F062C0',
};

/**
 * La tranche NON CLASSÉE : hors palette, et visiblement autre chose.
 *
 * Teinte neutre tirée des tokens (`border-hover` en fond, `text-tertiary` en
 * contour) et contour DISCONTINU. Les onze secteurs ont un aplat uni ; celui-ci
 * ne peut donc pas être pris pour le douzième.
 */
export const UNCLASSIFIED_STYLE = {
  fill: '#2D3548',
  stroke: '#5A6478',
  strokeDasharray: '3 2',
};

/** La clé de la tranche non classée. Jamais un nom de secteur. */
export const UNCLASSIFIED_KEY = '__unclassified__';

export const AXIS_COLOR = '#5A6478';

/**
 * La teinte d'un secteur, ou `null` s'il n'est pas dans la palette.
 *
 * `null` est la bonne réponse pour la part non classée : elle n'a pas de
 * couleur sectorielle, et un appelant qui en réclamerait une se trahirait ici
 * plutôt que sur l'écran.
 */
export function sectorColor(name) {
  if (!name) return null;
  return SECTOR_COLORS[name] ?? null;
}

/** Un nom appartient-il à la taxonomie servie ? « non classé » : non. */
export function isPaletteSector(name) {
  return typeof name === 'string' && Object.hasOwn(SECTOR_COLORS, name);
}

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * Une tranche prête à dessiner ET à légender.
 *
 * `color` porte la teinte de tracé — celle de la palette pour un secteur, la
 * teinte neutre pour la part non classée — et `isUnclassified` dit lequel des
 * deux, pour que le composant pose le contour discontinu sans redeviner.
 */
function slice({ key, label, pct, color, isUnclassified = false, ...rest }) {
  return {
    key,
    label,
    pct: isMissing(pct) ? null : pct,
    pctDisplay: isMissing(pct)
      ? '—'
      : formatPercent(pct, { withSign: false }),
    color,
    isUnclassified,
    ...rest,
  };
}

/**
 * L'EXPOSITION sectorielle du portefeuille — vue pure de
 * `totals.sector_exposure` (`/portfolio/summary`, forme v11).
 *
 * **Aucune part n'est recalculée.** `pct` est servi, base `current_value_eur`,
 * et le redériver côté écran ferait deux vérités qui divergeraient au premier
 * arrondi. Le seul calcul de ce module est la SOMME des parts, et elle ne sert
 * qu'à se vérifier (`check:sector`).
 *
 * Les tranches sont ordonnées par part décroissante — la plus grosse d'abord,
 * qui est ce qu'on vient lire — et **la part non classée ferme toujours la
 * liste**, quelle que soit sa taille. Elle n'est pas en compétition avec les
 * secteurs : elle dit ce que la mesure ne couvre pas.
 *
 * Trois indisponibilités NOMMÉES, et aucune n'est une panne :
 *
 * - le bloc n'est pas servi → le payload est antérieur à v11 ;
 * - `total_eur: null` → aucune ligne n'est valorisée, il n'y a pas de
 *   dénominateur (c'est le seul cas où le back met `pct` à `null`) ;
 * - `total_eur: 0` → des lignes valorisées, mais à zéro euro.
 */
export function sectorExposureView(totals) {
  const block = totals?.sector_exposure ?? null;

  if (!block) {
    return {
      available: false,
      reason:
        'le bloc sectoriel n’est pas servi par cette version du payload.',
      slices: [],
      unclassified: null,
    };
  }

  const totalEur = isMissing(block.total_eur) ? null : block.total_eur;
  const unpricedLines = block.unpriced_lines ?? 0;
  const base = {
    basis: block.basis ?? null,
    taxonomy: block.taxonomy ?? null,
    totalEur,
    unpricedLines,
    note: block.note ?? null,
  };

  if (totalEur === null) {
    return {
      ...base,
      available: false,
      reason:
        'aucune ligne n’est valorisée : il n’y a pas de dénominateur à répartir.',
      slices: [],
      unclassified: null,
    };
  }
  if (totalEur === 0) {
    return {
      ...base,
      available: false,
      reason: 'les lignes valorisées totalisent 0 € : rien à répartir.',
      slices: [],
      unclassified: null,
    };
  }

  const bySector = block.by_sector ?? {};
  const sectors = Object.entries(bySector)
    .map(([name, entry]) =>
      slice({
        key: name,
        label: sectorLabel(name),
        pct: entry?.pct,
        valueEur: entry?.value_eur ?? null,
        valueDisplay: formatCurrency(entry?.value_eur, 'EUR'),
        lines: entry?.lines ?? 0,
        color: sectorColor(name),
      })
    )
    .sort(byPctThenLabel);

  // NOMMÉE À PART, et toujours en DERNIER. `unknown` n'est pas une entrée de
  // `by_sector` côté back, et il ne devient pas une entrée de la liste ici :
  // il la ferme.
  const raw = block.unknown ?? {};
  const unclassified = slice({
    key: UNCLASSIFIED_KEY,
    label: sectorLabel(null),
    pct: raw.pct,
    valueEur: raw.value_eur ?? null,
    valueDisplay: formatCurrency(raw.value_eur, 'EUR'),
    lines: raw.lines ?? 0,
    tickers: Array.isArray(raw.tickers) ? [...raw.tickers] : [],
    color: UNCLASSIFIED_STYLE.fill,
    isUnclassified: true,
  });

  const slices = [...sectors, unclassified];

  return {
    ...base,
    available: true,
    reason: null,
    slices,
    sectors,
    unclassified,
    // Somme de contrôle : elle vaut 1 part non classée COMPRISE. Elle n'est pas
    // affichée — elle existe pour que `check:sector` échoue si quelqu'un
    // normalise les parts en excluant l'inconnu.
    pctSum: slices.reduce((sum, s) => sum + (s.pct ?? 0), 0),
  };
}

/**
 * La COMPOSITION de la watchlist — le décompte par secteur des titres suivis.
 *
 * **Le back ne sert aucun agrégat ici, exprès.** Compter huit lignes est un
 * `reduce` ; servir un second payload agrégé créerait deux vérités — le tableau
 * et le graphe pourraient diverger d'un rafraîchissement. Le back sert le champ
 * `sector` par ligne, le front compte.
 *
 * **Ce sont des TITRES, pas des montants.** Une liste de veille ne porte aucun
 * argent : il n'y a ni euro, ni pondération, ni exposition sur ce chemin. Le
 * mot est réservé au portefeuille.
 *
 * `null` est une part comme les autres, nommée « non classé », et elle ferme la
 * liste. Sur les huit titres réels elle vaut 12,5 % — `6525.T`, coté à Tokyo,
 * `in_universe: true` et jamais classé.
 */
export function sectorCompositionView(rows, classification = null) {
  const list = Array.isArray(rows) ? rows : [];
  const total = list.length;

  const source = {
    taxonomy: classification?.taxonomy ?? null,
    source: classification?.source ?? null,
    // Formatée ICI, en français, pour que la phrase de provenance n'ait pas à
    // savoir d'où vient la date. La brute reste disponible à côté : c'est elle
    // qu'on compare, jamais l'affichage.
    snapshotDate: classification?.snapshot_date
      ? formatDateShort(classification.snapshot_date)
      : null,
    snapshotDateRaw: classification?.snapshot_date ?? null,
    note: classification?.note ?? null,
  };

  if (total === 0) {
    return {
      available: false,
      reason: 'aucun titre suivi : il n’y a rien à compter.',
      total: 0,
      slices: [],
      sectors: [],
      unclassified: null,
      classification: source,
    };
  }

  const counts = new Map();
  const unclassifiedSymbols = [];

  for (const row of list) {
    const name = row?.sector ?? null;
    if (!isPaletteSector(name)) {
      // Un secteur hors palette est traité comme non classé plutôt que comme
      // un douzième secteur : le back garantit la taxonomie GICS niveau 1, et
      // une valeur inattendue est un signe de dérive, pas une catégorie.
      unclassifiedSymbols.push(row?.symbol ?? null);
      continue;
    }
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  const sectors = [...counts.entries()]
    .map(([name, count]) =>
      slice({
        key: name,
        label: sectorLabel(name),
        pct: count / total,
        count,
        color: sectorColor(name),
      })
    )
    .sort(byPctThenLabel);

  // Un décompte à ZÉRO reste une tranche : « on a compté, et aucun titre n'est
  // non classé » et « on n'a pas compté » appellent deux réactions différentes.
  const unclassified = slice({
    key: UNCLASSIFIED_KEY,
    label: sectorLabel(null),
    pct: unclassifiedSymbols.length / total,
    count: unclassifiedSymbols.length,
    symbols: unclassifiedSymbols.filter(Boolean).sort(),
    color: UNCLASSIFIED_STYLE.fill,
    isUnclassified: true,
  });

  const slices = [...sectors, unclassified];

  return {
    available: true,
    reason: null,
    total,
    slices,
    sectors,
    unclassified,
    classification: source,
    pctSum: slices.reduce((sum, s) => sum + (s.pct ?? 0), 0),
    countSum: slices.reduce((sum, s) => sum + (s.count ?? 0), 0),
  };
}

/** Part décroissante, puis libellé : deux parts égales ne bougent plus. */
function byPctThenLabel(a, b) {
  const left = a.pct ?? -1;
  const right = b.pct ?? -1;
  if (left === right) return a.label.localeCompare(b.label, 'fr');
  return right - left;
}

/**
 * La provenance, discrètement — taxonomie, source et âge de l'instantané.
 *
 * Le nom de la taxonomie est SERVI (`gics_sector_level_1`), jamais deviné, mais
 * il ne s'affiche pas brut : `taxonomyLabel` le met en français, et une clé
 * inconnue rend `null` plutôt que de laisser filer un identifiant machine.
 *
 * `snapshot_date` est servi par `/watchlist` seul. `/summary` ne sert que la
 * taxonomie, et on ne va pas chercher la date dans l'autre payload pour combler
 * le trou : ce sont deux objets, et emprunter un champ à l'un pour dater
 * l'autre ferait croire à un instantané qui n'a pas été servi ici.
 */
export function provenanceNotice({ taxonomy, source, snapshotDate } = {}) {
  const parts = [];
  const label = taxonomyLabel(taxonomy);
  if (label) parts.push(`Classification ${label}`);
  if (sectorSourceLabel(source)) parts.push(`source : ${sectorSourceLabel(source)}`);
  if (snapshotDate) parts.push(`instantané du ${snapshotDate}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * La phrase du back, TELLE QUELLE — moins les accents graves du Markdown.
 *
 * Les `note` des deux payloads expliquent la même chose que ce module : deux
 * objets, une part non classée jamais répartie, aucun verdict. Les reformuler
 * ferait diverger deux descriptions d'une seule règle — c'est la règle du dépôt
 * pour `pricing.note` et `fx.approximation`, et elle vaut ici aussi.
 *
 * On retire les accents graves, et RIEN d'autre : ils balisent du code dans un
 * fichier Markdown et n'ont aucun sens sur un écran. Pas un mot ne change.
 */
export function plainNote(note) {
  if (typeof note !== 'string' || note.length === 0) return null;
  return note.replaceAll('`', '');
}

/**
 * Le complément honnête du dénominateur, quand des lignes en sortent.
 *
 * Une ligne NON VALORISÉE sort du total, parce que sa valeur est inconnue — à
 * la différence d'une ligne valorisée sans secteur, qui reste dedans et forme
 * la part non classée. Sans cette phrase, des parts qui somment à 100 % sur un
 * sous-ensemble se lisent comme un portefeuille complet.
 *
 * Rien ne s'affiche quand tout est valorisé : un avertissement permanent finit
 * par ne plus être lu.
 */
export function unpricedNotice(unpricedLines) {
  const n = unpricedLines ?? 0;
  if (n <= 0) return null;
  return n === 1
    ? 'Une ligne n’est pas valorisée : elle sort du dénominateur, et les parts ci-dessus ne la couvrent pas.'
    : `${formatNumber(n, 0)} lignes ne sont pas valorisées : elles sortent du dénominateur, et les parts ci-dessus ne les couvrent pas.`;
}

/**
 * Quelles lignes manquent de secteur, nommées.
 *
 * Une part non classée anonyme ne se corrige pas. Rien ne s'affiche quand la
 * part est vide — c'est le cas mesuré côté portefeuille, et la tranche à 0 %
 * suffit alors à dire que la mesure a eu lieu.
 */
export function unclassifiedNotice(unclassified, { unit = 'ligne' } = {}) {
  if (!unclassified) return null;
  const names = unclassified.tickers ?? unclassified.symbols ?? [];
  const n = unclassified.count ?? unclassified.lines ?? 0;
  if (n <= 0 || names.length === 0) return null;
  const plural = n > 1 ? `${unit}s` : unit;
  return `${n} ${plural} sans secteur : ${names.join(', ')}.`;
}
