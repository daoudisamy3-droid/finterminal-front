export default function LoadingSkeleton({ className = '', variant = 'box' }) {
  const variantClass =
    variant === 'circle'
      ? 'rounded-full'
      : variant === 'text'
      ? 'rounded h-3'
      : 'rounded';

  return (
    <div
      className={`animate-pulse bg-bg-hover ${variantClass} ${className}`}
      aria-hidden="true"
    />
  );
}
