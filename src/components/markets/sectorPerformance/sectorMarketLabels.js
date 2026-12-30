/**
 * Marchés › Secteurs — le marché lu (P30 étape 1), libellés.
 *
 * L'adresse porte le mot français (`?marche=us|monde|europe|france|allemagne|royaume-uni|japon|australie|arabie-saoudite`), la route le mot
 * du back (`?market=us|world|europe|fr|de|uk|jp|au|sa`). États-Unis est le défaut : il n'écrit
 * rien dans l'adresse et n'envoie aucun paramètre, la vue US reste celle d'avant.
 */

export const SECTOR_MARKETS = [
  { address: 'us', api: 'us', label: 'États-Unis' },
  { address: 'monde', api: 'world', label: 'Monde' },
  { address: 'europe', api: 'europe', label: 'Europe' },
  // P30 étape 2 : un pays, sans ETF : un calcul sur les sociétés cotées à Paris.
  // `domicile` : le pays tel que la base des sociétés l'écrit (`universe.country`) ;
  // il ne sert qu'à marquer, dans le détail, une société étrangère rattachée.
  { address: 'france', api: 'fr', label: 'France', kind: 'calcul', domicile: 'France' },
  // Même calcul, sociétés cotées à Xetra (calendrier XETR).
  { address: 'allemagne', api: 'de', label: 'Allemagne', kind: 'calcul', domicile: 'Germany' },
  // Même calcul, sociétés cotées à Londres (calendrier XLON), servi en livres ET en euros.
  { address: 'royaume-uni', api: 'uk', label: 'Royaume-Uni', kind: 'calcul', domicile: 'United Kingdom' },
  // Même calcul, sociétés cotées à Tokyo (place JPX, calendrier XTKS), servi en yens ET en euros.
  // `companiesPageSize` : un secteur de Tokyo compte des centaines de sociétés (l'industrie :
  // 975 le 28/12) ; le détail les lit par pages (`companies_limit`, back #1473).
  { address: 'japon', api: 'jp', label: 'Japon', kind: 'calcul', domicile: 'Japan', companiesPageSize: 100 },
  // Même calcul, sociétés cotées à l'ASX (calendrier XASX), servi en dollars australiens ET
  // en euros. Lu par pages comme le Japon : le secteur Matériaux compte ~700 sociétés (back #1523).
  { address: 'australie', api: 'au', label: 'Australie', kind: 'calcul', domicile: 'Australia', companiesPageSize: 100 },
  // Même calcul, sociétés cotées à Tadawul (calendrier XSAU, séance du dimanche au jeudi),
  // servi en riyals SEULEMENT : la BCE ne publie pas le riyal, `value_eur` est absente avec
  // sa raison (`fx_not_published`). 366 sociétés, 60 au plus par secteur : lu entier (back #1528).
  { address: 'arabie-saoudite', api: 'sa', label: 'Arabie saoudite', kind: 'calcul', domicile: 'Saudi Arabia' },
];

export const DEFAULT_SECTOR_MARKET = SECTOR_MARKETS[0];

/** Le marché de l'adresse ; absent ou inconnu → États-Unis. */
export function sectorMarketFromAddress(value) {
  return SECTOR_MARKETS.find((m) => m.address === value) ?? DEFAULT_SECTOR_MARKET;
}

// Les deux classifications servies. Elles ne se recouvrent pas : l'écran le dit.
export const CLASSIFICATION_NOTES = {
  GICS: 'Classification GICS (MSCI et S&P), la même que la vue États-Unis.',
  ICB: 'Classification ICB (FTSE Russell), pas GICS : ses secteurs ne recouvrent pas exactement ceux des vues États-Unis et Monde, et ne se comparent pas case à case.',
};

export const DISTRIBUTION_LABELS = {
  accumulating: 'capitalise ses dividendes',
  distributing: 'distribue ses dividendes',
};

// Toute la réponse sans chiffre (`source: "none"`), hors États-Unis.
export const MARKET_RESPONSE_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune série n’a été lue.',
  no_etf_series_served: 'Aucun des fonds sectoriels de ce marché n’a rendu de série de cours.',
};

// Hors États-Unis, les blocs qui ne lisent que des sociétés américaines ne sont pas montrés.
export const US_ONLY_SENTENCE =
  'Hors États-Unis, cet onglet montre la carte des secteurs lue sur un fonds indiciel par secteur. ' +
  'La liste des sociétés de chaque secteur, leurs fondamentaux déposés à la SEC et les industries pendant les récessions ' +
  'ne portent que sur les États-Unis et ne sont pas montrés ici. La liste des sociétés par pays arrive à l’étape 2.';

// --- P30 étape 2 : un pays, calcul sur les sociétés cotées (France d'abord) ---

// La méthode d'une case calculée, dite telle que le contrat la nomme.
export const COUNTRY_METHOD_LABEL = 'calcul (pondéré par la capitalisation de début de période)';

// Toute la réponse sans chiffre (`source: "none"`) d'un pays.
export const COUNTRY_RESPONSE_REASON_LABELS = {
  no_capture_yet: 'Aucune capture des sociétés de ce marché n’a encore été prise : la première tourne après la clôture d’une séance.',
  store_unreachable: 'La base qui garde les captures est injoignable : aucun chiffre n’a été lu.',
};

// Un horizon sans valeur, sur un calcul.
export const COUNTRY_HORIZON_REASON_LABELS = {
  sample_too_small: 'échantillon trop petit',
};

// Une société écartée d'un calcul, par motif servi (`horizons.*.excluded`).
export const COUNTRY_EXCLUDED_LABELS = {
  absent_at_end: 'absente à la dernière capture',
  no_start_market_cap: 'sans capitalisation au début de la période',
  no_price: 'sans cours',
  price_unit_changed: 'unité de cours changée',
  currency_not_eur: 'cotée dans une autre devise que l’euro',
  split_in_window: 'division d’actions dans la période',
  currency_not_local: 'cotée dans une autre devise que celle du pays',
};

// Une ligne de la cote écartée du pays, par motif servi (`attachment.excluded`).
export const ATTACHMENT_EXCLUDED_LABELS = {
  foreign_domicile: 'émetteurs domiciliés hors du pays (cotations étrangères)',
  domicile_missing: 'domicile inconnu de la base',
  unknown_in_universe: 'lignes absentes de la base des sociétés',
  duplicate_isin: 'doublons d’ISIN (une seule ligne gardée par société)',
  share_class_duplicate: 'autre catégorie d’actions du même émetteur',
  international_order_book: 'lignes du carnet d’ordres international (IOB)',
  currency_not_local: 'sociétés du pays cotées dans une autre devise que la sienne',
  group_market_cap: 'entités d’une double cotation sans nombre d’actions propre (seule la capitalisation du groupe est servie)',
};

// Une société comptée pour le pays hors de la règle du domicile, par motif servi (`attachment.attached`).
export const ATTACHMENT_ATTACHED_LABELS = {
  attached_primary_listing:
    'rattachées par la règle de la cotation d’origine (aucune cotation dans leur pays de domicile ni dans un pays tiers)',
  attached_by_isin: 'domicile non renseigné, ISIN du pays',
  crown_dependency: 'dépendance de la Couronne (Jersey, Guernesey, île de Man), comptée au Royaume-Uni',
  named_exception: 'rattachées par une exception nommée',
};

// Les dépendances de la Couronne, telles que la base des sociétés les écrit (`universe.country`).
export const CROWN_DEPENDENCIES = ['Jersey', 'Guernsey', 'Isle of Man'];

// Une société étrangère comptée pour le pays, dans la liste des sociétés d'un secteur.
export const ATTACHED_BY_LABELS = {
  named_exception: 'rattachée par une exception nommée',
  attached_primary_listing: 'rattachée par la cotation d’origine',
  attached_by_isin: 'rattachée : domicile non renseigné, ISIN du pays',
  crown_dependency: 'dépendance de la Couronne, comptée au Royaume-Uni',
};

// La performance en euros d'un pays hors zone euro, quand elle manque (`value_eur_unavailable_reason`).
export const EUR_VALUE_REASON_LABELS = {
  fx_unavailable: 'fixing BCE de début ou de fin de période manquant ou trop ancien',
  fx_not_published: 'la BCE ne publie aucun taux de référence pour cette devise',
};

// La source d'un taux de change servi (`fx.source`).
export const FX_SOURCE_LABELS = {
  ecb_reference_rate: 'taux de référence BCE',
};

export const INDUSTRY_REASON_LABELS = {
  industry_missing_in_universe: 'industrie non renseignée dans la base des sociétés',
};

// Hors États-Unis, sur un pays : la liste des sociétés est là, les blocs SEC non.
export const COUNTRY_US_ONLY_SENTENCE =
  'Les fondamentaux déposés à la SEC et les industries pendant les récessions ne portent que sur les États-Unis et ne sont pas montrés ici.';
