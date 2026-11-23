import { useEffect, useState } from 'react';

// `true` une fois le travail urgent du navigateur fini : les lectures de la
// coquille (bandeau, F3-e) partent après celles de l'écran, jamais avant.
export function useAfterFirstPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setReady(true), 200);
    return () => clearTimeout(id);
  }, []);
  return ready;
}
