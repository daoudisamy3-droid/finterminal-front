/**
 * Chiffre d'affaires par segment et par zone (`/revenue-segments`, back R35-1b)
 * — R35-2.
 *
 * Pur : le corps de la route devient une vue. Rien n'est additionné, divisé,
 * converti ni retrié : les lignes sont celles du dépôt, dans son ordre,
 * rangées selon les axes qu'elles portent. Vérifié par
 * `npm run check:revenue-segments`.
 */

import { refusalView } from './nonUsCoverage.js';
import { currencySymbol, formatLargeNumber, formatNumber } from './format.js';
import { isoDayLabel } from './quarters10q.js';
import { AXIS_CLASS_LABELS, UNAVAILABLE_REASONS } from '../components/fundamentals/revenueSegmentsLabels.js';

export function extractRevenueSegments(response) {
  if (!response) return null;
  if (response.unavailable) return { unavailable: true, refusal: refusalView(response) };
  const data = response.data;
  if (!data) {
    if (!response.unavailable_reason) return null;
    return {
      unavailable: false,
      available: false,
      reason: response.unavailable_reason,
      detail: response.detail ?? null,
    };
  }
  const year = data.fiscal_year ?? null;
  return {
    unavailable: false,
    available: true,
    form: data.form ?? null,
    filingDate: data.filing_date ?? null,
    // Tri-état : seul `false` dit « dépôt lu, aucun découpage ».
    covered: data.covered ?? null,
    detail: data.detail ?? null,
    checkedOn: data.checked_on ?? null,
    checkedAgeDays: data.checked_age_days ?? null,
    staleAfterDays: data.stale_after_days ?? null,
    stale: data.stale === true,
    axes: data.axes ?? {},
    years: (data.fiscal_years_available ?? []).map((y) => y.end),
    year: year
      ? {
          end: year.end,
          maxDimensions: year.max_dimensions ?? null,
          listed: year.listed ?? null,
          notListed: year.not_listed ?? null,
          facts: year.facts ?? [],
        }
      : null,
  };
}

/** Phrase d'une absence : celle du serveur s'il en sert une, sinon le motif traduit. */
export function absenceLine(view) {
  return view.detail ?? UNAVAILABLE_REASONS[view.reason] ?? `Motif servi : ${view.reason}`;
}

const localName = (qname) => String(qname).split(':').pop();

/** Nom d'un axe à l'écran : sa classe ; un axe propre garde son code. */
export function axisLabel(axis, axes) {
  const cls = axes?.[axis];
  if (cls === 'propre') return `${AXIS_CLASS_LABELS.propre} (${localName(axis).replace(/Axis$/, '')})`;
  return AXIS_CLASS_LABELS[cls] ?? localName(axis);
}

// Ordre de lecture des colonnes ; un axe de classe inconnue passe après.
const CLASS_ORDER = ['segment', 'zone', 'produit', 'propre'];

const rank = (axis, axes) => {
  const i = CLASS_ORDER.indexOf(axes?.[axis]);
  return i === -1 ? CLASS_ORDER.length : i;
};

const factView = (fact, order) => ({
  concept: localName(fact.concept),
  members: order.map((axis) => {
    const d = fact.dimensions.find((x) => x.axis === axis);
    return { label: d?.member_label ?? null, member: d?.member ?? null };
  }),
  // Montant abrégé, le montant entier au survol. Devise absente : montant nu.
  amount: formatLargeNumber(fact.value, currencySymbol(fact.currency)),
  exact:
    fact.value === null || fact.value === undefined
      ? null
      : `${formatNumber(fact.value, 0)} ${fact.currency ?? '(devise non précisée)'}`,
});

/**
 * Un tableau par combinaison d'axes (« Par zone », « Par segment et zone »),
 * dans l'ordre où le dépôt les présente. Jamais de total de tableau.
 */
export function groupsView(view) {
  const axes = view?.axes ?? {};
  const groups = new Map();
  for (const fact of view?.year?.facts ?? []) {
    const order = fact.dimensions
      .map((d) => d.axis)
      .sort((a, b) => rank(a, axes) - rank(b, axes) || a.localeCompare(b));
    const key = order.join('|');
    if (!groups.has(key)) groups.set(key, { key, order, facts: [] });
    groups.get(key).facts.push(fact);
  }
  return [...groups.values()].map(({ key, order, facts }) => {
    const columns = order.map((axis) => ({ axis, label: axisLabel(axis, axes) }));
    const names = columns.map((c) => c.label);
    const last = names.pop();
    const rows = facts.map((f) => factView(f, order));
    const concepts = [...new Set(rows.map((r) => r.concept))];
    return {
      key,
      title: `Par ${names.length ? `${names.join(', ')} et ${last}` : last}`,
      columns,
      rows,
      // Deux concepts dans un tableau : chacun est nommé sur sa ligne.
      showConcept: concepts.length > 1,
      concept: concepts.length === 1 ? concepts[0] : null,
    };
  });
}

export function headerLine(view) {
  const parts = [];
  if (view.year?.end) parts.push(`Exercice clos le ${isoDayLabel(view.year.end)}`);
  if (view.form && view.filingDate) parts.push(`${view.form} déposé le ${isoDayLabel(view.filingDate)}`);
  if (view.checkedOn) parts.push(`vérifié à la SEC le ${isoDayLabel(view.checkedOn)}`);
  return parts.join(' · ');
}

export const yearLabel = (end) => isoDayLabel(end) ?? end;

export function staleLine(view) {
  if (!view?.stale) return null;
  return `Chiffres pas revérifiés depuis ${view.checkedAgeDays} jours (seuil : ${view.staleAfterDays} jours) : un dépôt plus récent peut manquer.`;
}

/** Ce que la liste laisse de côté, compté par le serveur. */
export function notListedLine(view) {
  const year = view?.year;
  if (!year?.notListed) return null;
  return `${year.notListed} lignes croisant plus de ${year.maxDimensions} critères ne sont pas affichées.`;
}
