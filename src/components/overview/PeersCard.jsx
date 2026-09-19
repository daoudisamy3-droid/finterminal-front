import { useNavigate } from 'react-router-dom';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerPeers } from '../../hooks/useTickerPeers';

/**
 * La carte Pairs — et depuis la PR back #123, la RÈGLE qui a produit la liste.
 *
 * Le back classe les candidats par proximité de capitalisation et borne à un
 * ordre de grandeur. Trois conséquences à l'écran, et elles ne disent PAS la
 * même chose :
 *
 *   AAPL     la liste est VIDE. Aucun comparable ne pèse entre un dixième et dix
 *            fois sa capitalisation — le plus proche pèse 5,3 %. C'est un fait de
 *            marché qui touche 3,5 % des émetteurs, pas un trou de donnée, et
 *            l'écran le NOMME avec son chiffre. Jamais un tiret nu.
 *   KO       3 pairs, et ce sont TOUS ceux de la bande. Les présenter comme une
 *            liste tronquée serait faux : le marché est concentré.
 *   RIO      la capitalisation de l'émetteur n'est pas connue, le back retombe
 *            sur l'ordre historique et le NOMME. La colonne de taille disparaît
 *            alors : la garder ferait croire à un classement qui n'a pas eu lieu.
 *
 * CINQ états, et le quatrième est le nouveau : `isLoading`, symbole hors univers,
 * bande vide expliquée, liste vide sans explication servie, contenu.
 */
export default function PeersCard({ symbol }) {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useTickerPeers(symbol);

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">Pairs</h3>
        {data?.selection?.shown && (
          <p className="text-xxs text-text-tertiary mt-0.5">{data.selection.headline}</p>
        )}
      </div>

      <PeersBody data={data} isLoading={isLoading} isError={isError} navigate={navigate} />
    </div>
  );
}

/** Les phrases de la sélection, rendues telles que le module les a construites. */
function SelectionLines({ selection, className = '' }) {
  if (!selection?.shown) return null;
  return (
    <div className={`space-y-1 ${className}`}>
      {selection.lines.map((line) => (
        <p key={line} className="text-xxs text-text-tertiary leading-relaxed">
          {line}
        </p>
      ))}
    </div>
  );
}

function PeersBody({ data, isLoading, isError, navigate }) {
  if (isLoading) {
    return (
      <div className="p-4">
        <LoadingSkeleton className="h-48" />
      </div>
    );
  }

  // Une vraie panne réseau : c'est le seul cas qui mérite un état d'erreur.
  if (isError || !data) {
    return (
      <div className="p-4">
        <DataUnavailable reason="Les pairs n’ont pas pu être chargés" />
      </div>
    );
  }

  // Ticker hors de l'univers : donnée absente, pas une panne.
  if (data.unavailable) {
    return (
      <div className="p-4 flex flex-col items-center justify-center text-center gap-1 py-8">
        <p className="text-2xl text-text-tertiary leading-none">—</p>
        <p className="text-xs text-text-tertiary max-w-[280px]">
          Ce symbole ne figure pas dans l’univers FinanceDatabase.
        </p>
      </div>
    );
  }

  const sel = data.selection;

  // LISTE VIDE PARCE QUE LA BANDE EST VIDE. Ce n'est ni une panne ni une donnée
  // manquante : le back a examiné les candidats, aucun n'est à un ordre de
  // grandeur, et il sert la distance du plus proche. On rend cette mesure, et
  // surtout pas un tiret.
  if (data.peers.length === 0 && sel?.regime === 'empty_band') {
    return (
      <div className="p-4 space-y-2">
        <p className="text-xs text-text-primary leading-relaxed">{sel.headline}</p>
        <SelectionLines selection={sel} />
        {sel.notice && (
          <p className="text-xxs text-text-tertiary leading-relaxed border-t border-border pt-2">
            {sel.notice}
          </p>
        )}
      </div>
    );
  }

  // Liste vide sans bloc de sélection : industrie ou pays absent du dataset,
  // et c'est le `reason` de l'enveloppe qui le dit.
  if (data.peers.length === 0) {
    return (
      <div className="p-4 flex flex-col items-center justify-center text-center gap-1 py-8">
        <p className="text-2xl text-text-tertiary leading-none">—</p>
        <p className="text-xs text-text-tertiary max-w-[280px]">
          {data.reason ?? 'Aucun pair comparable dans l’univers pour ce symbole.'}
        </p>
      </div>
    );
  }

  // La colonne de taille relative n'existe QUE si le classement par taille a eu
  // lieu. Sur le repli, une colonne de tirets laisserait croire à une donnée
  // manquante là où la règle, simplement, ne classe pas par taille.
  const showRatio = sel?.rankedBySize === true;

  return (
    <>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-1.5 px-4">
              Symbole
            </th>
            <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-1.5 px-2">
              Société
            </th>
            <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-1.5 px-2">
              Capitalisation
            </th>
            {showRatio && (
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-1.5 px-4">
                / émetteur
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {data.peers.map((peer) => (
            <tr
              key={peer.symbol}
              onClick={() => navigate(`/ticker/${peer.symbol}`)}
              className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
            >
              <td className="py-2 px-4 font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap w-[1%]">
                {peer.symbol}
              </td>
              <td
                className="py-2 px-2 text-sm text-text-secondary max-w-[200px] truncate"
                title={peer.name ?? undefined}
              >
                {peer.name ?? '—'}
              </td>
              {/* Le MONTANT et la CATÉGORIE textuelle, côte à côte. La catégorie
                  couvre des lignes que le montant ne couvre pas ; quand le
                  montant manque, `market_cap_status` dit pourquoi. */}
              <td className="py-2 px-2 text-right whitespace-nowrap">
                <span className="block text-xs font-mono font-tabular text-text-secondary">
                  {peer.marketCapUsdText}
                </span>
                <span
                  className="block text-xxs text-text-tertiary"
                  title={peer.marketCapStatusText ?? undefined}
                >
                  {peer.marketCap ?? peer.marketCapStatusText ?? ''}
                </span>
              </td>
              {showRatio && (
                <td className="py-2 px-4 text-right text-xs font-mono font-tabular text-text-tertiary whitespace-nowrap">
                  {peer.marketCapRatioText}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="px-4 py-2 border-t border-border space-y-1">
        <SelectionLines selection={sel} />
        {/* Phrase du back, VERBATIM. La carte portait ici sa propre phrase, qui
            ne disait rien de la taille et contredisait donc la règle servie
            depuis la PR #123. Une seule description d'une seule règle. */}
        {sel?.notice && (
          <p className="text-xxs text-text-tertiary leading-relaxed">{sel.notice}</p>
        )}
      </div>
    </>
  );
}
