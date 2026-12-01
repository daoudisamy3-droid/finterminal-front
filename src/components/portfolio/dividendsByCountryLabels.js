// Libellés des dividendes par pays au format 2047 (F53). Un code du back ne doit
// jamais arriver à l'écran tel quel.

// Les colonnes du formulaire. La 202 (pays) n'a pas son numéro en tête : elle
// porte aussi l'origine du pays. La 205 est un PLAFOND, pas un crédit.
export const COLUMNS_2047 = [
  { key: 'country', label: 'Pays d’origine' },
  { key: 'paidOn', label: 'Encaissé le' },
  { key: 'l203', label: '203 · Montant net encaissé' },
  { key: 'l204', label: '204 · Taux' },
  { key: 'l205', label: '205 · Plafond (203 × 204)' },
  { key: 'l206', label: '206 · Impôt payé à l’étranger' },
  { key: 'l207', label: '207 · Crédit retenu' },
];

export const COUNTRY_BASIS = {
  isin: 'D’après le code ISIN',
  adr_profile: 'Société d’un certificat américain (ADR), d’après son profil',
};

export const COUNTRY_REASONS = {
  no_isin: 'dividende saisi sans code ISIN : pays inconnu',
  adr_status_unknown:
    'impossible de savoir si ce titre américain est un certificat d’une société étrangère : pays inconnu',
  adr_country_unknown: 'certificat américain dont la source ne donne pas le pays',
};

export const FX_REASONS = {
  fixing_not_published_yet: 'cours de change BCE du jour pas encore publié',
  no_ecb_fixing: 'pas de cours de change BCE disponible pour ce jour : aucun montant en euros',
};

// `country_unknown` se tait : la raison du pays le dit déjà.
export const RATE_REASONS = {
  rate_not_deposited: 'pas de taux transcrit pour ce pays : aucun plafond calculé',
  country_unknown: null,
};

export const GENERIC_REASON = 'donnée non disponible';

export const WITHHOLDING_REASONS = { withholding_not_entered: 'non saisie' };

export const LINE_CAVEATS = {
  adr_country_without_sec_witness:
    'à vérifier sur ton relevé : aucun document de la SEC ne confirme le pays de ce certificat',
  withholding_above_15pct_of_gross:
    'à vérifier : la retenue dépasse 15 % du brut, le calcul sur le net et le taux de la convention ne coïncident plus',
};

// `rate_from_2025_notice` : l'année est dans le code.
export const OLD_NOTICE = /^rate_from_(\d{4})_notice$/;
export const oldNoticeText = (year) =>
  `à vérifier : taux de la notice des revenus ${year}, celle de l’année du dividende n’est pas transcrite`;

export const GENERIC_CAVEAT = 'un point à vérifier sur cette ligne';

export const SOURCE_FILES = {
  'impots-brochure-ir-2026-etranger.md': 'Brochure de l’impôt sur le revenu 2026 (revenus étrangers)',
  'impots-notice-2047-2026.md': 'Notice de la 2047 (2026)',
};
