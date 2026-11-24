import { Component } from 'react';

/**
 * Contient une erreur levée au rendu d'un graphique (typiquement l'échec d'un
 * import dynamique, `React.lazy`, ou une option refusée par le moteur) : sans
 * elle, l'erreur remonte jusqu'au `RouteErrorBoundary` et toute la page tombe.
 * `fallback` remplace les enfants : un nœud, ou une fonction `(error) => node`
 * quand le message dépend de la cause.
 *
 * Porté du labo (`ErrorBoundary`), hors de `src/components/ui/`.
 */
export default class ChartErrorBoundary extends Component {
  state = { failed: false, error: null };

  static getDerivedStateFromError(error) {
    return { failed: true, error };
  }

  componentDidCatch(error) {
    console.error('ChartErrorBoundary', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { fallback } = this.props;
    return typeof fallback === 'function' ? fallback(this.state.error) : (fallback ?? null);
  }
}
