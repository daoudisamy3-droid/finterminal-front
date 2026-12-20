import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RiskCard } from '../risk/RiskCard';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { isMissing } from '../../utils/valuation';
import { StatusNote } from './IntrinsicValueBlocks';
import CapitalisationCheck from './CapitalisationCheck';
import { useThemeColors } from '../../theme/useThemeColors';

const SOURCE = 'SEC EDGAR (XBRL) et yfinance — calcul FinTerminal';

// Les libs de graphique veulent des couleurs résolues, pas des classes
// Tailwind : elles sont lues dans le thème (F3-b). La bande reprend le bleu de
// la ligne, posé à 22 % d'opacité (`fillOpacity`) : lisible sur les deux fonds.
const paletteOf = (c) => ({
  line: c.info,
  band: c.info,
  median: c.warning,
  axis: c.textTertiary,
  grid: c.border,
  tooltipBg: c.bgCard,
  tooltipBorder: c.border,
  tooltipText: c.textPrimary,
});

/**
 * UN GRAPHIQUE PAR MULTIPLE, et pas un graphique commun.
 *
 * Mesuré sur AAPL le 2026-09-18 : P/B courant à 66,83 contre un EV/EBITDA à
 * 34,42 et un P/E à 43,99. Sur un axe partagé, la bande de l'EV/EBITDA — entre
 * 10,15 et 21,51 sur ses quartiles — serait écrasée sur trois pixels par la
 * seule échelle du P/B. Quatre axes, quatre échelles, et chaque bande reste
 * lisible.
 *
 * La bande interquartile est une ZONE et la médiane une ligne, parce que ce
 * sont deux natures différentes : un intervalle et un point. Aucune n'est
 * colorée selon la position du point courant — une coordonnée n'est ni
 * favorable ni défavorable.
 */
function BandChart({ band, history }) {
  const COLORS = paletteOf(useThemeColors());
  const d = band.distribution;
  if (!d || d.n === 0) return null;
  const points = history
    .filter((h) => h.value !== null)
    .map((h) => ({ year: h.year, value: h.value }));
  if (points.length === 0) return null;

  return (
    <div className="h-36">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={COLORS.grid} strokeDasharray="3 3" vertical={false} />
          {d.q1 !== null && d.q3 !== null && (
            <ReferenceArea
              y1={d.q1}
              y2={d.q3}
              fill={COLORS.band}
              fillOpacity={0.22}
              stroke="none"
              ifOverflow="extendDomain"
            />
          )}
          {d.median !== null && (
            <ReferenceLine
              y={d.median}
              stroke={COLORS.median}
              strokeDasharray="4 3"
              ifOverflow="extendDomain"
            />
          )}
          {band.shown && band.current !== null && (
            <ReferenceLine y={band.current} stroke={COLORS.line} ifOverflow="extendDomain" />
          )}
          <XAxis
            dataKey="year"
            tick={{ fill: COLORS.axis, fontSize: 10 }}
            axisLine={{ stroke: COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: COLORS.axis, fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={44}
            tickFormatter={(v) => formatNumber(v, 0)}
            domain={['auto', 'auto']}
          />
          <Tooltip
            contentStyle={{
              background: COLORS.tooltipBg,
              border: `1px solid ${COLORS.tooltipBorder}`,
              borderRadius: 6,
              fontSize: 11,
            }}
            labelStyle={{ color: COLORS.tooltipText }}
            formatter={(v) => [`${formatNumber(v, 2)}×`, band.label]}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={COLORS.line}
            strokeWidth={1.6}
            dot={{ r: 1.8 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function BandStats({ band, priced }) {
  const d = band.distribution;
  if (!d || d.n === 0) {
    return (
      <p className="text-xxs text-text-tertiary">
        {priced
          ? 'Aucun exercice ne porte ce multiple : la distribution n’existe pas.'
          : 'Distribution non calculée : elle demande les cours de clôture.'}
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xxs text-text-tertiary">
          Distribution sur {formatNumber(d.n, 0)} clôture(s) d’exercice
          {d.longHistory ? '' : ' — moins de dix, à lire comme telle'}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1 text-center">
        {[
          ['min', d.minText],
          ['Q1', d.q1Text],
          ['médiane', d.medianText],
          ['Q3', d.q3Text],
          ['max', d.maxText],
        ].map(([label, text]) => (
          <div key={label} className="border border-border rounded-card py-1">
            <div className="text-xxs text-text-tertiary">{label}</div>
            <div className="font-mono font-tabular text-xxs text-text-secondary">{text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Un multiple au dernier cours, sous le nom de ses comptes (F153) : l'exercice
 * clos ou les douze derniers mois. Ils se contredisent parfois (GOOGL : P/E au
 * percentile 50 sur l'exercice, 0 sur douze mois), donc jamais l'un sans son nom.
 * `children` dit pourquoi la valeur manque ; `earnings` (F155, P/E seul), d'où
 * vient le bénéfice divisé.
 */
function CurrentPoint({ label, shown, text, percentileText, earnings, children }) {
  return (
    <div data-point className="min-w-0">
      <div className="text-xxs text-text-tertiary">{label}</div>
      <div
        className={`font-mono font-tabular text-lg ${
          shown ? 'text-text-primary' : 'text-text-tertiary'
        }`}
      >
        {text}
      </div>
      {shown ? (
        <div className="text-xxs text-text-tertiary">
          {percentileText ? `${percentileText} de son propre historique` : 'percentile non défini'}
        </div>
      ) : (
        children
      )}
      {earnings && (
        <p data-earnings className="text-xxs text-text-secondary leading-relaxed mt-1">
          {earnings}
        </p>
      )}
    </div>
  );
}

/**
 * Les quatre bandes. La PROFONDEUR N'EST PAS LA MÊME d'un multiple à l'autre —
 * mesuré sur AAPL, P/E et P/B portent 18 points, EV/EBITDA seulement 14, faute
 * de résultat opérationnel ou d'amortissements tagués sur les premières
 * années. `n` est donc servi sur chaque bande : un quartile de 14 points ne se
 * lit pas comme un quartile de 20.
 */
export function ValuationBandsBlock({ view }) {
  return (
    <RiskCard
      title="Bandes historiques de multiples"
      subtitle="Un point par exercice, à la clôture boursière la plus proche de la fin d’exercice"
      source={SOURCE}
      footer={
        <>
          {view.definitions?.current_percentile && (
            <p>Percentile courant : {view.definitions.current_percentile}.</p>
          )}
          <p>
            La distribution n’inclut PAS le point courant : il est calculé au dernier cours connu,
            elle est faite de clôtures d’exercice. Le sélecteur d’exercices borne l’historique
            affiché et jamais la distribution.
          </p>
          {view.bands.some((b) => b.ttm) && (
            <p>
              Douze mois : même cours et même capitalisation, mais résultats et flux des douze
              derniers mois déposés ; la dette et la trésorerie restent celles du dernier exercice.
              Un élément exceptionnel (plus-value, cession) compte dans les deux multiples. Le trait
              plein du graphique est le multiple de l’exercice.
            </p>
          )}
          {view.marketValueShareBasis && (
            <p>Base d’actions de la capitalisation : {view.marketValueShareBasis}.</p>
          )}
          {view.marketValueShareBasisReason && <p>{view.marketValueShareBasisReason}</p>}
        </>
      }
    >
      {!view.priceBasis?.usable && (
        <div className="border border-border rounded-card bg-bg-hover px-3 py-2 mb-4 space-y-1">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Aucun multiple servi
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">{view.priceBasis?.reason}</p>
          <p className="text-xxs text-text-tertiary">
            Rapport annuel déposé en {view.priceBasis?.annualReportForm ?? '—'} · comptes en{' '}
            {view.priceBasis?.presentationCurrency ?? '—'} · cotation en{' '}
            {view.priceBasis?.quoteCurrency ?? 'devise non servie'}.
          </p>
        </div>
      )}

      <div className="text-xxs text-text-tertiary mb-3">
        Dernier cours retenu : {view.currentMarketValue?.priceText ?? '—'}
        {view.currentMarketValue?.priceDate
          ? ` au ${formatDateShort(view.currentMarketValue.priceDate)}`
          : ''}
        {view.asOf ? ` · arrêté au ${formatDateShort(view.asOf)}` : ''} · montants en{' '}
        {view.currency ?? '—'}
      </div>

      {view.marketCapCheck && <CapitalisationCheck view={view} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {view.bands.map((band) => (
          <div
            key={band.key}
            data-band={band.key}
            className="border border-border rounded-card p-3 space-y-2 min-w-0"
          >
            <div>
              <span className="text-sm font-semibold text-text-primary">{band.label}</span>
              {band.definition && (
                <span className="block text-xxs text-text-tertiary">{band.definition}</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CurrentPoint
                label={view.currentYear ? `Exercice ${view.currentYear}` : 'Dernier exercice'}
                shown={band.shown}
                text={band.currentText}
                percentileText={
                  isMissing(band.distribution?.currentPercentile)
                    ? null
                    : band.distribution.currentPercentileText
                }
                earnings={band.earningsCheck}
              >
                <StatusNote view={band} />
              </CurrentPoint>
              {band.ttm && (
                <CurrentPoint
                  label={
                    band.ttm.windowEnd
                      ? `Douze mois au ${formatDateShort(band.ttm.windowEnd)}`
                      : 'Douze derniers mois'
                  }
                  shown={band.ttm.shown}
                  text={band.ttm.text}
                  percentileText={band.ttm.percentileText}
                  earnings={band.ttmEarningsCheck}
                >
                  <p className="text-xxs text-text-secondary leading-relaxed">{band.ttm.reason}</p>
                </CurrentPoint>
              )}
            </div>

            <BandStats band={band} priced={view.priceBasis?.usable} />
            <BandChart
              band={band}
              history={view.chart.map((row) => ({ year: row.year, value: row[band.key] ?? null }))}
            />
            {band.currentDebtReason && (
              <p className="text-xxs text-text-tertiary leading-relaxed">{band.currentDebtReason}</p>
            )}
          </div>
        ))}
      </div>
    </RiskCard>
  );
}

/**
 * Le tableau d'une base de comptes : l'exercice clos de chacun, ou (F154) les
 * douze derniers mois déposés. `leftOut` : les pairs de l'exercice absents de la
 * médiane sur douze mois, nommés avec la raison, jamais remplacés par leur exercice.
 */
function PeerTable({ rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse min-w-[560px]">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pr-3">
              Multiple
            </th>
            <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
              Émetteur
            </th>
            <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
              Q1 pairs
            </th>
            <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
              Médiane pairs
            </th>
            <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
              Q3 pairs
            </th>
            <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pl-3">
              Écart à la médiane
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.key} data-multiple={m.key} className="border-b border-border last:border-b-0 align-top">
              <td className="py-2 pr-3">
                <div className="text-xs text-text-primary">{m.label}</div>
                <div className="text-xxs text-text-tertiary">
                  {m.peersUsedCount > 0 ? (
                    <>
                      {m.peersUsedCount} pair(s) retenu(s) :{' '}
                      <span className="font-mono">{m.peersUsed.join(', ')}</span>
                    </>
                  ) : (
                    'aucun pair retenu'
                  )}
                </div>
                {m.leftOut.length > 0 && (
                  <ul data-left-out className="text-xxs text-text-tertiary leading-snug">
                    {m.leftOut.map((peer) => (
                      <li key={peer.symbol}>
                        <span className="font-mono">{peer.symbol}</span> sorti de la médiane :{' '}
                        {peer.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </td>
              <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-primary">
                {m.targetText}
                {m.targetReason && (
                  <span className="block text-xxs text-text-tertiary font-sans leading-snug">
                    {m.targetReason}
                  </span>
                )}
              </td>
              <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-secondary">
                {m.peerQ1Text}
              </td>
              <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-primary">
                {m.peerMedianText}
              </td>
              <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-secondary">
                {m.peerQ3Text}
              </td>
              <td className="py-2 pl-3 text-right">
                <span
                  className={`text-xs font-mono font-tabular ${
                    m.shown ? 'text-text-primary' : 'text-text-tertiary'
                  }`}
                >
                  {m.premiumText}
                </span>
                {m.reason && (
                  <span className="block text-xxs text-text-tertiary font-sans leading-snug">
                    {m.reason}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** D'où vient le bénéfice des P/E sur douze mois (F155) : un constat, rien n'est retiré. */
function PeerEarnings({ earnings }) {
  const { target, exceeding, unverified } = earnings;
  return (
    <div data-earnings className="mt-2 text-xxs text-text-secondary leading-relaxed">
      {target && <p>P/E de l’émetteur : {target}</p>}
      {exceeding.length > 0 && (
        <p>
          Bénéfice net supérieur au résultat d’exploitation chez{' '}
          <span className="font-mono">{exceeding.join(', ')}</span> : une part vient d’ailleurs que
          de l’exploitation. Leur P/E reste dans la médiane, sans correction.
        </p>
      )}
      {unverified.length > 0 && (
        <>
          <p>Origine du bénéfice non vérifiée chez des pairs de la médiane du P/E :</p>
          <ul>
            {unverified.map((peer) => (
              <li key={peer.symbol}>
                <span className="font-mono">{peer.symbol}</span> : {peer.reason}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** « Comptes arrêtés au 30/09/2026 pour l’émetteur, entre … et … pour les pairs retenus. » */
function trailingWindowText(ttm) {
  const peers =
    ttm.peersFirstEnd && ttm.peersFirstEnd === ttm.peersLastEnd
      ? `au ${formatDateShort(ttm.peersFirstEnd)}`
      : ttm.peersFirstEnd
        ? `entre le ${formatDateShort(ttm.peersFirstEnd)} et le ${formatDateShort(ttm.peersLastEnd)}`
        : null;
  const target = ttm.targetWindowEnd
    ? `Comptes de l’émetteur arrêtés au ${formatDateShort(ttm.targetWindowEnd)}`
    : 'Douze mois de l’émetteur non calculés';
  return `${target}${peers ? `, ceux des pairs retenus ${peers}` : ''}.`;
}

/**
 * Les pairs — et la RÈGLE de sélection, qui se lit AVANT tout le reste.
 *
 * TROIS niveaux, dans cet ordre à l'écran comme dans le payload :
 * `selection` (la règle et ce qu'elle a écarté), puis `peers_used` par multiple,
 * puis l'écart à la médiane. Les confondre est la faute que la PR back #123 a
 * rendue évitable.
 *
 * Avant elle, la liste était une découverte par industrie et par pays sans égard
 * à la taille : sur AAPL elle retombait sur des micro-capitalisations (AMOT,
 * ATER, BCHT, BKSY…) et servait un P/B à +3 816 %, réel et illisible. Elle est
 * maintenant bornée à un ordre de grandeur, et le prix de cette borne est une
 * liste VIDE sur 3,5 % des émetteurs.
 *
 * Mesuré en production le 2026-09-19 :
 *
 *   AAPL   0 pair servi, 0 dans la bande sur 109 candidats examinés, 40 écartés
 *          faute de capitalisation connue ; le plus proche pèse 5,3 %. Les quatre
 *          primes sont `null`, et ce bloc dit POURQUOI — un `null` muet est
 *          exactement ce que ce dépôt combat.
 *   KO     3 pairs, soit toute la bande. À ne pas présenter comme tronquée.
 *   EOG    10 servis sur 28 dans la bande : celle-là est bien plafonnée.
 *   RIO    capitalisation de l'émetteur inconnue, repli sur l'ordre historique,
 *          NOMMÉ par le back. Ne jamais laisser croire à un classement par
 *          taille : ce serait un classement inventé.
 */
export function PeersBlock({ view }) {
  const p = view.peers;
  return (
    <RiskCard
      title="Comparaison aux pairs"
      subtitle="Médiane des pairs seuls — l’émetteur n’entre pas dans sa propre référence"
      source={SOURCE}
      footer={
        <>
          {/* La définition servie par le serveur dit la même arithmétique que
              la phrase ci-dessous, au mot près sauf un : elle nomme la société
              comparée par un terme que le vocabulaire de cet écran écarte, et
              qui se lirait comme un objectif de cours. Rendre les deux ferait
              deux descriptions d'un même calcul ; on n'en garde qu'une. */}
          <p>
            Écart à la médiane : (multiple de l’émetteur / médiane des pairs − 1) × 100. Positif, il
            se lit comme une prime ; négatif, comme une décote. C’est une soustraction, rien de plus.
          </p>
          <p>
            La liste vient d’une découverte par industrie et par pays, puis les candidats sont classés
            par proximité de capitalisation et bornés à un ordre de grandeur. Deux conséquences se
            lisent dans le bloc du haut : une liste courte peut être la bande ENTIÈRE et non une liste
            tronquée, et une liste vide signifie qu’aucun comparable n’est à un ordre de grandeur de
            cet émetteur — un fait de marché, pas une donnée manquante.
          </p>
          <p>
            Les candidats dont la capitalisation en montant est inconnue sont écartés et COMPTÉS. Un
            comparable dont on ignore la taille n’est pas un comparable écarté à tort, mais le nombre
            de ceux que la règle a mis de côté fait partie de la lecture.
          </p>
          <p>
            Quand la capitalisation de l’émetteur lui-même n’est pas connue, aucun classement par
            taille n’est possible : le serveur retombe sur l’ordre historique et le nomme. L’écran
            reprend ce nom et retire la colonne de taille relative, plutôt que de laisser croire à un
            classement qui n’a pas eu lieu.
          </p>
          <p>Un multiple dont moins de trois pairs sont calculables n’est pas servi.</p>
        </>
      }
    >
      {/* LA RÈGLE D'ABORD. Aucune couleur directionnelle : une capitalisation
          rapportée à une autre est une coordonnée, et une bande vide n'est ni
          bonne ni mauvaise nouvelle. */}
      {p.selection.shown && (
        <div className="mb-3 rounded-btn border border-border bg-bg-hover px-3 py-2 space-y-1">
          <p className="text-xs text-text-primary leading-relaxed">{p.selection.headline}</p>
          {p.selection.criterionText && (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              Règle appliquée : {p.selection.criterionText}.
            </p>
          )}
          {p.selection.lines.map((line) => (
            <p key={line} className="text-xxs text-text-tertiary leading-relaxed">
              {line}
            </p>
          ))}
        </div>
      )}

      <div className="text-xxs text-text-tertiary mb-3">
        {p.requested.length} pair(s) interrogé(s), {p.comparable.length} comparable(s) :{' '}
        <span className="font-mono">{p.comparable.join(', ') || '—'}</span>
        {p.notComparable.length > 0 && (
          <div className="mt-1">
            {p.notComparable.length} pair{p.notComparable.length > 1 ? 's' : ''} sans aucun multiple, hors
            des médianes :
            <ul>
              {p.notComparable.map((peer) => (
                <li key={peer.symbol}>
                  <span className="font-mono">{peer.symbol}</span> : {peer.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <section data-basis="exercice">
        {p.ttm && (
          <h4 className="text-xs font-semibold text-text-primary mb-1">
            Dernier exercice clos de chacun
          </h4>
        )}
        <PeerTable rows={p.multiples} />
      </section>

      {/* F154 : la même comparaison sur les douze derniers mois déposés, émetteur et
          pairs sur la même base. Jamais mêlée à celle de l'exercice : les deux
          médianes ne portent pas toujours sur la même liste de pairs. */}
      {p.ttm && (
        <section data-basis="douze-mois" className="mt-4">
          <h4 className="text-xs font-semibold text-text-primary">Douze derniers mois déposés</h4>
          <p className="text-xxs text-text-tertiary mb-1 leading-relaxed">
            {trailingWindowText(p.ttm)} Le P/B n’a pas de version sur douze mois : il est dans le
            tableau du dernier exercice.
          </p>
          <PeerTable rows={p.ttm.multiples} />
          {p.ttm.anyLeftOut && (
            <p className="text-xxs text-text-tertiary mt-1 leading-relaxed">
              Un pair dont les douze mois ne sont pas prouvés sort de la médiane : il n’est jamais
              remplacé par son exercice.
            </p>
          )}
          {p.ttm.earnings && <PeerEarnings earnings={p.ttm.earnings} />}
        </section>
      )}

      {p.marketCapChecks && (
        <div data-testid="ecart-capitalisation-pairs" className="mt-3 text-xxs text-text-tertiary">
          <p>
            Les multiples ci-dessus sont calculés sur la valeur en bourse retenue ici. La voici
            divisée par celle de la cotation, au même cours :
          </p>
          <ul className="flex flex-wrap gap-x-4">
            {p.marketCapChecks.map((c) => (
              <li key={c.label}>
                <span className="font-mono">{c.label}</span> : {c.ratioText ?? c.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </RiskCard>
  );
}

/**
 * Le secteur. TROIS MÉTRIQUES SANS PRIX, et c'est l'index SEC qui l'impose :
 * `frames` ne porte aucun cours, donc un percentile sectoriel de P/E
 * demanderait une capitalisation pour ~6 000 sociétés. `n` se lit avant le
 * percentile — un cadre annuel se remplit pendant un an.
 */
export function SectorBlock({ view }) {
  const s = view.sector;
  return (
    <RiskCard
      title={`Percentiles sectoriels${s.name ? ` — ${s.name}` : ''}`}
      subtitle="Trois métriques sans cours, tirées de l’index `frames` de la SEC"
      source="SEC EDGAR `frames` — calcul FinTerminal"
      footer={
        <>
          {view.definitions?.percentile && <p>Percentile : {view.definitions.percentile}.</p>}
          <p>
            L’index `frames` ne porte aucun cours : aucun percentile sectoriel de multiple n’est donc
            servi. Il ne porte pas non plus de code sectoriel ; le rattachement passe par l’univers,
            et une partie des sociétés reste sans secteur.
          </p>
          {s.issuersInFrames !== null && (
            <p>
              Cadre {s.periodAnnual ?? '—'} / {s.periodInstant ?? '—'} :{' '}
              {formatNumber(s.issuersInFrames, 0)} sociétés dans l’index,{' '}
              {formatNumber(s.issuersWithSector, 0)} rattachées à un secteur.
            </p>
          )}
        </>
      }
    >
      {s.metrics.length === 0 ? (
        <div className="space-y-1">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            {s.statusText ?? '—'}
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            {s.reason ?? 'Aucun percentile sectoriel servi pour cet émetteur.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[520px]">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pr-3">
                  Métrique
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Émetteur
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Q1
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Médiane
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Q3
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 pl-3">
                  Percentile (n)
                </th>
              </tr>
            </thead>
            <tbody>
              {s.metrics.map((m) => (
                <tr key={m.key} className="border-b border-border last:border-b-0 align-top">
                  <td className="py-2 pr-3">
                    <div className="text-xs text-text-primary">{m.label}</div>
                    {m.definition && (
                      <div className="text-xxs text-text-tertiary">{m.definition}</div>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-primary">
                    {m.valueText}
                  </td>
                  <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-secondary">
                    {m.q1Text}
                  </td>
                  <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-primary">
                    {m.medianText}
                  </td>
                  <td className="py-2 px-3 text-right text-xs font-mono font-tabular text-text-secondary">
                    {m.q3Text}
                  </td>
                  <td className="py-2 pl-3 text-right">
                    <span
                      className={`text-xs font-mono font-tabular ${
                        m.shown ? 'text-text-primary' : 'text-text-tertiary'
                      }`}
                    >
                      {m.percentileText}
                    </span>
                    <span className="block text-xxs text-text-tertiary font-mono font-tabular">
                      n = {m.nText}
                    </span>
                    {m.reason && (
                      <span className="block text-xxs text-text-tertiary font-sans leading-snug">
                        {m.reason}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </RiskCard>
  );
}
