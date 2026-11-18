import { ff48OptionLabel, ff48SourceView } from '../../utils/famaFrench';
import {
  FF48_ALL_OPTION,
  FF48_COUNT_NOTE,
  FF48_HINT,
  FF48_NOT_SERVED,
  FF48_READ_ON_PREFIX,
  FF48_SOURCE_PREFIX,
  FF48_TITLE,
} from './famaFrenchLabels';

const SELECT_CLASS =
  'w-full bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'text-text-primary hover:border-border-hover focus:outline-none ' +
  'focus:border-semantic-info transition-colors';

/**
 * Le filtre « Industrie Fama-French (48) » (R62-2, back `#387`).
 *
 * Le menu n'énumère que les industries SERVIES par `/options` — celles que la
 * base peuple, dans l'ordre de la source, fourre-tout « Other » exclu par le
 * back — et la valeur envoyée est le code court de la source. La citation
 * (nom, lien, copyright, date de lecture) est celle que le serveur sert, et
 * rien n'est écrit à sa place quand elle manque.
 */
export default function FamaFrenchFilter({ served, industries = [], source, value, onChange }) {
  const citation = ff48SourceView(source);

  return (
    <div>
      <div className="text-xxs uppercase tracking-wider text-text-secondary font-semibold mb-2">
        {FF48_TITLE}
      </div>
      <p className="text-xxs text-text-tertiary leading-relaxed mb-2">{FF48_HINT}</p>
      {!served ? (
        <p className="text-xxs text-text-tertiary">{FF48_NOT_SERVED}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 min-w-0 col-span-2">
              <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
                Industrie
              </span>
              <select
                className={SELECT_CLASS}
                value={value ?? ''}
                onChange={(event) => onChange('ff48', event.target.value)}
              >
                <option value="">{FF48_ALL_OPTION}</option>
                {industries.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {ff48OptionLabel(entry)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xxs text-text-disabled leading-relaxed mt-2">{FF48_COUNT_NOTE}</p>
          {citation && (
            <p className="text-xxs text-text-disabled leading-relaxed mt-1">
              {FF48_SOURCE_PREFIX}{' '}
              {citation.url ? (
                <a
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-semantic-info hover:underline"
                >
                  {citation.name}
                </a>
              ) : (
                citation.name
              )}
              {citation.copyright && <> · {citation.copyright}</>}
              {citation.readOn && (
                <>
                  {' '}
                  · {FF48_READ_ON_PREFIX} {citation.readOn}
                </>
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}
