import { useState } from 'react';
import { useImportTransactions } from '../../hooks/useTransactions';
import {
  IMPORT_ACCEPT,
  IMPORT_SHEET,
  LINE_NUMBERING_NOTE,
  readImportResult,
  replaceWarning,
  replacedFileName,
} from '../../utils/transactionImport';

const BTN =
  'text-xs px-3 py-1 border border-border rounded-badge text-text-primary hover:bg-bg-hover disabled:opacity-50';

/**
 * Import Excel des transactions (F2-g).
 *
 * Un premier envoi part TOUJOURS sans remplacement. Remplacer n'est proposé
 * qu'après la réponse « déjà présentes » du back, et exige deux gestes dans la
 * page : cocher la case, puis « Confirmer le remplacement » sous le bandeau qui
 * dit combien de lignes partent. Jamais `confirm()` ni `alert()`.
 */
export default function TransactionImport() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [replaceChecked, setReplaceChecked] = useState(false);
  const mutation = useImportTransactions();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={BTN}>
        Importer un fichier Excel
      </button>
    );
  }

  const result = mutation.data ? readImportResult(mutation.data.status, mutation.data.body) : null;
  const pending = mutation.isPending;
  const send = (replace) => mutation.mutate({ file, replace });

  const choose = (e) => {
    setFile(e.target.files?.[0] ?? null);
    setReplaceChecked(false);
    mutation.reset();
  };

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3 max-w-2xl" data-testid="transaction-import">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">Importer un fichier Excel</div>
      <p className="text-xs text-text-secondary">
        Fichier .xlsx ou .xls ; seule la feuille nommée « {IMPORT_SHEET} » est lue. Les positions sont recalculées
        depuis ces lignes.
      </p>

      <label className="flex flex-col gap-1 text-xxs text-text-tertiary">
        Fichier
        <input
          type="file"
          accept={IMPORT_ACCEPT}
          onChange={choose}
          disabled={pending}
          className="text-xs text-text-primary"
          data-testid="import-file"
        />
      </label>

      <div className="flex gap-2">
        <button type="button" onClick={() => send(false)} disabled={!file || pending} className={BTN}>
          Importer
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={pending}
          className="text-xs px-3 py-1 text-text-tertiary hover:text-text-secondary"
        >
          Fermer
        </button>
      </div>

      {pending && (
        <p className="text-xs text-text-secondary" role="status">
          Import en cours…
        </p>
      )}

      {mutation.isError && (
        <p className="text-xs text-text-primary" role="alert">
          Aucune réponse exploitable du serveur : l’import a pu avoir lieu ou non. Vérifier le registre ci-dessous
          avant de relancer.
        </p>
      )}

      {result && (
        <ImportOutcome
          result={result}
          replaceChecked={replaceChecked}
          onReplaceChecked={setReplaceChecked}
          onConfirmReplace={() => send(true)}
          pending={pending}
        />
      )}
    </div>
  );
}

function ErrorList({ errors }) {
  if (!errors || errors.length === 0) return null;
  return (
    <div className="space-y-1">
      <ul className="text-xs text-text-secondary list-disc pl-5" data-testid="import-errors">
        {errors.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
      {errors.some((e) => /^Ligne \d+/.test(e)) && <p className="text-xxs text-text-tertiary">{LINE_NUMBERING_NOTE}</p>}
    </div>
  );
}

function ImportOutcome({ result, replaceChecked, onReplaceChecked, onConfirmReplace, pending }) {
  switch (result.kind) {
    case 'success':
      return (
        <div className="space-y-2" role="status" data-testid="import-success">
          <p className="text-sm text-text-primary">
            {result.imported} transaction{result.imported > 1 ? 's' : ''} importée{result.imported > 1 ? 's' : ''}.
          </p>
          {result.replaced.length > 0 && <ReplacedDownload replaced={result.replaced} count={result.replacedCount} />}
          {result.errors.length > 0 && <p className="text-xs text-text-secondary">Lignes non importées :</p>}
          <ErrorList errors={result.errors} />
        </div>
      );
    case 'already_filled':
      return (
        <div className="space-y-2" data-testid="import-already-filled">
          <p className="text-xs text-text-primary" role="status">
            Rien n’a été importé. {result.warning}
          </p>
          <label className="flex items-center gap-2 text-xs text-text-secondary">
            <input
              type="checkbox"
              checked={replaceChecked}
              onChange={(e) => onReplaceChecked(e.target.checked)}
              disabled={pending}
            />
            Remplacer l’historique existant
          </label>
          {replaceChecked && (
            <div className="border border-border rounded-card p-3 space-y-2" role="alert" data-testid="import-replace-banner">
              <p className="text-xs text-text-primary">{replaceWarning(result.existing)}</p>
              <p className="text-xxs text-text-tertiary">
                Le serveur rend les lignes écrasées dans sa réponse ; elles seront proposées au téléchargement. Si le
                fichier ne donne aucune ligne lisible, le remplacement est annulé et rien ne change.
              </p>
              <button type="button" onClick={onConfirmReplace} disabled={pending} className={BTN}>
                Confirmer le remplacement
              </button>
            </div>
          )}
        </div>
      );
    case 'failed':
      return (
        <div className="space-y-2" role="alert" data-testid="import-failed">
          <p className="text-sm text-text-primary">Aucune transaction importée : le fichier n’a pas pu être lu.</p>
          <ErrorList errors={result.errors} />
        </div>
      );
    case 'empty':
      return (
        <p className="text-sm text-text-primary" role="alert" data-testid="import-empty">
          Aucune ligne dans la feuille « {IMPORT_SHEET} » : rien n’a été importé.
        </p>
      );
    case 'aborted':
      return (
        <div className="space-y-2" role="alert" data-testid="import-aborted">
          <p className="text-sm text-text-primary">
            {result.detail ?? 'Import annulé : la table n’a pas été modifiée.'}
          </p>
          <ErrorList errors={result.errors} />
        </div>
      );
    case 'refused':
      return (
        <div className="space-y-2" role="alert" data-testid="import-refused">
          <p className="text-sm text-text-primary">Envoi refusé par le serveur.</p>
          <ErrorList errors={result.errors} />
        </div>
      );
    default:
      return (
        <p className="text-sm text-text-primary" role="alert">
          Réponse du serveur illisible : vérifier le registre ci-dessous.
        </p>
      );
  }
}

/** Les lignes écrasées, telles que servies, à garder : c'est ce qui rend le remplacement réversible. */
function ReplacedDownload({ replaced, count }) {
  const n = count ?? replaced.length;
  const download = () => {
    const blob = new Blob([JSON.stringify(replaced, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = replacedFileName(new Date().toISOString().slice(0, 10));
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-1">
      <p className="text-xs text-text-secondary">
        {n} transaction{n > 1 ? 's' : ''} écrasée{n > 1 ? 's' : ''}, rendue{n > 1 ? 's' : ''} par le serveur.
      </p>
      <button type="button" onClick={download} className={BTN} data-testid="import-download-replaced">
        Télécharger les transactions écrasées
      </button>
    </div>
  );
}
