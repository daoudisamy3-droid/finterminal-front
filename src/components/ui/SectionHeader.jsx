export default function SectionHeader({ title, action }) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
      <h3 className="uppercase text-xs tracking-wider text-text-secondary font-medium">
        {title}
      </h3>
      {action && <div>{action}</div>}
    </div>
  );
}
