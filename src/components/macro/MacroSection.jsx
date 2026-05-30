import { SectionHeader, LoadingSkeleton, DataUnavailable } from '../ui';
import MacroIndicator from './MacroIndicator';

export default function MacroSection({
  title,
  action,
  indicators,
  data,
  isLoading,
  isError,
  footnote,
}) {
  return (
    <section>
      <SectionHeader title={title} action={action} />

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {indicators.map((ind) => (
            <LoadingSkeleton key={ind.key} className="h-[110px]" />
          ))}
        </div>
      ) : isError || !data ? (
        <DataUnavailable reason={`Impossible de charger les données ${title.toLowerCase()}`} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {indicators.map((ind) => {
              const entry = data[ind.key];
              return (
                <MacroIndicator
                  key={ind.key}
                  label={ind.label}
                  value={entry?.value ?? null}
                  date={entry?.date ?? null}
                  format={ind.format || 'percent'}
                />
              );
            })}
          </div>
          {footnote && (
            <p className="mt-3 text-xxs text-text-tertiary">{footnote}</p>
          )}
        </>
      )}
    </section>
  );
}
