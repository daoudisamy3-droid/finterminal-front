import { useEffect, useState } from 'react';
import { healthLight, useHealth } from '../../hooks/useHealth';

// Heure de Paris, posée explicitement : l'heure locale du lecteur ne dirait
// rien d'une place européenne s'il lit ailleurs.
const PARIS_CLOCK = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const PARIS_DAY = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
});

function ParisClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="tabular-nums" title="Heure de Paris">
      <span className="text-text-secondary">PARIS</span>{' '}
      <span className="text-text-secondary">{PARIS_DAY.format(now).toUpperCase()}</span>{' '}
      {PARIS_CLOCK.format(now)}
    </span>
  );
}

/** Voyant du service : `SVC …`, `SVC OK` ou `SVC —`, la raison en infobulle. */
function ServiceLight() {
  const { text, ok, title } = healthLight(useHealth());
  const dot = ok === true ? 'bg-semantic-positive' : 'bg-text-disabled';
  return (
    <span className="inline-flex items-center gap-1.5" title={title} data-testid="svc-light">
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span>{text}</span>
    </span>
  );
}

/** Barre d'état : la marque, le voyant du back, l'heure de Paris. */
export default function StatusBar() {
  return (
    <div className="flex h-6 items-center gap-4 border-b border-border px-3 font-mono text-xxs font-medium uppercase tracking-[0.08em] text-text-secondary">
      <span className="font-semibold tracking-[0.28em] text-text-primary">FINTERMINAL</span>
      <span className="flex-1" />
      <ServiceLight />
      <ParisClock />
    </div>
  );
}
