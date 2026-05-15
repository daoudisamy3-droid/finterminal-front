import { formatCurrency } from '../../utils/format';

const SIZE_MAP = {
  xs: 'text-[12px]',
  sm: 'text-[14px]',
  md: 'text-[20px]',
  lg: 'text-[28px]',
  xl: 'text-[38px]',
};

export default function PriceDisplay({ price, currency = 'USD', size = 'md' }) {
  const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;
  return (
    <span className={`font-mono font-semibold text-text-primary font-tabular ${sizeClass}`}>
      {formatCurrency(price, currency)}
    </span>
  );
}
