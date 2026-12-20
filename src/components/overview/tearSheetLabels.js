/**
 * Libellés de la fiche synthèse (R31-2), sur `/tear-sheet` (back #331). Un
 * concept, une rubrique ou un outil inconnus ne rendent RIEN : jamais un
 * identifiant machine à l'écran. Une raison d'absence inconnue garde son code,
 * sans phrase inventée.
 */

export const TEAR_SHEET_TITLE = 'Fiche synthèse';

export const RUBRIC_LABELS = {
  identity: 'Identité',
  price: 'Cours',
  valuation: 'Valorisation',
  quality: 'Qualité des comptes',
  risk: 'Risque',
  consensus_ownership: 'Consensus et actionnaires',
};

export const CONCEPT_LABELS = {
  name: 'Nom',
  sector: 'Secteur (tel que servi)',
  country: 'Pays (tel que servi)',
  currency: 'Devise de cotation',
  exchange: 'Place',
  price: 'Cours',
  market_cap: 'Capitalisation',
  high_52w: 'Plus haut 52 semaines',
  low_52w: 'Plus bas 52 semaines',
  pe_trailing: 'PER (12 derniers mois)',
  pe_forward: 'PER (prochains 12 mois)',
  pb: 'Cours / actif net',
  ev_ebitda: 'Valeur d’entreprise / EBITDA',
  dividend_yield: 'Rendement du dividende',
  roic: 'ROIC',
  interest_coverage: 'Couverture des intérêts',
  net_debt_to_ebitda: 'Dette nette / EBITDA',
  piotroski: 'Score de Piotroski',
  altman_z: 'Altman Z″ (1995)',
  // Le libellé dit ce que le back sert : un GARCH(1,1) à un jour, annualisé —
  // JAMAIS « volatilité 1 an », qui serait une autre mesure.
  volatility: 'Volatilité GARCH(1,1) à un jour, annualisée',
  beta: 'Bêta',
  max_drawdown: 'Plus forte baisse depuis un sommet',
  target_mean: 'Objectif de cours moyen des analystes',
  analyst_count: 'Nombre d’analystes',
  institutions_pct: 'Détenu par les institutions',
  insiders_pct: 'Détenu par les initiés',
};

/** Les huit outils lus par la fiche, pour nommer celui qui n'a pas répondu. */
export const TOOL_LABELS = {
  ticker_profile: 'Profil',
  ticker_quote: 'Cotation',
  ticker_ratios: 'Ratios',
  ticker_quality: 'Qualité des comptes',
  ticker_volatility: 'Volatilité GARCH',
  ticker_risk_metrics: 'Mesures de risque',
  ticker_price_target: 'Objectif de cours',
  ticker_holders: 'Actionnaires',
};

/**
 * Raisons d'absence propres à la fiche, puis raisons RELAYÉES des outils
 * d'origine qui ont été mesurées dans la fixture. Les raisons de `/quality`
 * passent ensuite par la table de l'onglet Qualité (une seule phrase par
 * raison dans le dépôt).
 */
export const TEAR_SHEET_REASONS = {
  tool_unavailable: 'L’outil qui sert ce chiffre n’a pas répondu.',
  // L'outil a répondu : son refus (503) est relayé `tool_unavailable` (F101).
  history_truncated: 'Historique de cours incomplet chez la source.',
  no_source_answered: 'Aucune source n’a répondu pour ce chiffre.',
  not_served_by_source: 'Non servi par la source.',
  source_shape_not_mapped: 'Cette source sert une autre forme de donnée : le chiffre n’est pas lu, plutôt que de mélanger deux définitions.',
  no_fiscal_year_served: 'Aucun exercice servi.',
  quote_and_financial_currency_differ:
    'Retenu : la source mêle la devise de cotation et la devise des comptes, sans conversion.',
  // Refus relayé d'un 404 étiqueté (back #593) : générique, le motif servi suit.
  out_of_coverage: 'Pas disponible pour ce titre : l’outil qui sert ce chiffre ne le couvre pas.',
};

/**
 * La même raison, dite plus précisément sur un concept : `/volatility` ne rend
 * `out_of_coverage` que sous les 1 000 séances de son GARCH (TTAN 489, 6525.T
 * 751) ; `non_positive_ebitda` sur le multiple (back #869) ne parle pas de
 * dette, comme le ferait la phrase de l'onglet Qualité. Le P/E d'une société
 * en perte (back #872) n'avait aucune phrase : le code s'affichait.
 */
export const CONCEPT_REASONS = {
  volatility: {
    out_of_coverage: 'Historique de cours trop court pour ce calcul.',
    // Servi sur AIXA.DE le 2026-12-05 : le code s'affichait. Les 1 000 séances
    // sont là (sinon `out_of_coverage`), c'est l'ajustement du GARCH qui sort.
    degenerate_fit:
      'Le calcul n’a pas trouvé de réglage exploitable sur cet historique : la source a répondu et l’historique est assez long.',
  },
  beta: { insufficient_history: 'Historique de cours trop court pour ce calcul.' },
  ev_ebitda: { non_positive_ebitda: 'Pas de multiple : EBITDA nul ou négatif.' },
  pe_trailing: { non_positive_earnings: 'Pas de multiple : résultat net nul ou négatif.' },
  // Les trois raisons de `/holders` (back #876).
  insiders_pct: {
    not_published_by_source: 'La source ne publie pas ce chiffre pour ce titre.',
    out_of_bounds: 'La source sert une part impossible (hors de 0 à 100 %) : elle n’est pas reprise.',
    source_unavailable: 'La source n’a pas répondu pour ce chiffre.',
  },
};

export const UNKNOWN_REASON_PREFIX = 'Absent, raison servie :';

export const COVERAGE_TEXT = (served, total) => `${served} chiffres servis sur ${total}`;
export const TOOLS_UNAVAILABLE_PREFIX = 'Sans réponse :';

export const PRICED_AT_PREFIX = 'relevé le';
export const MARKET_STATE_PREFIX = 'état de séance';
export const ACCOUNTS_NOTE = (year, currency) =>
  [year != null ? `exercice ${year}` : null, currency ? `comptes en ${currency}` : null]
    .filter(Boolean)
    .join(', ');
export const MISSING_INPUTS_PREFIX = 'postes manquants :';
export const PIOTROSKI_EVALUATED = (evaluated, total) =>
  total != null && evaluated !== total ? `${evaluated} critères évalués sur ${total}` : null;
export const NEGATIVE_NET_DEBT_NOTE = 'négative : la trésorerie dépasse la dette';
export const BETA_NOTE = (benchmark, frequency) =>
  [
    benchmark ? `contre ${benchmark}` : null,
    frequency === 'weekly' ? 'rendements hebdomadaires (titre et indice ne clôturent pas à la même heure)'
      : frequency === 'daily' ? 'rendements quotidiens' : null,
  ]
    .filter(Boolean)
    .join(', ');
export const UNKNOWN_NATURE_PREFIX = 'nature servie :';
// Yahoo compte les gros actionnaires parmi les « initiés » : OXY 26,8 % servis
// le 2026-12-05, ≈ 0,5 % au groupe des dirigeants et 32,43 % à Berkshire dans
// son proxy (`docs/phase0/part-dirigeants.md` du back).
export const INSIDERS_LARGE_HOLDERS_NOTE =
  'dirigeants, administrateurs et gros actionnaires (aux États-Unis, à partir de 10 % du capital) : ce n’est pas la part des seuls dirigeants';
export const INSTITUTIONS_ABOVE_100_NOTE =
  'au-delà de 100 % : servi tel quel par la source, jamais borné.';

export const TEAR_SHEET_UNREACHABLE = 'Fiche synthèse indisponible : la requête n’a pas abouti.';
export const TEAR_SHEET_UNKNOWN = 'Fiche synthèse indisponible pour ce symbole.';
export const PROVENANCE_HINT = 'Survoler un chiffre affiche l’outil, la source et le chemin qui le servent.';
