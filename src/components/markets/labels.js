export const INDEX_LABELS = {
  SP500: 'S&P 500',
  NASDAQ: 'NASDAQ',
  DOW: 'Dow Jones',
  RUSSELL2000: 'Russell 2000',
  VIX: 'VIX',
  CAC40: 'CAC 40',
  DAX: 'DAX',
  FTSE100: 'FTSE 100',
  EURO_STOXX_50: 'Euro Stoxx 50',
  NIKKEI: 'Nikkei 225',
  HANG_SENG: 'Hang Seng',
  KOSPI: 'KOSPI',
  ASX200: 'ASX 200',
};

export const INDEX_REGIONS = {
  Americas: ['SP500', 'NASDAQ', 'DOW', 'RUSSELL2000'],
  Europe: ['CAC40', 'DAX', 'FTSE100', 'EURO_STOXX_50'],
  AsiaPacific: ['NIKKEI', 'HANG_SENG', 'KOSPI', 'ASX200'],
};

export const REGION_LABELS = {
  Americas: 'Amériques',
  Europe: 'Europe',
  AsiaPacific: 'Asie-Pacifique',
};

export const COMMODITY_LABELS = {
  GOLD: 'Or',
  SILVER: 'Argent',
  PLATINUM: 'Platine',
  WTI: 'Pétrole WTI',
  BRENT: 'Pétrole Brent',
  NATGAS: 'Gaz naturel',
  COPPER: 'Cuivre',
  WHEAT: 'Blé',
  CORN: 'Maïs',
};

export const COMMODITY_CATEGORIES = {
  precious: ['GOLD', 'SILVER', 'PLATINUM'],
  energy: ['WTI', 'BRENT', 'NATGAS'],
  industrial: ['COPPER'],
  agriculture: ['WHEAT', 'CORN'],
};

export const TICKER_INDUSTRY_LABELS = {
  RIO: 'Minier diversifié',
  EOG: 'Pétrole & gaz',
  VOXR: 'Royalty mining',
  AIXA: 'Semi-conducteurs',
  NVDA: 'Tech',
  'SAP.DE': 'Software',
};

export const USX_KEYS = new Set(['WHEAT', 'CORN']);
