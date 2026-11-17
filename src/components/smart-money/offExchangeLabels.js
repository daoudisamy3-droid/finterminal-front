// Libellés du bloc « Volumes échangés hors bourse » de Smart Money (R41-2,
// back #352). Un code servi inconnu n'a PAS de phrase ici : il s'affiche tel
// quel, jamais remplacé par une phrase devinée.

export const OFF_EXCHANGE_TITLE = 'Volumes échangés hors bourse (FINRA)';

// Ce que mesurent les deux totaux. Les mots du sens des échanges ne sont
// jamais écrits ici : la phrase servie `not_served` le dit elle-même.
export const OFF_EXCHANGE_INTRO =
  'Part du volume de la semaine traitée hors des bourses : sur des plateformes alternatives (ATS) et de gré à gré entre courtiers. Ce sont les deux totaux que FINRA publie, sans recalcul.';

export const COLUMN_LABELS = {
  week: 'Semaine du',
  atsShares: 'ATS (actions)',
  atsShare: 'ATS / total',
  otcShares: 'Gré à gré (actions)',
  otcShare: 'Gré à gré / total',
  consolidated: 'Volume total',
};

// Le palier explique l'âge de la dernière semaine : c'est un calendrier.
export const TIER_LABELS = {
  T1: 'NMS Tier 1',
  T2: 'NMS Tier 2',
};

export const SHARE_REASONS = {
  split_in_window:
    'fractionnement après cette semaine : FINRA publie les volumes tels que négociés, Yahoo les corrige — la part ne se calcule pas',
  consolidated_missing_for_week: 'volume total de cette semaine absent chez Yahoo',
  consolidated_unavailable: 'volume total indisponible : Yahoo n’a pas répondu',
  splits_unavailable:
    'liste des fractionnements illisible : la part n’est pas calculée, les deux bases pourraient différer',
  exceeds_consolidated:
    'les volumes FINRA dépassent le volume total de Yahoo : les deux sources se contredisent, la part n’est pas servie',
};

export const OFF_EXCHANGE_NO_ROWS =
  'FINRA n’a publié aucune ligne pour ce symbole sur la fenêtre lue. Ce n’est pas un volume nul : FINRA rend la même réponse vide pour un titre sans déclaration et pour un symbole qu’il ne connaît pas.';
export const OFF_EXCHANGE_SOURCE_DOWN =
  'FINRA n’a pas répondu : aucun volume n’est affiché, ce qui ne veut pas dire qu’il n’y en a pas. Réessayer plus tard.';
export const OFF_EXCHANGE_UNREACHABLE = 'Volumes hors bourse indisponibles';
export const OFF_EXCHANGE_MALFORMED =
  'Réponse illisible : on ne sait pas ce que FINRA a servi, rien n’est affiché.';
export const OFF_EXCHANGE_REVISED = 'révisée après publication';
export const OFF_EXCHANGE_UNKNOWN_CODE = 'Code servi :';

// Mots interdits dans ce qui atteint l'écran (vérifiés par
// `check:off-exchange`, commentaires retirés). La phrase servie `not_served`
// contient deux d'entre eux dans sa propre négation : le check l'épingle.
export const FORBIDDEN_OFF_EXCHANGE_WORDS = [
  'achat', 'achats', 'acheteur', 'acheteurs', 'acheter',
  'vente', 'ventes', 'vendeur', 'vendeurs', 'vendre',
  'accumulation', 'distribution', 'signal', 'haussier', 'baissier',
  'anormal', 'anormale', 'suspect', 'suspecte', 'inquiétant', 'alerte',
  'bon', 'mauvais', 'fort', 'faible', 'élevé', 'élevée', 'dark pool',
  'opportunité', 'manipulation', 'institutionnels',
];
