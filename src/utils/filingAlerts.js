/**
 * Alertes de dépôt SEC — vue PURE de `GET /ticker/{s}/filing-alerts?months=&limit=`.
 *
 * Décision : `finterminal-back/docs/filing-alerts.md`. Des types d'événements
 * datés (leur nombre se lit dans `definitions`, jamais écrit ici), lus dans
 * l'index `submissions` déjà téléchargé par `/filings`. Aucun document n'est
 * ouvert, aucun texte n'est interprété.
 *
 * ## L'ABSENCE D'ALERTE N'EST PAS UNE ABSENCE DE RISQUE
 *
 * C'est le contresens naturel de la famille, et il a trois causes mesurées :
 *
 * 1. `recent` est une FENÊTRE GLISSANTE chez les gros déposants. Mesuré sur
 *    JPM le 2026-09-18 : 26 149 dépôts couvrant exactement 12,0 mois, avec 70
 *    pages supplémentaires et 140 952 dépôts derrière. Demander 24 mois n'en
 *    examine que 12.
 * 2. Tous les émetteurs ne déposent pas de 8-K. RIO passe la gate US à cinq
 *    lettres et n'a AUCUN 8-K sur 1 001 dépôts : déposant étranger, il publie
 *    des 6-K, forme libre sans colonne d'items.
 * 3. Le périmètre est fermé aux types listés dans `definitions`.
 *
 * `depthLine` est donc TOUJOURS servie, pas seulement en cas de troncature, et
 * la phrase du back (`disclaimer`) est rendue verbatim.
 *
 * ## LES DEUX TRONCATURES NE SE CONFONDENT JAMAIS
 *
 * `window.truncated` = le plafond `limit` a mordu, il y avait plus d'alertes
 * DANS la fenêtre. `coverage.window_fully_covered: false` = l'index lui-même
 * ne remonte pas assez loin. La première se corrige en montant `limit`, la
 * seconde ne se corrige pas du tout. `truncations` les rend comme deux entrées
 * distinctes, avec deux `kind` différents.
 *
 * ## ORDRE DE LECTURE
 *
 * L'ordre vient de `definitions`, servi par le back : un ordre de lecture sur
 * des TYPES d'événement, fixé à l'avance et identique pour tous les émetteurs.
 * Le front n'en fabrique aucun autre et ne pondère rien.
 */

import { alertShortLabel, indexSourceLabel } from '../components/filings/alertLabels.js';
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import { refusalView } from './nonUsCoverage.js';

export const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

/** Page d'index EDGAR du dépôt — jamais le document primaire. */
export function edgarAlertUrl(alert) {
  return alert?.url ?? null;
}

/**
 * La profondeur RÉELLEMENT examinée, toujours affichée.
 *
 * `depth_examined_months` est ce que l'index couvre, pas ce que la fenêtre
 * demande. Sur JPM, 12,0 mois pour 24 demandés.
 */
export function depthLine(coverage, window_) {
  if (!coverage) return null;
  const depth = coverage.depth_examined_months;
  const from = coverage.index_covers_from;
  const months = window_?.months_requested ?? null;
  if (isMissing(depth)) return null;
  const base = `Profondeur réellement examinée : ${formatNumber(depth, 1)} mois${
    from ? ` (l’index remonte au ${formatDateShort(from)})` : ''
  }`;
  if (!isMissing(months)) {
    return `${base}, pour une fenêtre demandée de ${formatNumber(months, 0)} mois.`;
  }
  return `${base}.`;
}

/**
 * Les deux troncatures, chacune avec son `kind`. Une liste vide veut dire que
 * rien n'a été coupé — ni par le plafond, ni par l'index.
 */
export function truncations(coverage, window_) {
  const out = [];
  if (window_?.truncated === true) {
    out.push({
      kind: 'limit',
      text: `Plafond d’affichage atteint : ${formatNumber(
        window_.alerts_served ?? 0,
        0
      )} alertes affichées sur ${formatNumber(
        window_.alerts_in_window ?? 0,
        0
      )} présentes dans la fenêtre, ${formatNumber(
        window_.alerts_hidden ?? 0,
        0
      )} non affichées. Monter la limite les montrerait : elles ont bien été examinées.`,
    });
  }
  if (coverage && coverage.window_fully_covered === false) {
    const pages = coverage.extra_pages_not_fetched ?? 0;
    const filings = coverage.filings_in_extra_pages ?? 0;
    out.push({
      kind: 'index',
      text: `L’index ne couvre que ${formatNumber(
        coverage.depth_examined_months ?? 0,
        1
      )} mois (depuis le ${formatDateShort(coverage.index_covers_from)}), moins que la fenêtre demandée. ${formatNumber(
        pages,
        0
      )} page(s) supplémentaire(s), soit ${formatNumber(
        filings,
        0
      )} dépôts, ne sont pas lues : rien de ce qu’elles portent n’a été examiné. Ce n’est pas un plafond d’affichage — monter la limite n’y changerait rien.`,
    });
  }
  return out;
}

/**
 * Ce que le bandeau montre : les `size` premières alertes dans l'ordre servi,
 * puis, à part, celles de la date de dépôt la plus récente qui n'y sont pas.
 * Sans ce second lot, la restructuration d'ARDX du 03/12/2026 (2.05) restait
 * cachée derrière trois 5.02 plus anciens, lus avant elle.
 */
export function bannerRows(view, size) {
  const preview = view.alerts.slice(0, size);
  const lastDate = view.byDate[0]?.filedDate ?? null;
  const latest = view.alerts.filter((a) => a.filedDate === lastDate && !preview.includes(a));
  return { preview, latest, rest: view.alerts.length - preview.length - latest.length };
}

/**
 * Vue complète. `state` : `unavailable` (404 out_of_coverage, émetteur non US),
 * `error`, `content`. Une fenêtre sans alerte reste du CONTENU : c'est un fait,
 * pas une donnée manquante.
 */
export function filingAlertsView(payload) {
  // F171 (Z1-8) : le back refuse sur la FORME du symbole (suffixe), pas sur
  // l'absence de dépôts. NOVO-B.CO est refusé alors que Novo Nordisk dépose
  // des 20-F et des 6-K : « il ne dépose pas auprès d'elle » était faux. Le
  // refus passe par `refusalView`, qui ne nomme aucune cause et rend le `detail`.
  if (payload?.unavailable) return refusalView(payload);
  const d = payload?.data;
  if (!d) return { state: 'error' };

  const w = d.window ?? null;
  const c = d.coverage ?? null;

  // L'ORDRE VIENT DU BACK, et de nulle part ailleurs.
  const definitions = (d.definitions ?? []).map((def) => ({
    type: def.type,
    label: def.label ?? null,
    shortLabel: alertShortLabel(def.type),
    matchedOn: def.matched_on ?? null,
    reference: def.reference ?? null,
  }));
  const order = definitions.map((def) => def.type);
  const rank = new Map(order.map((t, i) => [t, i]));

  const alerts = (d.alerts ?? []).map((a) => ({
    type: a.type,
    label: a.label ?? null,
    shortLabel: alertShortLabel(a.type),
    form: a.form ?? null,
    item: a.item ?? null,
    filedDate: a.filed_date ?? null,
    reportDate: a.report_date ?? null,
    accession: a.accession_number ?? null,
    url: a.url ?? null,
    rank: rank.has(a.type) ? rank.get(a.type) : order.length,
  }));

  const counts = d.counts_by_type ?? {};
  // Les types dans l'ordre servi, avec leur compte dans la fenêtre. Les
  // types à zéro sont GARDÉS : un périmètre fermé qui ne dit pas ce qu'il
  // ferme se lit comme une absence d'événement.
  const byType = definitions.map((def) => ({
    ...def,
    count: counts[def.type] ?? 0,
    alerts: alerts
      .filter((a) => a.type === def.type)
      .sort((x, y) => String(y.filedDate ?? '').localeCompare(String(x.filedDate ?? ''))),
  }));
  const present = byType.filter((t) => t.count > 0);

  return {
    state: 'content',
    entityName: d.entity_name ?? null,
    window: w && {
      monthsRequested: w.months_requested ?? null,
      from: w.from ?? null,
      to: w.to ?? null,
      limit: w.limit ?? null,
      alertsInWindow: w.alerts_in_window ?? 0,
      alertsServed: w.alerts_served ?? 0,
      alertsHidden: w.alerts_hidden ?? 0,
      truncated: w.truncated === true,
    },
    coverage: c && {
      indexSource: indexSourceLabel(c.index_source),
      filingsScanned: c.filings_scanned ?? null,
      indexCoversFrom: c.index_covers_from ?? null,
      indexCoversTo: c.index_covers_to ?? null,
      depthExaminedMonths: c.depth_examined_months ?? null,
      windowFullyCovered: c.window_fully_covered === true,
      extraPagesNotFetched: c.extra_pages_not_fetched ?? null,
      filingsInExtraPages: c.filings_in_extra_pages ?? null,
      eightKScanned: c.eight_k_scanned ?? null,
      eightKWithoutItems: c.eight_k_without_items ?? null,
      extractionTruncated: c.extraction_truncated === true,
      alertsTotalInIndex: c.alerts_total_in_index ?? null,
    },
    depthLine: depthLine(c, w),
    truncations: truncations(c, w),
    definitions,
    order,
    byType,
    // Les types PRÉSENTS, dans l'ordre servi — c'est la liste du bandeau.
    present,
    // Les alertes, triées par type dans l'ordre servi puis par date décroissante.
    alerts: [...alerts].sort(
      (x, y) => x.rank - y.rank || String(y.filedDate ?? '').localeCompare(String(x.filedDate ?? ''))
    ),
    // Les alertes par date décroissante, tous types confondus — la lecture
    // chronologique du détail.
    byDate: [...alerts].sort((x, y) => String(y.filedDate ?? '').localeCompare(String(x.filedDate ?? ''))),
    excludedItems: (d.excluded_items ?? []).map((e) => ({ item: e.item, reason: e.reason })),
    // Phrase du back rendue telle quelle : un lecteur n'a pas à ouvrir le
    // dépôt pour l'apprendre, et la réécrire créerait deux descriptions du
    // même compromis.
    disclaimer: d.disclaimer ?? null,
    hasAlerts: alerts.length > 0,
    empty: alerts.length === 0,
  };
}
