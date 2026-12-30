import { Fragment } from 'react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { refusalView } from '../../utils/nonUsCoverage';
import { asOfView, dateRefusalText, isIsoDate } from '../../utils/fundamentalsAsOf';

/**
 * Financiers › À une date (F188) : les comptes annuels tels qu'on les
 * connaissait à une date passée, sur `/fundamentals/as-of` (back R121-1).
 * Logique dans `utils/fundamentalsAsOf.js` ; ici, le rendu des quatre états.
 * Aucune teinte, aucune flèche : un chiffre corrigé depuis n'est ni meilleur
 * ni pire, il est différent, et l'écran montre les deux.
 */
export default function AsOfSection({ date, onDate, result, today }) {
  return (
    <section className="space-y-4">
      <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
        <h3 className="text-sm font-semibold text-text-primary">Comptes tels que connus à une date</h3>
        <p className="text-xs text-text-secondary leading-relaxed">
          Seuls comptent les rapports annuels déposés auprès de la SEC ce jour-là ou avant. La SEC
          date un dépôt du jour de son enregistrement : un rapport accepté le soir porte la date du
          lendemain, donc un chiffre peut apparaître un jour plus tard qu’en réalité, jamais plus tôt.
          Émetteurs suivis par la SEC seulement.
        </p>
        <label className="flex items-center gap-2 text-xs text-text-secondary">
          Date
          <input
            type="date"
            value={isIsoDate(date) ? date : ''}
            max={today}
            onChange={(e) => onDate(e.target.value)}
            className="bg-bg border border-border rounded px-2 py-1 font-mono text-xs text-text-primary"
          />
        </label>
      </div>
      <AsOfBody date={date} result={result} />
    </section>
  );
}

function AsOfBody({ date, result }) {
  if (!isIsoDate(date)) {
    return <p className="text-xs text-text-tertiary">Choisis une date passée pour lire les comptes connus ce jour-là.</p>;
  }
  const { data, isLoading, isError, error, isPlaceholderData } = result;
  if (isLoading) return <LoadingSkeleton className="h-64" />;
  if (data?.unavailable) return <CoverageRefusal view={refusalView(data)} title="Comptes à une date" />;
  const refused = dateRefusalText(error);
  if (refused) return <DataUnavailable reason={refused} />;
  const view = asOfView(data);
  if (isError || view.state === 'empty') {
    return <DataUnavailable reason="Les comptes à cette date n’ont pas pu être chargés." />;
  }
  return (
    <div className="space-y-3">
      {isPlaceholderData && (
        <p className="text-xxs text-text-tertiary">Chargement de la nouvelle date ; ci-dessous, la précédente.</p>
      )}
      <div className="text-xs text-text-secondary space-y-1">
        <p>
          <span className="text-text-primary font-semibold">{view.entity ?? 'Émetteur non nommé'}</span>
          {' · '}tels que connus le <span className="font-mono">{view.asOf}</span>
        </p>
        {view.state === 'content' && (
          <p>
            {view.reportsKnown} rapport(s) annuel(s) connu(s), le dernier : {view.lastReport ?? '—'}
            {view.taxonomy ? ` · normes ${view.taxonomy}` : ''}
            {view.currency ? ` · comptes en ${view.currency}` : ''}
          </p>
        )}
        <p>
          {view.nextReport
            ? `Rapport annuel suivant : ${view.nextReport}.`
            : 'Aucun rapport annuel déposé depuis cette date.'}
        </p>
      </div>
      {view.state === 'nothing' ? <NothingKnown view={view} /> : <AsOfTable view={view} />}
    </div>
  );
}

function NothingKnown({ view }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <p className="text-xs text-text-primary leading-relaxed">Aucun chiffre connu à cette date. {view.reason}</p>
    </div>
  );
}

function AsOfTable({ view }) {
  const { counts } = view;
  const th = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 whitespace-nowrap';
  const td = 'text-[13px] py-1.5 px-3 whitespace-nowrap';
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-2 border-b border-border text-xxs text-text-tertiary">
        {counts.points} chiffre(s) connu(s) à cette date · {counts.revised} corrigé(s) depuis
        {counts.absent > 0 ? ` · ${counts.absent} absent(s) des comptes d’aujourd’hui` : ''} · l’exercice
        est écrit sur chaque ligne : le plus récent connu n’est pas le même pour tous les postes.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`${th} text-left`}>Poste</th>
              <th className={`${th} text-left`}>Exercice</th>
              <th className={`${th} text-right`}>Connu alors</th>
              <th className={`${th} text-left`}>Déposé le</th>
              <th className={`${th} text-left`}>Aujourd’hui</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <Fragment key={row.key}>
                {row.points.length === 0 ? (
                  <tr className="border-b border-border">
                    <td className={`${td} text-text-tertiary`}>{row.label}</td>
                    <td className={`${td} text-text-tertiary`} colSpan={4}>
                      — {row.emptyReason}
                    </td>
                  </tr>
                ) : (
                  row.points.map((p, i) => (
                    <tr key={`${row.key}-${i}`} className="border-b border-border">
                      <td className={`${td} text-text-secondary`}>{i === 0 ? row.label : ''}</td>
                      <td className={`${td} text-text-secondary font-mono`} title={`Clôture : ${p.end}`}>
                        {p.fiscalYear ?? '—'}
                      </td>
                      <td
                        className={`${td} text-right font-mono font-tabular text-text-primary`}
                        title={p.tag ? `Balise XBRL : ${p.tag}` : undefined}
                      >
                        {p.value}
                      </td>
                      <td className={`${td} text-text-secondary font-mono`}>
                        {p.filed} · {p.form}
                      </td>
                      <td className={`${td} ${p.today.kind === 'revised' ? 'text-text-primary' : 'text-text-tertiary'}`}>
                        {p.today.text}
                      </td>
                    </tr>
                  ))
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-2 border-t border-border text-xxs text-text-tertiary">
        Source : SEC EDGAR, companyfacts XBRL · survole une valeur pour sa balise, un exercice pour sa clôture
      </div>
    </div>
  );
}
