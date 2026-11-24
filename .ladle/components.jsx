import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '../src/index.css';
import { useUiStore } from '../src/stores/uiStore';

// Fournisseur du catalogue (F4-f, tâche 7 de la vague 2 du labo). Outil de
// développement : rien d'ici n'entre dans le bundle de l'application.
//
// Un client SANS réseau : `enabled: false` et aucune relance, donc un composant
// qui lirait une requête par mégarde reste en attente au lieu d'appeler le back.
// Les histoires, elles, passent leurs données en props.
//
// Le thème : le sélecteur de Ladle (clair / sombre) est lu ici et transmis au
// magasin de l'application, qui pose `data-theme` sur <html> et recalcule les
// couleurs des graphiques (`useThemeColors`) comme le fait le bouton de la
// barre d'état.
function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { enabled: false, retry: false, staleTime: Infinity } },
  });
}

export const Provider = ({ children, globalState }) => {
  const [client] = useState(makeClient);
  const setTheme = useUiStore((s) => s.setTheme);
  const wanted = globalState.theme === 'light' ? 'light' : 'dark';

  useEffect(() => {
    setTheme(wanted);
  }, [wanted, setTheme]);

  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <div className="bg-bg text-text-primary p-4 min-h-screen">{children}</div>
      </MemoryRouter>
    </QueryClientProvider>
  );
};
