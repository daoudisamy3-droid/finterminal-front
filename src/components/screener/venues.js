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
};

export function micLabel(code) {
  if (!code) return '—';
  return MIC_LABELS[code] ?? code;
}
