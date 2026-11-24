// Catalogue des composants (F4-f). Sombre par défaut, comme l'application ;
// le clair se choisit dans la barre de Ladle (« Thème »).
export default {
  stories: 'src/**/*.stories.{js,jsx}',
  outDir: 'dist-ladle',
  addons: {
    theme: { enabled: true, defaultState: 'dark' },
  },
};
