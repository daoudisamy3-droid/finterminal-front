// Libellés de la fiche fiscale du compte (F54). Un code ou un nom de fichier du
// back ne doit jamais arriver à l'écran tel quel.

export const ITEM_LABELS = {
  pfu_rate: 'Prélèvement forfaitaire sur les dividendes',
  social_rate_from: 'Nouveau taux des prélèvements sociaux à partir du',
  option_bareme: 'Option pour le barème progressif',
  dispense_threshold: 'Seuil de revenu pour la dispense d’acompte',
  dispense_deadline: 'Date limite de l’attestation de dispense',
  form_2778_div_deadline: 'Échéance de la 2778-DIV',
  form_3916_fine: 'Amende pour un compte étranger non déclaré (3916)',
  form_3916_with: 'Dépôt de la 3916',
  payer_established_in_france: 'Le courtier est-il établi en France ?',
  account_abroad_3916: 'Ce compte doit-il figurer sur la 3916 ?',
  ifu_2561_ter: 'Récapitulatif fiscal annuel (IFU) fourni par le courtier ?',
  household_rfr_vs_threshold: 'Ton revenu fiscal de référence est-il sous le seuil ?',
  social_levies_below_threshold_foreign_payer:
    'Comment payer les prélèvements sociaux sous le seuil avec un courtier étranger ?',
  form_2042_2027_deadline: 'Date limite de la déclaration 2027',
};

export const GENERIC_ITEM = 'Autre point de la fiche';

export const SOURCE_FILES = {
  'service-public-prelevements-sociaux-2026-11-30.md': 'Service-Public, prélèvements sociaux',
  'impots-brochure-ir-2026-rcm.md': 'Brochure de l’impôt sur le revenu 2026 (revenus de placement)',
  'impots-brochure-ir-2026-nouveautes.md': 'Brochure de l’impôt sur le revenu 2026 (nouveautés)',
  'bofip-2778-div-2026-11-30.md': 'BOFiP (doctrine fiscale), 2778-DIV',
  'bofip-comptes-etranger-3916-2026-11-30.md': 'BOFiP (doctrine fiscale), comptes à l’étranger',
};

export const SILENT_SOURCE = 'le texte n’en dit rien';
export const NO_SOURCE = 'aucune source publiée';

export const JUDGED_REASONS = {
  currency_mismatch: 'non jugé : le montant saisi n’est pas dans la devise de la ligne',
  paid_before_social_rate_from: 'non jugé : payé avant le nouveau taux des prélèvements sociaux',
  received_above_gross:
    'non jugé : reçu supérieur au brut attendu (quantité ou dividende à vérifier)',
};

export const DUE_REASONS = {
  dividend_not_entered: 'dividende non saisi : pas de date',
  payment_not_late_yet: 'pas encore saisi, paiement pas en retard : pas de date',
};

export const CONDITIONS = {
  payer_established_in_france: 'si ton courtier est établi en France ou non',
  household_rfr_vs_threshold: 'si ton revenu fiscal de référence est sous le seuil de dispense',
};

export const GENERIC_CONDITION = 'un autre point non vérifié';
export const GENERIC_REASON = 'donnée non disponible';
