import { useState } from 'react';
import { useParams } from 'react-router-dom';
import NewsFeed from '../../components/news/NewsFeed';
import SecFilingsPane from '../../components/filings/SecFilingsPane';

// Deux vues sous un même onglet, basculées par un état local — pas deux routes.
//
// La raison est le VOLUME : l'index des dépôts SEC pèse jusqu'à 4,6 Mo (JPM,
// mesuré le 2026-09-16). Le monter à côté du fil d'actualités ferait payer ce
// téléchargement à chaque lecture des news. Ici il ne part qu'au clic sur
// « Dépôts SEC », et reste ensuite en cache 24 h.
const VIEWS = [
  { id: 'news', label: 'Actualités' },
  { id: 'filings', label: 'Dépôts SEC' },
];

export default function NewsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const [view, setView] = useState('news');

  return (
    <div className="p-6 space-y-4">
      <div
        className="inline-flex items-center rounded-btn border border-border p-0.5"
        role="tablist"
        aria-label="Actualités ou dépôts"
      >
        {VIEWS.map(({ id, label }) => {
          const active = id === view;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(id)}
              className={`h-7 px-3 rounded-btn text-xs transition-colors ${
                active
                  ? 'bg-bg-hover text-text-primary'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {view === 'news' ? (
        <NewsFeed symbol={upperSymbol} />
      ) : (
        <SecFilingsPane symbol={upperSymbol} />
      )}
    </div>
  );
}
