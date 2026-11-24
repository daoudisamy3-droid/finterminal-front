import BlockGroup from './BlockGroup';
import Panel from './Panel';

// Données de démonstration, intitulées « exemple » : aucun chiffre ci-dessous
// n'est une mesure.

export default { title: 'Cadres / BlockGroup' };

const bloc = (id, label) => ({
  id,
  label,
  render: () => (
    <Panel title={`${label} (exemple)`} expandable={false}>
      <p className="text-xs text-text-secondary">Bloc d'exemple « {label} ».</p>
    </Panel>
  ),
});

const BLOCS = [bloc('un', 'Premier bloc'), bloc('deux', 'Deuxième bloc'), bloc('trois', 'Troisième bloc')];

export const EnGrille = () => <BlockGroup id="histoire-grille" label="Blocs d'exemple" blocks={BLOCS} />;

export const EnPile = () => (
  <BlockGroup id="histoire-pile" label="Blocs d'exemple en pile" layout="stack" blocks={BLOCS} />
);

// Un seul bloc : la bascule reste, « Tout » équivaut à ce bloc.
export const UnSeulBloc = () => (
  <BlockGroup id="histoire-seul" label="Un bloc d'exemple" blocks={BLOCS.slice(0, 1)} />
);
