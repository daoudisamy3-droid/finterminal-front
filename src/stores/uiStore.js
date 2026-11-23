import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { normalizeRecents, pushRecent } from '../utils/recents';

// État d'interface (lot 3 du labo) : les données restent dans TanStack Query.
// F3-a y a mis le thème, F3-d la bascule « Tout / un seul » (`solo`, non
// persisté), F3-f les titres récents. La largeur du rail garde sa clé
// `ft.rail` (F1-d2).

// Le thème vit sur <html data-theme> : les jetons de tokens.css s'y branchent.
function applyTheme(theme) {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme;
}

const asTheme = (t) => (t === 'light' ? 'light' : 'dark');

// Un JSON illisible ou un stockage interdit ne doit jamais empêcher le
// démarrage : on lit nous-mêmes, et on retombe sur les valeurs par défaut.
const safeStorage = {
  getItem: (name) => {
    try {
      const raw = localStorage.getItem(name);
      if (raw === null) return null;
      JSON.parse(raw);
      return raw;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch {
      /* stockage plein ou interdit : l'état reste en mémoire */
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name);
    } catch {
      /* idem */
    }
  },
};

export const useUiStore = create(
  persist(
    (set) => ({
      theme: 'dark',
      setTheme: (theme) => {
        const next = asTheme(theme);
        applyTheme(next);
        set({ theme: next });
      },
      // Bascule « Tout / un seul » (F3-d) : groupe -> bloc isolé. HORS de
      // `partialize` : un rechargement rend toujours « Tout ». `null` = Tout.
      solo: {},
      setSolo: (group, block) =>
        set((s) => ({ solo: { ...s.solo, [group]: block ?? null } })),
      // Titres récents du rail (F3-f), persistés sous `ft-ui` (version inchangée :
      // une clé de plus, index.html ne lit que `theme`).
      recents: [],
      pushRecent: (symbol) => set((s) => ({ recents: pushRecent(s.recents, symbol) })),
      clearRecents: () => set({ recents: [] }),
      toggleTheme: () =>
        set((s) => {
          const next = s.theme === 'light' ? 'dark' : 'light';
          applyTheme(next);
          return { theme: next };
        }),
    }),
    {
      name: 'ft-ui',
      // index.html ne relit que la version 1 : la changer exige de l'y suivre.
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ theme: s.theme, recents: s.recents }),
      // Une valeur stockée hors des deux thèmes retombe sur le sombre ; une liste
      // de récents illisible, sur une liste vide.
      merge: (persisted, current) => ({
        ...current,
        theme: asTheme(persisted?.theme),
        recents: normalizeRecents(persisted?.recents),
      }),
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme);
      },
    }
  )
);
