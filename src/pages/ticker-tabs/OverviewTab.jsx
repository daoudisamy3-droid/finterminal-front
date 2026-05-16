import { useParams } from 'react-router-dom';

export default function OverviewTab() {
  const { symbol } = useParams();
  return (
    <div className="p-6">
      <div className="border border-border rounded-card bg-bg-card p-8 text-center">
        <h2 className="text-lg font-semibold mb-2">
          Vue d'ensemble — <span className="font-mono">{symbol}</span>
        </h2>
        <p className="text-text-secondary text-sm">Contenu à venir (P4)</p>
      </div>
    </div>
  );
}
