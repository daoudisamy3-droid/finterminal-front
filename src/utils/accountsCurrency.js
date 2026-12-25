/**
 * LA DEVISE DES COMPTES SE LIT DANS UNE DONNÉE SERVIE, JAMAIS DANS LA COTATION (F163).
 *
 * Les écrans de comptes prenaient `profile.financialCurrency ?? profile.currency`.
 * Or `/profile` sort le plus souvent de FMP, qui ne sert PAS `financialCurrency` :
 * le repli tombait sur la devise de COTATION. Mesuré au MCP le 2026-12-25 sur NVO
 * (en portefeuille) : profil FMP `currency: "USD"` sans devise des comptes, quand
 * `/ratios` sert `currency_check.financial_currency: "DKK"` et `/fundamentals`
 * des comptes en couronnes. Le résultat net, le bilan et les flux s'affichaient
 * en « $ », environ sept fois trop gros, et la pastille « comptes en … » de
 * l'en-tête ne s'allumait pas.
 *
 * Ordre de lecture, du plus direct au moins direct, et rien d'autre :
 * 1. `profile.financialCurrency` — servi quand le profil sort de Yahoo (TCEHY :
 *    cours USD, comptes CNY) ;
 * 2. `ratios.currencyCheck.financial_currency` — `/ratios` (voie Yahoo) lit la
 *    même clé `.info` et la sert pour TOUTE cotation (AAPL : USD, NVO : DKK) ;
 * 3. `ratios.amounts.currency` — le bloc des montants, dans la devise des comptes ;
 * 4. sinon `null` : les montants sortent NUS (règle de `formatCurrency`), jamais
 *    étiquetés de la devise de cotation. Un titre américain dont `/ratios` est en
 *    panne perd son « $ » ; c'est le prix d'une étiquette qui ne ment plus.
 *
 * `/ratios` est déjà lu par l'en-tête de chaque fiche (même clé de requête) :
 * aucune requête de plus.
 */
export function accountsCurrencyOf(profile, ratios) {
  const fromProfile = profile?.financialCurrency;
  if (fromProfile) return fromProfile;
  const fromCheck = ratios?.currencyCheck?.financial_currency;
  if (fromCheck) return fromCheck;
  const fromAmounts = ratios?.amounts?.currency;
  if (fromAmounts) return fromAmounts;
  return null;
}
