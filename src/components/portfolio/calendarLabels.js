// Libellés du panneau calendrier de la watchlist (`/watchlist/calendar`).
//
// Fichier à part, comme `riskLabels.js` : ce vocabulaire n'appartient qu'à ce
// panneau. Même règle que partout ailleurs sur la page — une clé inconnue du
// back rend `null`, et l'écran se tait plutôt que de laisser filer un
// identifiant machine.
//
// ## Deux vocabulaires, jamais mélangés — c'est la doctrine back
//
// - `status` qualifie une date PRÉSENTE et ce que le recoupement en dit ;
// - `unavailable_reason` explique une ABSENCE de date.
//
// Un désaccord entre les deux routes n'est pas une indisponibilité : il a donc
// son statut, et jamais une raison d'absence.

// `confirmed` est une CONCORDANCE entre deux sources, pas une confirmation de
// l'émetteur. Le libellé ne dit donc pas « confirmée ».
export const CALENDAR_STATUSES = {
  confirmed: {
    label: 'Concordante',
    hint: 'même date servie par deux sources distinctes — une concordance, pas une confirmation de la société',
    tone: 'positive',
  },
  estimated: {
    label: 'Divergente',
    hint: 'les deux routes donnent des dates différentes : les deux sont affichées, aucune n’est retenue',
    tone: 'warning',
  },
  single_source: {
    label: 'Source unique',
    hint: 'une seule route a une date : rien n’a été recoupé',
    tone: 'neutral',
  },
};

export function calendarStatus(status) {
  if (!status) return null;
  return CALENDAR_STATUSES[status] ?? null;
}

// Pourquoi une seule source. La cause dit surtout si ça peut CHANGER — la
// seule chose dont un lecteur a besoin pour décider de revenir voir.
export const SINGLE_SOURCE_CAUSES = {
  other_route_does_not_cover_listing:
    'l’autre route ne couvre pas cette cotation — aucun recoupement possible, et cela ne changera pas',
  other_route_not_published:
    'l’autre route n’annonce pas encore de date — le recoupement peut venir',
  other_route_unavailable:
    'l’autre route n’a pas répondu — à revoir plus tard',
  same_underlying_source:
    'les deux routes lisent le même fournisseur — une seule lecture, rien n’a été recoupé',
};

export function singleSourceCauseLabel(cause) {
  if (!cause) return null;
  return SINGLE_SOURCE_CAUSES[cause] ?? null;
}

// Même vocabulaire que les colonnes payantes (`watchlist_metrics` côté back).
export const CALENDAR_UNAVAILABLE_REASONS = {
  not_published: 'aucune date à venir annoncée par les sources jointes',
  source_unavailable: 'au moins une source n’a pas répondu — à revoir plus tard',
};

export function calendarUnavailableReasonLabel(reason) {
  if (!reason) return null;
  return CALENDAR_UNAVAILABLE_REASONS[reason] ?? null;
}

// Les deux routes, nommées comme l'écran les montre. Aucune n'est présentée
// comme plus fiable : l'ordre d'affichage est celui du back (alphabétique).
export const CALENDAR_ROUTES = {
  earnings_calendar: 'calendrier des résultats',
  earnings_surprises: 'historique des BPA',
};

export function calendarRouteLabel(route) {
  if (!route) return null;
  return CALENDAR_ROUTES[route] ?? null;
}

export const CALENDAR_SOURCES = {
  finnhub: 'Finnhub',
  fmp: 'FMP',
  yfinance: 'yfinance',
};

export function calendarSourceLabel(source) {
  if (!source || source === 'none') return null;
  return CALENDAR_SOURCES[source] ?? null;
}

// Une source SAUTÉE n'a pas échoué : elle ne couvre pas le titre.
export const SKIPPED_SOURCE_REASONS = {
  non_us_listing: 'cotation hors États-Unis',
};

export function skippedSourceReasonLabel(reason) {
  if (!reason) return null;
  return SKIPPED_SOURCE_REASONS[reason] ?? null;
}
