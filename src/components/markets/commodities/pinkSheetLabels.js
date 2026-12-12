// Libellés du bloc « Cours mensuels (Banque mondiale) ». Les noms de séries et
// les unités restent ceux de la source, en anglais : aucune traduction n'est
// établie pour les 71.

export const PS_MONTHS = [
  { months: 12, label: '1 an' },
  { months: 60, label: '5 ans' },
  { months: 120, label: '10 ans' },
  { months: 1200, label: 'Depuis 1960' },
];

export const PS_DEFAULT_KEY = 'crude_oil_brent';

export const PS_CAVEATS = [
  'Moyennes mensuelles établies par la Banque mondiale : une série distincte des cotations à terme affichées au-dessus, les deux ne se raccordent pas.',
  'Une série longue peut changer de produit ou de définition en cours de route : les notes de la source le disent.',
  'Noms et unités repris de la source, en anglais.',
];

export const PS_NOT_USD = 'Cette série n’est pas un prix en dollars : lisez son unité.';

export const PS_NOTES_NOT_JOINED =
  'La source ne relie pas ses notes aux séries : cherchez le nom du produit. Une étoile marque les notes que la source signale.';

export const PS_UNKNOWN_KEY = 'La source ne connaît pas cette série.';

const REASONS = {
  client_missing: 'La lecture du classeur de la Banque mondiale n’est pas active sur le serveur.',
  url_not_discovered: 'Le classeur de la Banque mondiale n’a pas été trouvé sur son site.',
  network_error: 'La Banque mondiale n’a pas répondu.',
  empty_body: 'La Banque mondiale a répondu avec un fichier vide.',
  workbook_unreadable: 'Le classeur de la Banque mondiale est illisible.',
  workbook_unexpected_shape: 'Le classeur de la Banque mondiale a changé de forme.',
};

export function psReason(code) {
  if (!code) return null;
  const http = /^http_(\d+)$/.exec(code);
  if (http) return `La Banque mondiale a répondu par une erreur ${http[1]}.`;
  return REASONS[code] ?? null;
}

export const FORBIDDEN_PS_WORDS = [
  'cher', 'bon marché', 'élevé', 'faible', 'haussier', 'baissier', 'surchauffe', 'bulle',
  'opportunité', 'acheter', 'vendre', 'favorable', 'défavorable', 'signal', 'tendance',
];
