// Libellés du bloc « Multiples justifiés » (R38-2) — table, jamais en ligne.
//
// Vocabulaire fermé du bloc `justified_multiples` de `/equity-valuation`
// (back #348, mesures `docs/phase0/multiples-justifies.md` §5). Une clé
// inconnue rend `null` : l'écran montre alors le code tel quel. Les raisons
// partagées avec le résultat résiduel et le DDM (20-F, devise, aucun
// versement…) sont lues dans `equityValuationLabels.js` et `labels.js`.
//
// Aucun mot de jugement : un multiple de modèle n'est pas un prix à atteindre.
// `check:justified-multiples` relit ce fichier, la logique et le bloc avec la
// liste `FORBIDDEN_VALUATION_WORDS` de `labels.js`, par frontière de mot.

export const JUSTIFIED_TITLE = 'Multiples justifiés — P/B et P/E en avant';
export const JUSTIFIED_SUBTITLE =
  'La croissance que le multiple observé suppose d’abord, puis le multiple du modèle à plusieurs croissances, jamais une colonne seule.';
export const JUSTIFIED_UNREACHABLE = 'Multiples justifiés indisponibles pour le moment';
export const JUSTIFIED_MALFORMED =
  'Réponse du serveur illisible pour ce bloc : rien n’est affiché plutôt qu’un chiffre deviné.';
export const JUSTIFIED_NOT_SERVED =
  'Le serveur ne sert pas encore les multiples justifiés dans cette réponse : rien n’est reconstruit ici.';
export const JUSTIFIED_UNKNOWN_REASON = 'Raison servie sans libellé :';

// Phrase fixe : la règle C3 du back, jamais une croissance posée par défaut.
export const NO_DEFAULT_GROWTH =
  'Aucune croissance n’est posée par défaut : chaque colonne dit la sienne.';

// Le P/E courant de « Comparaison aux pairs » n'est pas sur la même base.
export const OBSERVED_BASIS_NOTE =
  'Le multiple observé est sur la base même du modèle (cours ÷ fonds propres par action du dernier bilan, cours ÷ bénéfice par action prévu). Le P/E courant de la comparaison aux pairs, sur douze mois passés, se lit à côté, jamais à sa place.';

export const GRID_INCOMPLETE =
  'Au moins une colonne n’est pas définie (croissance égale ou supérieure au coût des fonds propres) : aucune colonne n’est affichée seule.';

export const NEGATIVE_ROE_NOTE =
  'Rentabilité prévue des fonds propres négative : les multiples du modèle sont négatifs et servis tels quels, sans plancher.';

export const NEGATIVE_IMPLIED_NOTE =
  'Croissance implicite négative, servie avec son signe : sous ce modèle, le P/B observé suppose une croissance perpétuelle inférieure à zéro, et rien ne la ramène à zéro.';

export const SUSTAINABLE_ROLE =
  'Un constat, jamais la croissance d’un multiple : elle n’entre dans aucune colonne ci-dessus.';

export const ABOVE_COST_LABELS = {
  true: 'au-dessus du coût des fonds propres r : le modèle à croissance constante n’est pas défini à ce taux.',
  false: 'sous le coût des fonds propres r.',
};

// --- Pourquoi un chiffre n'existe pas (raisons propres au bloc) -------------
export const JUSTIFIED_REASONS = {
  eps_next_not_positive:
    'Bénéfice par action prévu nul ou négatif : le P/E en avant n’est pas défini.',
  price_equals_book:
    'Cours égal aux fonds propres par action : la croissance implicite divise par zéro, elle n’est pas définie.',
};

export const PB_OBSERVED_LABEL = 'P/B observé (cours ÷ fonds propres par action B₀)';
export const PE_OBSERVED_LABEL = 'P/E en avant observé (cours ÷ bénéfice par action prévu)';
