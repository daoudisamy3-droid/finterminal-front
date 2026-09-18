import { Link } from 'react-router-dom';
import SymbolSearchBox from '../search/SymbolSearchBox';

export default function TopBar() {
  return (
    <header className="h-12 bg-bg border-b border-border flex items-center px-4 gap-6 shrink-0">
      <Link
        to="/"
        className="font-mono text-base font-semibold text-text-primary hover:text-sunset-orange transition-colors"
        title="Retour à l'accueil"
      >
        FT
      </Link>

      {/* La barre passait par la table d'univers, où AIXTRON n'existe pas :
          taper « AIXA » rendait zéro résultat sur un titre qui cote bel et
          bien. Elle interroge désormais `/search`, et elle rend le choix de la
          place de cotation explicite — cf. `search/SymbolSearchBox.jsx`.
          Aucune requête ne part avant la première frappe : la liste s'ouvre au
          focus, mais le hook n'est activé qu'à partir de deux caractères. */}
      <div className="flex-1 flex justify-center">
        <SymbolSearchBox />
      </div>

      <div className="flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-full bg-bg-card border border-border"
          title="Avatar (à venir)"
        />
      </div>
    </header>
  );
}
