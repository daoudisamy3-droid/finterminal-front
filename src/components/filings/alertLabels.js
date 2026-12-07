// Libellés des alertes de dépôt SEC — table, jamais en ligne.
//
// Le back sert DÉJÀ l'étiquette française de chaque alerte (`alert.label`) et
// de chaque type (`definitions[].label`). Cette table ne les réécrit pas :
// deux formulations du même fait divergeraient un jour. Elle ne porte que ce
// que le front doit dire en plus — la profondeur examinée, les deux
// troncatures, et le titre court de chaque type dans un bandeau.
//
// ## Aucune note de gravité, et c'est une décision du back
//
// Un entier « 1 à 3 » ou un mot « élevé » serait lu comme une appréciation de
// l'émetteur, et deux émetteurs au même chiffre passeraient pour comparables.
// L'information est dans l'étiquette : « comptes publiés déclarés non
// utilisables par l'émetteur » dit tout sans qu'on ajoute un adjectif.
// L'ORDRE de `definitions` est un ordre de lecture sur des TYPES d'événement,
// fixé à l'avance et identique pour tous les émetteurs — jamais une
// appréciation d'un émetteur. Le front le reprend tel quel et n'en fabrique
// aucun autre.

// Titre court par type, pour un bandeau où l'étiquette complète du back ne
// tiendrait pas sur une ligne. Elle reste en infobulle et dans le détail.
export const ALERT_SHORT_LABELS = {
  accounts_declared_unreliable: 'Comptes déclarés non utilisables',
  late_financial_report: 'Comptes déposés en retard',
  annual_report_amended: 'Rapport annuel modifié',
  quarterly_report_amended: 'Rapport trimestriel modifié',
  auditor_change: 'Changement de commissaire aux comptes',
  cybersecurity_incident: 'Incident de cybersécurité déclaré',
  asset_acquisition_or_disposition: 'Acquisition ou cession d’actifs',
  material_agreement: 'Accord déclaré significatif',
  officer_or_director_change: 'Dirigeant ou administrateur',
  // Les seize rubriques servies depuis D89 : le raccourci du titre officiel.
  material_agreement_terminated: 'Fin d’un accord significatif',
  bankruptcy_or_receivership: 'Faillite ou administration judiciaire',
  mine_safety_report: 'Sécurité minière',
  financial_obligation_created: 'Obligation financière créée',
  obligation_acceleration_trigger: 'Obligation avancée ou augmentée',
  exit_or_disposal_costs: 'Coûts de retrait d’activité',
  material_impairment: 'Dépréciation d’actifs',
  listing_notice: 'Avis sur la cotation',
  unregistered_equity_sale: 'Titres non enregistrés vendus',
  holder_rights_modified: 'Droits des porteurs modifiés',
  control_change: 'Changement de contrôle',
  charter_or_bylaw_amendment: 'Statuts ou exercice modifiés',
  benefit_plan_trading_suspension: 'Plans des salariés suspendus',
  ethics_code_change: 'Code d’éthique',
  shell_status_change: 'Statut de société sans activité',
  shareholder_director_nominations: 'Candidatures par les actionnaires',
};

export function alertShortLabel(type) {
  if (!type) return null;
  return ALERT_SHORT_LABELS[type] ?? null;
}

// Les deux troncatures. Elles ne se confondent JAMAIS : la première dit
// « il y en avait plus dans la fenêtre », la seconde « la fenêtre n'a pas été
// examinée en entier ». Les confondre ferait lire « rien d'autre » là où il
// faut lire « rien d'autre DANS CE QUI A ÉTÉ EXAMINÉ ».
export const TRUNCATION_KINDS = {
  limit: 'plafond d’affichage atteint',
  index: 'index plus court que la fenêtre demandée',
};

export function truncationKindLabel(kind) {
  if (!kind) return null;
  return TRUNCATION_KINDS[kind] ?? null;
}

export const INDEX_SOURCE_LABELS = {
  'submissions.filings.recent': 'index `submissions`, page courante',
};

export function indexSourceLabel(code) {
  if (!code) return null;
  return INDEX_SOURCE_LABELS[code] ?? null;
}

// Mots interdits à l'écran, relus par `scripts/check-valuation.mjs` par
// FRONTIÈRE DE MOT. Exportés pour la vérification, jamais utilisés pour
// filtrer quoi que ce soit.
export const FORBIDDEN_ALERT_WORDS = [
  'danger',
  'dangereux',
  'fraude',
  'frauduleux',
  'grave',
  'graves',
  'alarme',
  'alarmant',
  'suspect',
  'suspecte',
  'vendre',
  'acheter',
  'sévère',
  'critique',
];
