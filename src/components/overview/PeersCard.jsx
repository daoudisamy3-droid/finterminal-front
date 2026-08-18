import { useNavigate } from 'react-router-dom';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerPeers } from '../../hooks/useTickerPeers';

export default function PeersCard({ symbol }) {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useTickerPeers(symbol);

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">Pairs</h3>
      </div>

      <PeersBody data={data} isLoading={isLoading} isError={isError} navigate={navigate} />
    </div>
  );
}

function PeersBody({ data, isLoading, isError, navigate }) {
  if (isLoading) {
    return (
      <div className="p-4">
        <LoadingSkeleton className="h-48" />
      </div>
    );
  }

  // Une vraie panne réseau : c'est le seul cas qui mérite un état d'erreur.
  if (isError || !data) {
    return (
      <div className="p-4">
        <DataUnavailable reason="Les pairs n’ont pas pu être chargés" />
      </div>
    );
  }

  // Ticker hors de l'univers, ou univers sans industrie pour ce ticker :
  // donnée absente, pas une panne.
  if (data.unavailable || data.peers.length === 0) {
    return (
      <div className="p-4 flex flex-col items-center justify-center text-center gap-1 py-8">
        <p className="text-2xl text-text-tertiary leading-none">—</p>
        <p className="text-xs text-text-tertiary max-w-[280px]">
          {data.unavailable
            ? 'Ce symbole ne figure pas dans l’univers FinanceDatabase.'
            : data.reason ??
              'Aucun pair comparable dans l’univers pour ce symbole.'}
        </p>
      </div>
    );
  }

  return (
    <>
      <table className="w-full border-collapse">
        <tbody>
          {data.peers.map((peer) => (
            <tr
              key={peer.symbol}
              onClick={() => navigate(`/ticker/${peer.symbol}`)}
              className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
            >
              <td className="py-2 px-4 font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap w-[1%]">
                {peer.symbol}
              </td>
              <td
                className="py-2 px-2 text-sm text-text-secondary max-w-[220px] truncate"
                title={peer.name ?? undefined}
              >
                {peer.name ?? '—'}
              </td>
              <td className="py-2 px-4 text-right text-xs text-text-tertiary whitespace-nowrap">
                {peer.marketCap ?? '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="px-4 py-2 text-xxs text-text-tertiary border-t border-border">
        Même industrie et même pays, une ligne par société. Classification
        sectorielle approximative, fournie à titre de découverte.
      </p>
    </>
  );
}
