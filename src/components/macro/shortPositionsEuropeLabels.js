/**
 * Libellés des positions vendeuses déclarées au Royaume-Uni et au Danemark
 * (`/short-positions/aggregated`, back `#1010`).
 *
 * UN VOCABULAIRE DE PLUS, SANS VERDICT : une position nette DÉCLARÉE à une
 * autorité, en % du capital. Ce n'est ni le volume vendu à découvert d'une
 * séance (FINRA), ni le relevé bimensuel américain.
 */

export const SP_COUNTRY = { uk: 'Royaume-Uni', dk: 'Danemark' };

export const SP_UNAVAILABLE = {
  registers_unreachable: 'Les deux registres n’ont pas répondu. Aucune position n’est affichée.',
};

export const SP_REGISTER_REASON = {
  register_unreachable: 'registre injoignable',
  register_unparsable: 'fichier du registre illisible',
};

export const SP_CAVEATS = [
  'Une position reste affichée tant qu’elle n’a pas changé : lisez la date de chaque ligne, elle peut avoir plusieurs années.',
  'Le total publié par société inclut des positions trop petites pour être nommées une à une (moins de 0,5 % du capital).',
  'Ce n’est pas un volume échangé : ces chiffres ne se comparent pas à ceux de la vente à découvert américaine.',
  'Chaque registre ne couvre que son marché : une société absente n’a pas pour autant une position nulle.',
];

export const SP_SEARCH_HINT =
  'Une action achetée à New York sous forme de certificat porte un autre code ISIN que l’action cotée à Londres ou à Copenhague : cherchez-la par le nom de la société.';

export const SP_EMPTY_SEARCH =
  'Aucune société trouvée dans les registres lus. Ce n’est pas une position nulle : ils ne couvrent que le Royaume-Uni et le Danemark.';

export const FORBIDDEN_SP_WORDS = [
  'haussier',
  'baissier',
  'signal',
  'alerte',
  'danger',
  'acheter',
  'vendre',
  'opportunité',
  'élevé',
  'faible',
];
