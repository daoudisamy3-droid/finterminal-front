// Les mots de la séance de la veille (F109). Les clés de `reasons` sont les
// valeurs de `closing_quote_check.reason` du back (D147-1), dans son ordre.
export const CLOSING_QUOTE_LABELS = {
  session: (day) => `Séance du ${day}`,
  filled: "prix de la cotation de clôture, la source ne l'a pas encore écrite",
  empty: "pas de bougie, la source n'a pas encore écrit la clôture et",
  reasons: {
    quote_unreadable: "la cotation de clôture n'a pas pu être lue",
    place_not_measured: "cette place n'a pas été vérifiée",
    row_not_last_closed_session: "cette ligne n'est pas la dernière séance close",
    quote_not_dated_session: "la cotation disponible n'est pas de ce jour-là",
    quote_before_session_close: "la cotation disponible date d'avant la fermeture",
    volume_differs: 'la cotation ne porte pas le même volume que la séance',
    dividend_after_session:
      "un dividende a été détaché depuis, la cotation n'est plus sur la même base",
  },
  unknown: 'la raison servie est inconnue',
};
