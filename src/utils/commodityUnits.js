/**
 * Unité de quantité d'un cours de matière première (Marchés, F171-4).
 *
 * `/markets/commodities` sert une devise par ligne, jamais la quantité qu'un
 * cours achète. Elle n'est posée ici que pour les neuf symboles Yahoo dont
 * elle a été MESURÉE le 28/12/2026 : chaque cours servi, rapporté aux prix
 * mensuels de la Banque mondiale de novembre 2026 (`commodities_pink_sheet`,
 * unités publiées), ne tombe juste qu'avec une seule unité — or 3 607,4 contre
 * 3 821 $/once troy, WTI 80,17 contre 86,9 $/baril, gaz 2,755 contre
 * 2,94 $/MMBtu, cuivre 5,48 × 2 204,62 livres par tonne = 12 081 contre
 * 13 109 $/t, blé 5,375 × 36,74 boisseaux par tonne = 197 contre 239 $/t
 * (blé tendre rouge d'hiver), maïs 4,38 × 39,37 = 172 contre 212 $/t. Mesures
 * et générateur : `marches_f171_4_2026_12_28.json`.
 *
 * Un autre symbole (repli TwelveData, `WHEAT: "ZW/USD"`) n'a pas d'unité
 * mesurée : sa devise seule est écrite.
 */

const UNITS_BY_SYMBOL = {
  'GC=F': 'once troy',
  'SI=F': 'once troy',
  'PL=F': 'once troy',
  'CL=F': 'baril',
  'BZ=F': 'baril',
  'NG=F': 'MMBtu',
  'HG=F': 'livre',
  'ZW=F': 'boisseau',
  'ZC=F': 'boisseau',
};

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Cours, variation et unité affichés d'une ligne.
 * Z4-9 : la division par 100 suit la DEVISE servie (`USX`, cents de dollar),
 * jamais le nom de la matière : un blé servi en dollars reste en dollars.
 */
export function commodityQuote(item) {
  const cents = item?.currency === 'USX';
  const scale = (v) => (isNumber(v) ? (cents ? v / 100 : v) : null);
  const currency = cents ? 'USD' : item?.currency || null;
  const unit = UNITS_BY_SYMBOL[item?.symbol] ?? null;
  let unitText = null;
  if (currency && unit) unitText = `${currency} / ${unit}`;
  else if (currency) unitText = currency;
  else if (unit) unitText = `par ${unit}, devise non servie`;
  return {
    price: scale(item?.price),
    change: scale(item?.change),
    unitText,
    centsNote: cents ? 'cours servi en cents de dollar (USX), écrit ici en dollars' : null,
  };
}
