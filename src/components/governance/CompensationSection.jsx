import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import CompensationTable from './CompensationTable';
import {
  COMPENSATION_COLUMNS,
  DIRECTOR_COLUMNS,
  EQUITY_AWARDS_NOTE,
  PAY_ROWS_NOT_READ,
  PAY_ROWS_OFF_TOTAL,
  UNCLASSIFIED_NOTE,
  withEquityAwards,
} from './labels';

function Card({ title, count, children, note }) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        {count > 0 && (
          <span className="text-xxs text-text-tertiary">
            {count} ligne{count > 1 ? 's' : ''}
          </span>
        )}
      </div>
      {note && (
        <p className="px-4 py-2 text-xxs text-text-tertiary border-b border-border leading-relaxed">
          {note}
        </p>
      )}
      {children}
    </div>
  );
}

// Rien à 0, ni quand le back ne compte pas.
function OffTotalNote({ rows }) {
  if (!(rows > 0)) return null;
  return (
    <p className="px-4 py-2 text-xxs text-text-tertiary border-t border-border leading-relaxed">
      {PAY_ROWS_OFF_TOTAL(rows)}
    </p>
  );
}

export default function CompensationSection({
  executiveCompensation,
  directorCompensation,
}) {
  // Section secondaire, fermée par défaut : jusqu'à 12 administrateurs chez
  // NVIDIA, et ce n'est pas la donnée qu'on vient chercher en premier.
  const [directorsOpen, setDirectorsOpen] = useState(false);

  const execRows = executiveCompensation?.rows ?? [];
  const directorRows = directorCompensation?.rows ?? [];

  const execColumns = withEquityAwards(
    COMPENSATION_COLUMNS, execRows, executiveCompensation?.equityAwardsTitles
  );
  const directorColumns = withEquityAwards(
    DIRECTOR_COLUMNS, directorRows, directorCompensation?.equityAwardsTitles
  );

  const emptyExecRows = execRows.filter((row) =>
    execColumns.every(
      ({ key }) => row[key] === null || row[key] === undefined
    )
  ).length;

  // Le back ne sert ces montants que sur une ligne hors total qu'ils complètent :
  // chacune est donc dans `rowsOffTotal`, et l'écran vient de l'expliquer.
  const explained = execRows.filter((row) => row.unclassified).length;
  const explainedDirectors = directorRows.filter((row) => row.unclassified).length;

  // Un tableau refusé en entier garde sa carte : sans elle, rien ne le dirait.
  const notRead = executiveCompensation?.rowsNotRead ?? 0;
  const hasExecCard = execRows.length > 0 || notRead > 0;

  if (!hasExecCard && directorRows.length === 0) return null;

  return (
    <div className="space-y-4">
      {hasExecCard && (
        <Card
          title="Rémunération des dirigeants nommés"
          count={execRows.length}
          note={
            // Le cas JPM : des noms sans aucun montant. Le dire vaut mieux que
            // laisser le lecteur conclure à un bug d'affichage.
            emptyExecRows > 0
              ? `${emptyExecRows} ligne${emptyExecRows > 1 ? 's' : ''} sans montant : ` +
                'le dépôt nomme le dirigeant sans que les colonnes chiffrées aient pu être lues.'
              : null
          }
        >
          {execColumns !== COMPENSATION_COLUMNS && (
            <p className="px-4 py-2 text-xxs text-text-tertiary border-b border-border leading-relaxed">
              {EQUITY_AWARDS_NOTE}
            </p>
          )}
          {explained > 0 && (
            <p className="px-4 py-2 text-xxs text-text-tertiary border-b border-border leading-relaxed">
              {UNCLASSIFIED_NOTE}
            </p>
          )}
          {execRows.length > 0 && (
            <CompensationTable
              rows={execRows}
              columns={execColumns}
              withIdentity
            />
          )}
          {notRead > 0 && (
            <p className="px-4 py-2 text-xxs text-text-tertiary border-t border-border leading-relaxed">
              {PAY_ROWS_NOT_READ(notRead, execRows.length)}
            </p>
          )}
          <OffTotalNote rows={executiveCompensation?.rowsOffTotal - explained} />
        </Card>
      )}

      {directorRows.length > 0 && (
        <div className="bg-bg-card border border-border rounded-card overflow-hidden">
          <button
            type="button"
            onClick={() => setDirectorsOpen((open) => !open)}
            aria-expanded={directorsOpen}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-bg-hover transition-colors"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              {directorsOpen ? (
                <ChevronDown size={14} className="text-text-tertiary" />
              ) : (
                <ChevronRight size={14} className="text-text-tertiary" />
              )}
              Rémunération des administrateurs
            </span>
            <span className="text-xxs text-text-tertiary">
              {directorRows.length} administrateur
              {directorRows.length > 1 ? 's' : ''}
            </span>
          </button>
          {directorsOpen && (
            <div className="border-t border-border">
              {directorColumns !== DIRECTOR_COLUMNS && (
                <p className="px-4 py-2 text-xxs text-text-tertiary border-b border-border leading-relaxed">
                  {EQUITY_AWARDS_NOTE}
                </p>
              )}
              {explainedDirectors > 0 && (
                <p className="px-4 py-2 text-xxs text-text-tertiary border-b border-border leading-relaxed">
                  {UNCLASSIFIED_NOTE}
                </p>
              )}
              <CompensationTable
                rows={directorRows}
                columns={directorColumns}
                withIdentity={false}
              />
              <OffTotalNote rows={directorCompensation.rowsOffTotal - explainedDirectors} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
