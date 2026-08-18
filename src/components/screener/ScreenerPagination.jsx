import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '../../utils/format';

const BUTTON_CLASS =
  'flex items-center gap-1 px-2.5 py-1.5 rounded-btn text-xs transition-colors ' +
  'border border-border text-text-secondary hover:text-text-primary ' +
  'hover:bg-bg-hover disabled:text-text-disabled disabled:hover:bg-transparent ' +
  'disabled:cursor-not-allowed';

export default function ScreenerPagination({ total, limit, offset, onOffsetChange }) {
  const page = Math.floor(offset / limit) + 1;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const firstRow = total === 0 ? 0 : offset + 1;
  const lastRow = Math.min(offset + limit, total);

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-text-tertiary">
        {total === 0
          ? 'Aucun résultat'
          : `${formatNumber(firstRow, 0)} – ${formatNumber(lastRow, 0)} sur ${formatNumber(total, 0)}`}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          className={BUTTON_CLASS}
          disabled={offset === 0}
          onClick={() => onOffsetChange(Math.max(0, offset - limit))}
        >
          <ChevronLeft size={14} strokeWidth={1.5} />
          Précédent
        </button>
        <span className="text-xs text-text-secondary font-mono font-tabular">
          {formatNumber(page, 0)} / {formatNumber(pageCount, 0)}
        </span>
        <button
          type="button"
          className={BUTTON_CLASS}
          disabled={offset + limit >= total}
          onClick={() => onOffsetChange(offset + limit)}
        >
          Suivant
          <ChevronRight size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
