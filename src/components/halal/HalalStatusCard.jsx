import { useMemo } from 'react';
import { ShieldQuestion, ShieldOff } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerHalal } from '../../hooks/useTickerHalal';
import { halalView, verdictToneClasses } from '../../utils/halal';
import { formatDateShort } from '../../utils/date';

/**
 * L'enveloppe : le titre et la provenance restent, quel que soit l'état.
 * `framed` : la carte est déjà dans un cadre (`Panel` « Statut halal » de la
 * Synthèse, F4-a), qui porte le titre ; seule la provenance reste ici.
 */
function Shell({ children, source, framed = false }) {
  const sourceLabel = source ? `Source : ${source}` : 'Source : aucune lue';
  if (framed) {
    return (
      <div className="space-y-3" data-testid="halal-status-card">
        <p className="text-xxs text-text-tertiary">{sourceLabel}</p>
        {children}
      </div>
    );
  }
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3" data-testid="halal-status-card">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          Statut de conformité
        </h3>
        <span className="text-xxs text-text-tertiary">{sourceLabel}</span>
      </div>
      {children}
    </div>
  );
}

/**
 * La clé interrogée, toujours dite quand rien n'a été trouvé.
 *
 * Le statut est indexé sur le symbole sous sa forme PORTEFEUILLE. Une fiche
 * ouverte avec un symbole de cotation interroge une autre clé, et « jamais
 * vérifié » y serait vrai pour cette clé sans rien dire de l'émetteur. La
 * phrase ne devine pas quelle autre forme existerait : elle nomme la règle.
 */
function KeyNotice({ symbol }) {
  return (
    <p className="text-xxs text-text-tertiary leading-relaxed">
      Clé interrogée : <span className="font-mono text-text-secondary">{symbol}</span>.
      Les statuts sont saisis sous le symbole tel qu’il figure dans le
      portefeuille, sans suffixe de place : une saisie existante sous une autre
      forme du même titre n’est pas reprise ici.
    </p>
  );
}

function Field({ label, children, mono = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 border-b border-border last:border-b-0">
      <span className="text-xs text-text-secondary shrink-0">{label}</span>
      <span
        className={`text-xs text-text-primary text-right ${
          mono ? 'font-mono font-tabular' : ''
        }`}
      >
        {children}
      </span>
    </div>
  );
}

export default function HalalStatusCard({ symbol, framed = false }) {
  const query = useTickerHalal(symbol);
  const view = useMemo(
    () => halalView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Shell framed={framed} source={null}>
        <LoadingSkeleton className="h-32" />
      </Shell>
    );
  }

  if (view.state === 'failed') {
    return (
      <Shell framed={framed} source={null}>
        <DataUnavailable reason="Le statut halal n’a pas pu être chargé. Réessaie plus tard." />
      </Shell>
    );
  }

  // Ni « jamais vérifié », ni un verdict : on n'a pas pu REGARDER.
  if (view.state === 'unreachable') {
    return (
      <Shell framed={framed} source={null}>
        <div className="border border-dashed border-border rounded-card p-6 flex flex-col items-center text-center gap-2">
          <ShieldOff size={24} className="text-text-tertiary" />
          <p className="text-sm text-text-secondary">Statut non consulté</p>
          <p className="text-xs text-text-tertiary max-w-md leading-relaxed">
            Pour {view.symbol ?? symbol}, {view.reason} Ce n’est ni un verdict,
            ni l’indication qu’aucune vérification n’existe.
          </p>
        </div>
      </Shell>
    );
  }

  if (view.state === 'inconsistent') {
    return (
      <Shell framed={framed} source={null}>
        <DataUnavailable reason="Réponse du serveur incohérente (état et verdict se contredisent) : aucun statut n’est affiché." />
      </Shell>
    );
  }

  // Jamais vérifié : AUCUNE teinte de verdict, aucun mot de verdict. Ne pas
  // avoir regardé un titre n'est pas le déclarer non conforme.
  if (view.state === 'never_verified') {
    return (
      <Shell framed={framed} source={view.sourceLabel}>
        <div className="border border-dashed border-border rounded-card p-6 flex flex-col items-center text-center gap-2">
          <ShieldQuestion size={24} className="text-text-tertiary" />
          <p className="text-sm text-text-secondary">{view.stateLabel}</p>
          <p className="text-xs text-text-tertiary max-w-md leading-relaxed">
            Aucune vérification n’a été saisie pour ce titre. Ce n’est pas un
            verdict : l’absence de statut ne dit ni conforme, ni non conforme.
          </p>
        </div>
        <KeyNotice symbol={view.symbol ?? symbol} />
      </Shell>
    );
  }

  const expired = view.state === 'expired';
  const verdictLabel = view.verdict?.label ?? '—';

  return (
    <Shell framed={framed} source={view.sourceLabel}>
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-badge border text-sm font-semibold ${verdictToneClasses(
            view.verdict?.tone,
            { expired }
          )}`}
          // Un verdict inconnu du tableau de libellés n'est ni traduit ni
          // teinté ; sa valeur brute reste consultable en infobulle.
          title={view.verdict ? undefined : `valeur non reconnue : ${view.verdictRaw}`}
        >
          {verdictLabel}
        </span>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 rounded-badge text-xxs uppercase tracking-wider ${
            expired
              ? 'bg-bg-hover text-semantic-warning'
              : 'bg-bg-hover text-text-secondary'
          }`}
        >
          {view.stateLabel}
        </span>
      </div>

      {/* La fraîcheur, toujours visible : la valeur est une lecture datée,
          pas un fait permanent. */}
      {view.freshness && (
        <p
          className={`text-xs ${expired ? 'text-semantic-warning' : 'text-text-secondary'}`}
        >
          {view.freshness}
        </p>
      )}
      {expired && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          Le verdict est conservé tel qu’il a été saisi, mais il n’est plus à
          jour : le ratio d’endettement bouge avec le cours, même à bilan
          inchangé. Il doit être revérifié avant d’être pris pour actuel.
        </p>
      )}

      <div>
        <Field label="Vérifié chez">
          {/* Texte saisi par un humain : rendu tel quel. */}
          {view.verifiedSource || '—'}
        </Field>
        <Field label="Date de vérification" mono>
          {formatDateShort(view.verifiedAt)}
        </Field>
        <Field label="Durée de validité" mono>
          {view.validForDays !== null ? `${view.validForDays} j` : '—'}
        </Field>
        <Field label="Échéance (incluse)" mono>
          {formatDateShort(view.expiresAt)}
        </Field>
        {view.company && <Field label="Société saisie">{view.company}</Field>}
        {view.isin && (
          <Field label="ISIN saisi" mono>
            {view.isin}
          </Field>
        )}
      </div>

      {view.notes && (
        <div className="border border-border rounded-card bg-bg p-3">
          <p className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Notes
          </p>
          <p className="text-xs text-text-secondary leading-relaxed whitespace-pre-line">
            {view.notes}
          </p>
        </div>
      )}

      <p className="text-xxs text-text-tertiary leading-relaxed">
        Verdict lu chez le certificateur et recopié à la main — aucun calcul,
        aucune source automatique. Clé :{' '}
        <span className="font-mono">{view.symbol ?? symbol}</span>.
      </p>
    </Shell>
  );
}
