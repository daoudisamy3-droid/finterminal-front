// Libellés des places de cotation, indexés par MIC (ISO 10383).
//
// Même principe que markets/labels.js et macro/labels.js : un code backend ne
// doit jamais arriver brut à l'écran. `/api/v1/screener/options` ne renvoie que
// des codes — la colonne humaine `market` du dataset amont n'est pas stockée
// côté back. TODO : la stocker côté back serait le correctif propre ; hors
// scope de cette PR, décision consciente et non un oubli.
//
// Seules les places qui comptent sont mappées : la whitelist US qui pilote le
// périmètre par défaut, XETR (positions du portefeuille), et les places les
// plus volumineuses du dataset. Le repli `?? code` couvre les 45 autres.

export const MIC_LABELS = {
  // Whitelist US — périmètre par défaut du screener
  XNYS: 'New York Stock Exchange',
  XNAS: 'NASDAQ',
  XASE: 'NYSE American',
  ARCX: 'NYSE Arca',
  BATS: 'Cboe BZX',
  // Hors whitelist mais américain, atteignable explicitement
  OTCM: 'OTC Markets (États-Unis)',
  // Allemagne — XETR porte les positions du portefeuille
  XETR: 'Xetra',
  XFRA: 'Francfort',
  XSTU: 'Stuttgart',
  XBER: 'Berlin',
  XMUN: 'Munich',
  XDUS: 'Düsseldorf',
  XHAM: 'Hambourg',
  XHAN: 'Hanovre',
  // Europe
  XLON: 'Londres',
  XPAR: 'Euronext Paris',
  XAMS: 'Euronext Amsterdam',
  XBRU: 'Euronext Bruxelles',
  XMIL: 'Borsa Italiana',
  XMAD: 'Madrid',
  XSWX: 'SIX Suisse',
  XWBO: 'Vienne',
  XSTO: 'Stockholm',
  XOSL: 'Oslo',
  XCSE: 'Copenhague',
  XHEL: 'Helsinki',
  // Amériques
  XTSE: 'Toronto',
  XTSX: 'TSX Venture',
  XMEX: 'Mexico',
  BVMF: 'B3 (Brésil)',
  // Asie-Pacifique
  XJPX: 'Tokyo',
  XHKG: 'Hong Kong',
  XSHG: 'Shanghai',
  XSHE: 'Shenzhen',
  XKRX: 'Corée (KRX)',
  XNSE: 'NSE (Inde)',
  XBOM: 'BSE (Inde)',
  XASX: 'Australie (ASX)',
  XTAI: 'Taïwan',
  XSES: 'Singapour',
  // LES TRENTE-UNE PLACES QUI RESTAIENT EN CODE BRUT.
  //
  // Mesuré le 2026-09-19 : `/screener/options` sert **71** MIC, la table n'en
  // nommait que **40**, et le repli `?? code` mettait « XJSE » ou « XTAE » dans
  // une liste déroulante par ailleurs en français. Ce n'était pas gênant tant
  // que le screener décrivait le portefeuille ; c'est un obstacle direct dès
  // que la découverte hors US est l'objet — la table d'univers porte
  // 117 pays et 84 places, et une place qu'on ne sait pas lire n'est pas une
  // place qu'on explore. Les trente et une manquantes, dans l'ordre de leur
  // code, avec le pays quand le nom seul ne le donne pas.
  AQXE: 'Aquis Europe',
  ASEX: 'Athènes',
  BVCA: 'Caracas',
  DSMD: 'Doha',
  MISX: 'Moscou (MOEX)',
  NEOE: 'NEO (Canada)',
  ROCO: 'Taipei Exchange (TPEx)',
  XBKK: 'Bangkok',
  XBUD: 'Budapest',
  XBUE: 'Buenos Aires',
  XCAI: 'Le Caire',
  XCNQ: 'Canadian Securities Exchange',
  XCOL: 'Colombie (BVC)',
  XDUB: 'Dublin (Euronext)',
  XFKA: 'Fukuoka',
  XICE: 'Reykjavik (Nasdaq Islande)',
  XIDX: 'Jakarta',
  XIST: 'Istanbul',
  XJSE: 'Johannesburg',
  XKLS: 'Kuala Lumpur (Bursa Malaysia)',
  XKOS: 'KOSDAQ (Corée)',
  XLIS: 'Lisbonne (Euronext)',
  XLIT: 'Vilnius (Nasdaq Lituanie)',
  XNZE: 'Nouvelle-Zélande (NZX)',
  XPRA: 'Prague',
  XRIS: 'Riga (Nasdaq Lettonie)',
  XSAP: 'Sapporo',
  XSAU: 'Riyad (Tadawul)',
  XSGO: 'Santiago du Chili',
  XTAE: 'Tel-Aviv',
  XTAL: 'Tallinn (Nasdaq Estonie)',
};

export function micLabel(code) {
  if (!code) return '—';
  return MIC_LABELS[code] ?? code;
}

/**
 * Le repli reste, et il reste NÉCESSAIRE : l'univers est régénéré à la main
 * côté back, et une place ajoutée ne doit pas devenir introuvable parce que
 * cette table n'a pas suivi. `check:non-us` compare la table aux MIC réellement
 * servis et nomme ceux qui manqueraient — un compteur, pas une interdiction.
 */
export function unmappedMics(served) {
  if (!Array.isArray(served)) return [];
  return served.filter((code) => !MIC_LABELS[code]);
}
