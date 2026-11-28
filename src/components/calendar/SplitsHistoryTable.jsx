import { useTickerSplitsList } from '../../hooks/useTickerSplitsList';
import { LoadingSkeleton } from '../ui';
import { formatDateShort } from '../../utils/date';

export default function SplitsHistoryTable({ symbol }) {
  const { data: splits, isLoading } = useTickerSplitsList(symbol);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <LoadingSkeleton className="h-32" />
      </div>
    );
  }

  if (!splits || splits.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
          Splits historiques
        </div>
        <div className="text-text-tertiary text-sm py-6 text-center">
          {splits ? 'Aucun split historique' : 'Splits non lus'}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">
          Splits historiques ({splits.length})
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Date
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Ratio
              </th>
            </tr>
          </thead>
          <tbody>
            {splits.map((split, idx) => (
              <tr
                key={`${split.date}-${idx}`}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
              >
                <td className="py-2 px-3 text-sm text-text-primary font-mono whitespace-nowrap">
                  {formatDateShort(split.date)}
                </td>
                <td className="py-2 px-3 text-right text-sm text-semantic-warning font-mono font-tabular font-semibold">
                  {split.ratio}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
