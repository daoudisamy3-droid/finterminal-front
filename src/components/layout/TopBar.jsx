import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search } from 'lucide-react';

export default function TopBar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  function handleKeyDown(event) {
    if (event.key === 'Enter' && query.trim() !== '') {
      navigate(`/ticker/${query.trim().toUpperCase()}`);
      setQuery('');
    }
  }

  return (
    <header className="h-12 bg-bg border-b border-border flex items-center px-4 gap-6 shrink-0">
      <Link
        to="/"
        className="font-mono text-base font-semibold text-text-primary hover:text-sunset-orange transition-colors"
        title="Retour à l'accueil"
      >
        FT
      </Link>

      <div className="flex-1 flex justify-center">
        <div className="relative w-full max-w-md">
          <Search
            size={14}
            strokeWidth={1.5}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
            onKeyDown={handleKeyDown}
            placeholder="Rechercher un ticker (ex: AAPL, AIXA.DE)..."
            className="w-full h-8 bg-bg-card border border-border rounded-btn pl-9 pr-3 text-sm font-mono text-text-primary placeholder:text-text-tertiary placeholder:font-sans placeholder:normal-case focus:outline-none focus:border-border-hover transition-colors"
          />
        </div>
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
