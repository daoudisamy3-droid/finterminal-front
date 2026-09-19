// Libellés FR et unités des ratios financiers servis par /screener.
// Aucune clé machine ne doit atteindre l'écran : une métrique inconnue rend
// `null` et n'est simplement pas affichée.

// Extension explicite : Vite la déduit, Node non, et ce module est désormais
// chargé par `scripts/check-non-us.mjs` (qui lit `METRIC_PARAM_LABELS`).
import { formatNumber, formatPercent } from '../../utils/format.js';

/**
 * Unités — vérifiées contre la prod, pas supposées.
 *
 * Le back rend les rendements, marges ET CAGR en **pourcents** (son calcul est
 * `(croissance ** (1/n) − 1) * 100`), pas en fractions. Trois vérifications
 * concordantes : les bornes de `revenue_cagr_3y` vont de −92,96 à +1 669,59 —
 * en fraction cela ferait −9 296 % à +166 959 % ; un CAGR ne peut pas descendre
 * sous −100 %, et le plancher observé à −92,96 est la signature d'une échelle
 * en pourcent ; EOG rend −4,1515, soit −4,15 %/an après le pic pétrolier de
 * 2022, quand une fraction donnerait −415 %/an.
 *
 * Donc `alreadyPercent: true`, et **aucune conversion fraction → %**.
 *
 * `lt_debt_to_equity` et `current_ratio` sont des rapports SANS UNITÉ : les
 * passer dans `formatPercent` afficherait « 0,27 % » pour un levier de 0,27.
 */
export const METRICS = {
  roe: { label: 'ROE', unit: 'percent', signed: false },
  roa: { label: 'ROA', unit: 'percent', signed: false },
  net_margin: { label: 'Marge nette', unit: 'percent', signed: false },
  operating_margin: { label: 'Marge op.', unit: 'percent', signed: false },
  lt_debt_to_equity: { label: 'Dette / CP', unit: 'ratio', signed: false },
  current_ratio: { label: 'Liquidité', unit: 'ratio', signed: false },
  // Le signe EST l'information sur une croissance : EOG à −4,15 % doit se
  // lire comme un recul, pas comme un nombre parmi d'autres.
  revenue_cagr_3y: { label: 'CAGR CA 3a', unit: 'percent', signed: true },
  revenue_cagr_5y: { label: 'CAGR CA 5a', unit: 'percent', signed: true },
  net_income_cagr_3y: { label: 'CAGR RN 3a', unit: 'percent', signed: true },
};

/** Valeur d'une métrique → texte FR. `null` → « — », jamais 0. */
export function formatMetric(key, value) {
  const meta = METRICS[key];
  if (!meta || value === null || value === undefined) return '—';
  if (meta.unit === 'ratio') return formatNumber(value, 2);
  return formatPercent(value, {
    alreadyPercent: true,
    decimals: 2,
    withSign: meta.signed,
  });
}

/** `2025-12-31` → `12/2025`. Compact, comparable d'une ligne à l'autre. */
export function formatFiscalPeriod(value) {
  if (!value) return '—';
  const text = String(value);
  return text.length >= 7 ? `${text.slice(5, 7)}/${text.slice(0, 4)}` : text;
}

// Colonnes métriques affichées par défaut. Volontairement courtes : le tableau
// porte déjà six colonnes catégorielles, et une métrique de plus se paie en
// lisibilité. Toute métrique sur laquelle un filtre est actif s'ajoute à
// celles-ci — filtrer sur une donnée qu'on ne voit pas serait absurde.
export const DEFAULT_METRIC_COLUMNS = [
  'roe',
  'net_margin',
  'lt_debt_to_equity',
  'revenue_cagr_3y',
];

/**
 * Champs de filtre, groupés par question posée.
 *
 * `placeholder` est un ORDRE DE GRANDEUR utile, pas une borne observée : un
 * placeholder « max 20 222,97 » sur le ROE est exact et n'aide personne à
 * calibrer un seuil. Les bornes réelles sont servies à part, en indication
 * discrète (cf. `boundsHint`).
 */
export const METRIC_FILTER_GROUPS = [
  {
    title: 'Rentabilité',
    fields: [
      { param: 'min_roe', metric: 'roe', label: 'ROE min', placeholder: '15' },
      { param: 'max_roe', metric: 'roe', label: 'ROE max', placeholder: '100' },
      { param: 'min_roa', metric: 'roa', label: 'ROA min', placeholder: '5' },
    ],
  },
  {
    title: 'Marges',
    fields: [
      {
        param: 'min_net_margin',
        metric: 'net_margin',
        label: 'Marge nette min',
        placeholder: '10',
      },
      {
        param: 'min_operating_margin',
        metric: 'operating_margin',
        label: 'Marge op. min',
        placeholder: '15',
      },
    ],
  },
  {
    title: 'Structure',
    fields: [
      {
        param: 'max_lt_debt_to_equity',
        metric: 'lt_debt_to_equity',
        label: 'Dette / CP max',
        placeholder: '1',
      },
      {
        param: 'min_current_ratio',
        metric: 'current_ratio',
        label: 'Liquidité min',
        placeholder: '1,5',
      },
      {
        param: 'max_current_ratio',
        metric: 'current_ratio',
        label: 'Liquidité max',
        placeholder: '5',
      },
    ],
  },
  {
    title: 'Croissance',
    fields: [
      {
        param: 'min_revenue_cagr_3y',
        metric: 'revenue_cagr_3y',
        label: 'CAGR CA 3a min',
        placeholder: '5',
      },
      {
        param: 'min_revenue_cagr_5y',
        metric: 'revenue_cagr_5y',
        label: 'CAGR CA 5a min',
        placeholder: '5',
      },
      {
        param: 'min_net_income_cagr_3y',
        metric: 'net_income_cagr_3y',
        label: 'CAGR RN 3a min',
        placeholder: '10',
      },
    ],
  },
];

/** Tous les paramètres de filtre financier, à plat. */
export const METRIC_FILTER_PARAMS = METRIC_FILTER_GROUPS.flatMap((group) =>
  group.fields.map((field) => field.param)
);

/** `min_roe` → `roe`. Sert à savoir quelle colonne rendre visible. */
export const PARAM_TO_METRIC = Object.fromEntries(
  METRIC_FILTER_GROUPS.flatMap((group) =>
    group.fields.map((field) => [field.param, field.metric])
  )
);

/**
 * `min_roe` → « ROE min ». Le back nomme ses bornes actives par leur paramètre
 * dans `financial_filters.applied` ; un code machine ne doit pas atteindre
 * l'écran, et ce libellé est déjà celui du champ de saisie — le lecteur
 * reconnaît donc la borne qu'il vient de remplir.
 */
export const METRIC_PARAM_LABELS = Object.fromEntries(
  METRIC_FILTER_GROUPS.flatMap((group) =>
    group.fields.map((field) => [field.param, field.label])
  )
);

/**
 * Bornes réellement observées en base, en indication discrète sous le champ.
 *
 * Arrondi à l'entier au-delà de 10 : les bornes extrêmes sont des valeurs à
 * quatre ou cinq chiffres (ROE jusqu'à 20 222), et deux décimales n'y
 * apportent rien. En deçà, les décimales portent le sens (un levier de 0,27).
 */
export function boundsHint(bounds) {
  if (!bounds || !bounds.count) return null;
  const decimals = (value) => (Math.abs(value) < 10 ? 2 : 0);
  const low = formatNumber(bounds.min, decimals(bounds.min));
  const high = formatNumber(bounds.max, decimals(bounds.max));
  return `observé : ${low} à ${high}`;
}
