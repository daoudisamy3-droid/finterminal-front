import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { DataTable, DataUnavailable, LoadingSkeleton, SectionHeader } from '../ui';
import TransactionForm from './TransactionForm';
import { useDeleteTransaction, useTransactions } from '../../hooks/useTransactions';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { transactionTypeLabel } from './labels';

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

  // CONVERTIR AVANT D'ADDITIONNER. Les frais sont stockés en devise NATIVE :
  // 1,16 $ et 1,00 € ne s'additionnent pas, et le total serait affiché sous un
  // signe € qu'il ne mérite pas.
  //
  // Le premier jet le faisait, et le contrôle qui l'a montré est le bon :
  // l'écran rendait 9,98 € là où la Phase 0 avait mesuré 9,00 € sur les mêmes
  // 15 lignes (§6.3). L'écart n'est pas un arrondi, c'est un mélange d'unités.
  //
  // `fx_rate_to_eur` porte le taux du JOUR de la transaction, pas celui
  // d'aujourd'hui — c'est ce qu'il faut : on cumule ce qui a réellement été
  // décaissé, pas ce qu'il vaudrait au change actuel.
  const toEur = (value, tx) => (value ?? 0) * (tx.fx_rate_to_eur ?? 1);

  const total = rows.reduce((sum, tx) => sum + toEur(tx.fees, tx), 0);
  const gross = rows
    .filter((tx) => tx.transaction_type === 'BUY')
    .reduce((sum, tx) => sum + toEur((tx.quantity ?? 0) * (tx.unit_price ?? 0), tx), 0);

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
      render: (row) => {
        const brut = (row.quantity ?? 0) * (row.unit_price ?? 0);
        if (!row.fees) return <span className="text-text-tertiary">—</span>;
        return (
          <div className="flex flex-col items-end">
            <span>{formatCurrency(row.fees, row.currency)}</span>
            {brut > 0 && (
              <span className="text-xxs text-text-tertiary font-sans normal-case">
                {formatPercent(row.fees / brut, { withSign: false })} de l’ordre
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
      // Le taux ET sa provenance. `fx_rate_source` distingue un taux résolu
      // automatiquement d'un taux saisi à la main — c'est exactement le champ
      // que la restauration falsifiait avant back #61.
      render: (row) => {
        if (row.fx_rate_to_eur === null) {
          return <span className="text-text-tertiary">—</span>;
        }
        if (row.currency === 'EUR') return <span className="text-text-tertiary">—</span>;
        return (
          <div className="flex flex-col items-end">
            <span>{formatNumber(row.fx_rate_to_eur, 6)}</span>
            <span className="text-xxs text-text-tertiary font-sans normal-case">
              {row.fx_rate_source === 'manual' ? 'saisi' : 'auto'}
            </span>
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
        <DataTable columns={columns} rows={rows} />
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
        </p>
      )}
    </div>
  );
}
