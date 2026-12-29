import { Component } from 'react';
import { isModuleLoadFailure } from '../../utils/moduleLoadFailure';

// Un écran chargé à la demande peut ne pas arriver : après un déploiement, un
// onglet resté ouvert réclame un fichier dont le nom a changé. Sans cette garde,
// l'exception démonte tout et laisse un écran blanc. Seul ce cas parle d'une
// nouvelle version : une erreur de rendu ordinaire n'a pas cette cause, et la
// lui imputer enverrait chercher la panne au mauvais endroit (F174).
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { echec: false, erreur: null };
  }

  static getDerivedStateFromError(erreur) {
    return { echec: true, erreur };
  }

  render() {
    if (!this.state.echec) return this.props.children;
    const chargement = isModuleLoadFailure(this.state.erreur);
    return (
      <div role="alert" className="min-h-screen bg-bg text-text-primary flex flex-col items-center justify-center gap-3 p-8">
        <p className="text-sm">
          {chargement ? "Cette page n'a pas pu être chargée." : "Cette page n'a pas pu être affichée."}
        </p>
        <p className="text-xs text-text-secondary">
          {chargement
            ? "Une nouvelle version de FinTerminal est peut-être sortie depuis l'ouverture de cet onglet."
            : "Une erreur s'est produite pendant l'affichage de cette page."}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="text-xs border border-border rounded px-3 py-1 hover:bg-bg-hover"
        >
          Recharger la page
        </button>
      </div>
    );
  }
}
