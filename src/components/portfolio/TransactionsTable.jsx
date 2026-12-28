import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton, SectionHeader } from '../ui';
import DataTable from '../table/DataTable';
import TransactionForm from './TransactionForm';
import { useDeleteTransaction, useTransactions } from '../../hooks/useTransactions';
import {
  FEE_MEASURED_ZERO,
  FEE_UNKNOWN,
  feeCase,
  feeRatioOfOrder,
  feesFooter,
} from '../../utils/fees';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { fxRateSource, transactionTypeLabel } from './labels';

/**
 * La table `transactions` à l'écran — la source de vérité du module.
 *
 * Elle sert 16 champs par ligne dont **aucun** n'atteignait la page : le front
 * n'avait même pas de fetcher pour cet endpoint. Positions, PRU, P&L et lignes
 * clôturées sont tous recalculés depuis ces lignes, et c'était la seule donnée
 * de l'application qu'on ne pouvait pas regarder.
 *
 * **Les frais sont la colonne qui manquait le plus.** Mesuré sur le
 * portefeuille réel : 9,00 € sur 246,56 € investis, soit **3,65 %** — et
 * **22,22 %** sur un seul ordre de 4,50 €. Ils sont stockés, inclus dans le
 * PRU depuis toujours, et n'étaient lisibles nulle part.
 */
function DeleteButton({ transaction, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteTransaction();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-text-tertiary hover:text-semantic-negative transition-colors"
        aria-label="Supprimer"
      >
        <Trash2 size={14} strokeWidth={1.5} />
      </button>
    );
  }

  // CONFIRMATION EN DEUX TEMPS, et sans `window.confirm`.
  //
  // `transactions` est la seule table non reconstructible du dépôt, et la
  // suppression n'a AUCUN chemin de retour : ni corbeille, ni `deleted_at`.
  // La restauration en masse (back #61) rejoue une sauvegarde entière, elle ne
  // ressuscite pas une ligne. Un clic isolé ne peut donc pas suffire.
  //
  // Pas de `window.confirm` : une boîte modale du navigateur bloque tous les
  // événements de la page, et le dépôt s'interdit d'en ouvrir.
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() =>
          remove.mutate(transaction.id, { onSuccess: () => onDeleted?.() })
        }
        disabled={remove.isPending}
        className="text-xxs text-semantic-negative hover:underline disabled:opacity-50"
      >
        {remove.isPending ? 'Suppression…' : 'Confirmer'}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-xxs text-text-tertiary hover:text-text-primary"
      >
        Annuler
      </button>
    </span>
  );
}

export default function TransactionsTable() {
  const { data, isLoading, isError } = useTransactions();
  const [editing, setEditing] = useState(null);

  if (isLoading) return <LoadingSkeleton className="h-64" />;
  if (isError || !data) {
    return <DataUnavailable reason="Impossible de charger les transactions" />;
  }
  if (data.length === 0) {
    return <DataUnavailable reason="Aucune transaction enregistrée" />;
  }

  // Ordre chronologique INVERSE : la dernière saisie est celle qu'on vient de
  // faire et qu'on veut vérifier. Le back sert l'ordre croissant, qui est le
  // bon pour un moteur de calcul et le mauvais pour une relecture.
  const rows = [...data].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id - a.id
  );

  // Les deux agrégats vivent maintenant dans `utils/fees.js`, DÉPLACÉS
  // verbatim : aucune formule n'a changé. La raison du déplacement est
  // vérifiable plutôt qu'esthétique — noyés dans ce composant, ils n'étaient
  // atteignables par aucun contrôle, et la Phase 0 a mesuré qu'ils tombent au
  // dernier chiffre sur ce que le back sert sans que rien ne l'exige.
  // `scripts/check-fees.mjs` l'exige désormais.
  //
  // Ils ne sont PAS supprimés au profit de `totals` : l'écart mesuré est nul,
  // donc c'est une dette et non un défaut, et lire `totals` coupleraient cette
  // table au résumé — une panne de `/summary` emporterait alors le pied de
  // page d'une table qui, elle, a bien répondu.
  // F168-3 : une opération sans frais, sans montant ou sans taux est écartée
  // et comptée, jamais prise pour zéro ni ses dollars pour des euros.
  const { total, gross, incompleteSentence } = feesFooter(rows);

  const columns = [
    {
      key: 'date',
      label: 'Date',
      align: 'left',
      render: (row) => (
        <div className="flex flex-col">
          <span>{formatDateShort(row.date)}</span>
          <span className="text-xxs text-text-tertiary font-sans normal-case">
            #{row.id}
          </span>
        </div>
      ),
    },
    {
      key: 'transaction_type',
      label: 'Sens',
      align: 'left',
      render: (row) => transactionTypeLabel(row.transaction_type) ?? '—',
    },
    {
      key: 'ticker',
      label: 'Titre',
      align: 'left',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-text-primary">{row.ticker}</span>
          <span className="text-xxs text-text-tertiary font-sans normal-case">
            {row.company || row.isin || ''}
          </span>
        </div>
      ),
    },
    {
      key: 'quantity',
      label: 'Qté',
      align: 'right',
      render: (row) =>
        row.quantity === null ? '—' : formatNumber(row.quantity, 8),
    },
    {
      key: 'unit_price',
      label: 'Prix',
      align: 'right',
      render: (row) =>
        row.unit_price === null ? '—' : formatCurrency(row.unit_price, row.currency),
    },
    {
      key: 'fees',
      label: 'Frais',
      align: 'right',
      // Le montant ET son poids sur l'ordre. C'est le rapport qui informe :
      // 1,00 € de frais ne dit rien, 22,22 % d'un ordre de 4,50 € dit tout.
      //
      // TROIS CAS, TROIS RENDUS. La garde était `if (!row.fees)`, un test de
      // VÉRACITÉ là où il fallait un test de nullité : `0` est *falsy* en
      // JavaScript, donc 14 des 26 lignes réelles rendaient le tiret réservé
      // aux valeurs inconnues pour un zéro MESURÉ. Une ligne à frais
      // réellement inconnus aurait rendu le même tiret, et les deux
      // affirmations ne se valent pas — « cet ordre n'a rien coûté » est une
      // bonne nouvelle, « je ne sais pas ce qu'a coûté cet ordre » n'en est
      // pas une.
      //
      // C'est la doctrine `null ≠ 0` prise dans les deux sens, et le fichier
      // savait déjà le faire : les colonnes Qté, Prix et Flux net testent
      // toutes `=== null`. La colonne Frais était la seule à ne pas le faire.
      render: (row) => {
        const kind = feeCase(row.fees);

        // ABSENT — le tiret, et lui seul, dit l'inconnu. `title` porte la
        // raison pour un lecteur qui survole : le tiret seul ne se distingue
        // pas d'une cellule vide.
        if (kind === FEE_UNKNOWN) {
          return (
            <span className="text-text-tertiary" title="Frais inconnus">
              —
            </span>
          );
        }

        // ZÉRO MESURÉ — le montant, formaté comme les autres, dans la devise
        // de la ligne. Il s'affiche donc « 0,00 $ » et non un tiret : c'est un
        // chiffre, pas un trou. Le libellé sous le montant le dit en toutes
        // lettres, et la teinte tertiaire le distingue d'un ordre qui a
        // réellement coûté.
        if (kind === FEE_MEASURED_ZERO) {
          return (
            <div className="flex flex-col items-end text-text-tertiary">
              <span>{formatCurrency(0, row.currency)}</span>
              <span className="text-xxs font-sans normal-case">
                aucun frais
              </span>
            </div>
          );
        }

        // PRÉLEVÉ — le montant en pleine teinte, et son poids sur l'ordre
        // quand il est calculable. `feeRatioOfOrder` rend `null` sur un brut
        // nul ou absent, donc la ligne de pourcentage disparaît d'elle-même
        // sans division par zéro.
        const ratio = feeRatioOfOrder(row);
        return (
          <div className="flex flex-col items-end">
            <span>{formatCurrency(row.fees, row.currency)}</span>
            {ratio !== null && (
              <span className="text-xxs text-text-tertiary font-sans normal-case">
                {formatPercent(ratio, { withSign: false })} de l’ordre
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'net_cash_flow',
      label: 'Flux net',
      align: 'right',
      render: (row) =>
        row.net_cash_flow === null
          ? '—'
          : formatCurrency(row.net_cash_flow, row.currency),
    },
    {
      key: 'fx_rate_to_eur',
      label: 'Change',
      align: 'right',
      // Le taux ET sa provenance (`fx_rate_source`) — c'est exactement le
      // champ que la restauration falsifiait avant back #61. Une source
      // absente ou inconnue laisse le taux seul.
      render: (row) => {
        if (row.fx_rate_to_eur === null) {
          return <span className="text-text-tertiary">—</span>;
        }
        if (row.currency === 'EUR') return <span className="text-text-tertiary">—</span>;
        const source = fxRateSource(row.fx_rate_source);
        return (
          <div className="flex flex-col items-end">
            <span>{formatNumber(row.fx_rate_to_eur, 6)}</span>
            {source && (
              <span
                className="text-xxs text-text-tertiary font-sans normal-case"
                title={source.title}
              >
                {source.label}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center gap-3">
          <button
            type="button"
            onClick={() => setEditing(row)}
            className="text-text-tertiary hover:text-text-primary transition-colors"
            aria-label="Modifier"
          >
            <Pencil size={14} strokeWidth={1.5} />
          </button>
          <DeleteButton transaction={row} />
        </span>
      ),
    },
  ];

  return (
    <div>
      <SectionHeader title={`Transactions (${rows.length})`} />

      {editing && (
        <div className="mb-3">
          <TransactionForm initial={editing} onDone={() => setEditing(null)} />
        </div>
      )}

      <div className="bg-bg-card border border-border rounded-card overflow-hidden">
        {/* Au-delà de 50 lignes, seules les lignes visibles sont montées
            (F4-d) ; l'ordre reste celui calculé plus haut. */}
        <DataTable
          columns={columns}
          rows={rows}
          virtual={{ ariaLabel: 'Registre des transactions', estimateSize: 49 }}
        />
      </div>

      {/* Le coût de friction, en une phrase. Il n'apparaissait nulle part :
          `fees` est stocké, inclus dans le PRU depuis l'origine, et n'était
          lisible sur aucun écran. Sur un DCA à 150-250 €/mois, c'est le
          premier levier de performance. */}
      {total > 0 && gross > 0 && (
        <p className="text-xxs text-text-tertiary mt-2 leading-relaxed">
          Frais cumulés : <strong>{formatCurrency(total, 'EUR')}</strong> sur{' '}
          {formatCurrency(gross, 'EUR')} d’achats bruts, soit{' '}
          <strong>{formatPercent(total / gross, { withSign: false })}</strong>. Ils
          sont inclus dans le prix de revient de chaque ligne.
          {incompleteSentence && ` ${incompleteSentence}`}
        </p>
      )}
    </div>
  );
}
