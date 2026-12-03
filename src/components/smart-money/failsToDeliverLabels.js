// Libellés de « Défauts de livraison » (R40-2). Un solde publié par la SEC,
// montré tel quel : aucun mot de jugement (`check:fails-to-deliver` les cherche).
export const TITLE = 'Défauts de livraison (SEC)';
export const INTRO =
  'Nombre d’actions vendues et pas encore remises à l’acheteur à chaque date de règlement, tel que la SEC le publie. Ce n’est ni une position à découvert, ni un volume du jour : le solde mêle des défauts neufs et anciens, et leur âge ne se lit pas.';
export const NOTES_HEADER = 'Les deux avertissements de la SEC, dans sa langue :';
export const SOURCE_LINK = 'Page source de la SEC';

export const DATE_HEADER = 'Date de règlement';
export const QUANTITY_HEADER = 'Actions non livrées';
export const PRICE_HEADER = 'Clôture de la veille';
export const NO_LINE = 'aucune ligne publiée';
export const NO_PRICE = 'non publiée';
export const TWO_CUSIPS = 'deux codes ce jour-là, jamais additionnés';
export const NOT_SERVED = 'non servi';
export const CUSIP = (code) => `CUSIP ${code}`;
export const ZERO_NOTE =
  '« Aucune ligne publiée » : la date est couverte par un fichier lu pour ce titre. La SEC n’écrit une ligne que quand le solde n’est pas nul.';

export const LATEST = (date, quantity) => `Dernière date couverte, le ${date} : ${quantity}.`;
export const SHARES = (n) => (n === '1' ? '1 action non livrée' : `${n} actions non livrées`);
export const COVERAGE = (withLines, count, from, to) =>
  `${withLines} dates avec une ligne sur ${count} dates couvertes, du ${from} au ${to}.`;
export const NONE = (count, from, to) =>
  `Aucune ligne publiée sur les ${count} dates couvertes, du ${from} au ${to}.`;
export const SHOWN_RECENT = 'Les dix dernières dates avec une ligne, de la plus ancienne à la plus récente.';
export const SEE_LINES = (n) => `Voir les ${n} dates avec une ligne`;
export const SEE_ALL = (n) => `Voir les ${n} dates couvertes`;
export const SEE_RECENT = 'Revenir aux dix dernières';

export const CUSIPS_HEADER = 'Ce symbole a porté plusieurs codes de titre (CUSIP) sur la période :';
export const CUSIP_LINE = (code, name, from, to) => `${code} — ${name}, du ${from} au ${to}`;

export const CHECKED = (date) => `Fichiers de la SEC vérifiés le ${date}`;
export const STALE_NOTE = (days) => `jeu ancien : ${days} jours sans vérification`;
export const DELAY = 'La SEC publie ces fichiers deux fois par mois, avec plusieurs semaines de retard.';

export const FAILED_REASON = 'Les défauts de livraison n’ont pas pu être chargés.';
export const MALFORMED_REASON = 'Réponse du serveur illisible.';
export const ABSENT_REASONS = {
  not_in_dataset: 'Ce titre n’est pas dans le jeu lu (watchlist et positions ouvertes).',
  store_unreachable: 'La base du jeu est injoignable pour le moment.',
};
export const UNKNOWN_CODE = (code) => `Raison non traduite : ${code ?? '—'}`;
