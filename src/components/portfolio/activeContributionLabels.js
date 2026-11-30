// Libellés de la contribution à l'écart avec l'indice (F46). Une raison inconnue
// n'a pas de libellé inventé : son code reste affiché.

const NOT_EXPLAINED = 'le détail n’est pas servi plutôt que d’expliquer un autre chiffre.';

export const CONTRIBUTION_REASONS = {
  contribution_inputs_unavailable:
    'Un cours ou un taux de change manque pour une ligne détenue : aucune valeur n’est inventée.',
  flows_not_convertible:
    'Un achat, une vente ou un dividende n’a pas de montant convertible en euros.',
  benchmark_unavailable: 'L’indice n’a pas pu être lu sur toute la période.',
  chain_skips_sessions:
    'Des séances sans argent investi : l’écart de ces jours ne revient à aucune ligne.',
  undefined_return: 'Le rendement d’au moins une séance ne se calcule pas.',
  portfolio_twr_mismatch: `Le calcul ne redonne pas le TWR du portefeuille : ${NOT_EXPLAINED}`,
  benchmark_twr_mismatch: `Le calcul ne redonne pas la performance de l’indice : ${NOT_EXPLAINED}`,
  lines_do_not_sum: `Les lignes ne redonnent pas le rendement du jour : ${NOT_EXPLAINED}`,
  contribution_does_not_close: `La somme des lignes ne redonne pas l’écart avec l’indice : ${NOT_EXPLAINED}`,
};

// Ce que seule la note du back disait, en français et sans nom de champ.
export const CONTRIBUTION_METHOD =
  'Chaque ligne contribue pour son rendement du jour moins celui de l’indice, sur l’argent qu’elle immobilisait. Les jours sont liés par la méthode de Carino : la somme des lignes redonne l’écart. La méthode de Menchero répartit autrement le même écart ; la différence entre les deux est donnée ligne par ligne.';

export const CONTRIBUTION_ABSOLUTE =
  '« Apporté au TWR » est une autre grandeur : ce que la ligne a rapporté au portefeuille, indice mis à part. Elle ne s’ajoute pas à l’écart.';
