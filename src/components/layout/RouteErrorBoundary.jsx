import { Component } from 'react';

// Un écran chargé à la demande peut ne pas arriver : après un déploiement, un
// onglet resté ouvert réclame un fichier dont le nom a changé. Sans cette garde,
// l'exception démonte tout et laisse un écran blanc.
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { echec: false };
  }

  static getDerivedStateFromError() {
    return { echec: true };
  }

  render() {
    if (!this.state.echec) return this.props.children;
    return (
      <div role="alert" className="min-h-screen bg-bg text-text-primary flex flex-col items-center justify-center gap-3 p-8">
        <p className="text-sm">Cette page n'a pas pu être chargée.</p>
        <p className="text-xs text-text-secondary">
          Une nouvelle version de FinTerminal est peut-être sortie depuis l'ouverture de cet onglet.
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
