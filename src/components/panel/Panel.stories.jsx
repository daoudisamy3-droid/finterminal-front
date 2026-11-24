import Panel from './Panel';

// Données de démonstration, intitulées « exemple » : aucun chiffre ci-dessous
// n'est une mesure.

export default { title: 'Cadres / Panel' };

const Corps = () => (
  <p className="text-xs text-text-secondary">Contenu d'exemple : un cadre commun, un titre, une source.</p>
);

export const Contenu = () => (
  <Panel title="Panneau d'exemple" source="source d'exemple">
    <Corps />
  </Panel>
);

export const AvecActions = () => (
  <Panel
    title="Panneau d'exemple avec actions"
    actions={
      <button type="button" className="text-xxs px-2 py-1 border border-border rounded text-text-secondary">
        Action d'exemple
      </button>
    }
  >
    <Corps />
  </Panel>
);

export const SansAgrandir = () => (
  <Panel title="Panneau fixe d'exemple" expandable={false}>
    <Corps />
  </Panel>
);

// Les enfants lisent s'ils sont agrandis : un graphique y prend toute la hauteur.
export const EnfantFonction = () => (
  <Panel title="Panneau à enfant fonction (exemple)">
    {({ expanded }) => (
      <p className="text-xs text-text-secondary">
        {expanded ? 'Affichage agrandi (exemple)' : 'Affichage normal (exemple)'}
      </p>
    )}
  </Panel>
);
