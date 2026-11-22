import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';

/** Bascule clair / sombre. Le soleil s'affiche en sombre, la lune en clair. */
export default function ThemeToggle() {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const light = theme === 'light';
  const label = light ? 'Passer au thème sombre' : 'Passer au thème clair';
  const Icon = light ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="inline-flex h-6 w-6 items-center justify-center text-text-secondary transition-colors hover:text-text-primary focus-visible:outline focus-visible:outline-1 focus-visible:outline-select"
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
    </button>
  );
}
