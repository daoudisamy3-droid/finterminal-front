import { AlertCircle } from 'lucide-react';

export default function DataUnavailable({ reason }) {
  return (
    <div className="border border-dashed border-border rounded-card p-6 flex flex-col items-center justify-center text-center gap-2">
      <AlertCircle size={24} className="text-text-tertiary" />
      <p className="text-sm text-text-secondary">Données indisponibles</p>
      {reason && <p className="text-xs text-text-tertiary">{reason}</p>}
    </div>
  );
}
