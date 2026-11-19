// Libellés de Marchés › Séances (F13). Une clé inconnue n'a pas de libellé :
// le code servi s'affiche tel quel, jamais une phrase inventée.

export const SESSION_STATUS_LABELS = {
  open: 'Ouverte',
  break: 'Pause de midi',
  closed: 'Fermée',
};

export const CLOSED_REASON_LABELS = {
  before_open: 'avant l’ouverture',
  after_close: 'après la clôture',
  weekend: 'week-end',
  holiday: 'jour férié',
};

// Ce vers quoi la place bascule au prochain changement servi. La sortie d'une
// pause vers `open` se dit « Reprise » (voir `nextChangeLabel`).
export const NEXT_CHANGE_LABELS = {
  open: 'Ouverture',
  closed: 'Clôture',
  break: 'Début de la pause',
};

export const UNAVAILABLE_REASON_LABELS = {
  outside_calendar_bounds:
    'Instant au-delà des bornes du calendrier publié : aucun état n’est affirmé pour ce jour.',
};
