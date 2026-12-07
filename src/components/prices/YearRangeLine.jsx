import { yearRangeLine } from '../../utils/yearRange';

/** Clôtures ou séance : la base SERVIE du plus haut et du plus bas sur un an (F100). */
export default function YearRangeLine({ basis, reason, className = '' }) {
  const text = yearRangeLine(basis, reason);
  if (!text) return null;
  return (
    <p data-testid="year-range-basis" className={`text-xxs text-text-tertiary leading-relaxed ${className}`}>
      {text}
    </p>
  );
}
