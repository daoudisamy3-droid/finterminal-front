/**
 * Sélection des vues de volatilité de `/portfolio/risk` (forme v5).
 *
 * Module SANS JSX, et c'est délibéré : le dépôt n'a pas de lanceur de tests, et
 * `scripts/check-risk-currency.mjs` doit pouvoir importer cette logique dans
 * node sans transformer du JSX. Ce qui se vérifie vit ici ; ce qui se regarde
 * reste dans le composant.
 *
 * DOCTRINE — aucun calcul financier ne passe par ce fichier. v5 sert la
 * volatilité DÉJÀ ANNUALISÉE dans les deux vues (`native`, `eur`), là où l'ancien
 * bloc ne servait qu'un écart-type quotidien que le front devait multiplier par
 * √252 pour le comparer à la GARCH. Cette multiplication a été SUPPRIMÉE, pas
 * déplacée. La seule opération de ce module est une comparaison d'égalité entre
 * deux champs servis.
 */

/**
 * Vue de volatilité d'une ligne, dans la devise de compte et — seulement quand
 * cela veut dire quelque chose — dans sa devise de cotation.
 *
 * `showNative` est la décision de tout le chantier, et elle tient en un test
 * d'égalité : une ligne qui cote DÉJÀ dans la devise de compte n'a pas deux
 * vues. Mesuré sur le payload réel du 2026-09-04, AIXA sort à
 * 51,930870800050165 dans `native` ET dans `eur` — la même valeur au bit près,
 * parce qu'il n'y a rien à convertir. Afficher ce chiffre deux fois n'ajouterait
 * aucune information et suggérerait un défaut là où il y a une identité.
 *
 * Les trois autres lignes cotent en dollars et portent un vrai écart, dans les
 * DEUX sens : +0,57 point sur RIO (le natif est au-dessus), −0,75 sur EOG et
 * −1,18 sur TMDX (le natif est en dessous). Le change n'est pas un supplément
 * qu'on retranche, c'est une devise qui n'est pas la sienne.
 */
export function lineVolatilityView(position, accountCurrency) {
  if (!position) return null;

  // Le back nomme le champ d'après la devise de compte qu'il sert aujourd'hui
  // (`account_currency: "EUR"`). Le jour où il en servirait une autre, c'est le
  // NOM du champ qui changerait, et cette ligne avec lui.
  const views = position.volatility_annualized_pct ?? {};
  const sessions = position.volatility_sessions ?? {};
  const lineCurrency = position.currency ?? null;

  const showNative =
    lineCurrency != null && accountCurrency != null && lineCurrency !== accountCurrency;

  return {
    ticker: position.ticker ?? null,
    // Vue par défaut : la devise de COMPTE. C'est la volatilité que subit le
    // porteur, pas celle d'un investisseur en dollars.
    account: views.eur ?? null,
    // Échantillon de la vue de compte, PAR LIGNE. Il diffère de celui de la
    // GARCH : la conversion écarte les séances sans fixing ECB (12 sur cinq ans
    // pour les lignes en dollars, 0 pour la ligne en euros). Servir un compte
    // global ferait passer un écart de périmètre pour un écart de méthode.
    accountSessions: sessions.eur ?? null,
    native: showNative ? views.native ?? null : null,
    nativeCurrency: showNative ? lineCurrency : null,
    showNative,
  };
}

/**
 * Le bloc de covariance à afficher : celui de la devise de compte.
 *
 * `portfolio` (USD) reste servi par l'API — il n'est simplement plus lu. Passer
 * par cette fonction plutôt que par un `data.portfolio_eur` recopié dans deux
 * composants donne un seul endroit à regarder pour vérifier que la vue dollar a
 * bien disparu de l'affichage.
 */
export function accountCurrencyBlock(payload) {
  return payload?.portfolio_eur ?? null;
}
