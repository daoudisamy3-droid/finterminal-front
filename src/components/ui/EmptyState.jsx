export default function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8 gap-2">
      {Icon && <Icon size={32} className="text-text-tertiary" />}
      {title && <p className="text-sm text-text-secondary">{title}</p>}
      {description && (
        <p className="text-xs text-text-tertiary">{description}</p>
      )}
    </div>
  );
}
