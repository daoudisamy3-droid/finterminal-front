import { useState } from 'react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import { WM_VIEWS, wmUrl } from '../config/worldMonitor';

export default function Monde() {
  const [view, setView] = useState('carte');

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <div className="flex items-center gap-1 px-4 py-2 border-b border-border shrink-0">
          {Object.entries(WM_VIEWS).map(([key, v]) => {
            const isActive = view === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`px-3 py-1.5 text-sm rounded-btn transition-colors ${
                  isActive
                    ? 'bg-bg-hover text-text-primary'
                    : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>

        <iframe
          key={view}
          src={wmUrl(view)}
          title="Monde — WorldMonitor"
          className="flex-1 w-full border-0 min-h-0"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="fullscreen"
        />
      </div>
    </div>
  );
}
