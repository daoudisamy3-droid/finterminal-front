import { Suspense, lazy, useMemo } from 'react';

import { DataUnavailable, LoadingSkeleton } from '../ui';
import ChartErrorBoundary from '../charts/ChartErrorBoundary';
import { useThemeColors } from '../../theme/useThemeColors';
import { formatNumber } from '../../utils/format';

// Porté du labo (lot 3, vague 2, tâche 5 ; commits 65c5861, 25eccf3, df9d467).
// ECharts n'est chargé qu'à l'affichage de la matrice : son module vit dans un
// chunk à part, que ni l'entrée ni la page Portefeuille ne portent.
const EChart = lazy(() => import('../charts/EChart'));

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Coupures d'AFFICHAGE à **0,25 et 0,50** : les seuils usuels faible / modérée /
 * forte d'une corrélation, appliqués de chaque côté de zéro. Elles découpent la
 * légende (visualMap par paliers) ; le chiffre imprimé reste ρ tel que servi par
 * l'API.
 *
 * Mesuré sur le portefeuille réel (ρ de 0,00 à 0,32), un seul palier sur [0, 1)
 * aurait rendu les six cases de la même teinte : une heatmap plate est un
 * graphique qui ment par omission.
 *
 * Teintes : info (négatif) et premium (positif) — jamais vert ni rouge, qui sont
 * réservés aux variations de prix et qu'une corrélation n'est pas. Le neutre est
 * bgHover ; chaque palier mélange le neutre et la teinte à 35 / 65 / 100 %.
 */
const LEVELS = [{ share: 0.35 }, { share: 0.65 }, { share: 1 }];
const WEAK_CUT = 0.25;
const STRONG_CUT = 0.5;

function levelIndex(value) {
  const magnitude = Math.abs(value);
  if (magnitude >= STRONG_CUT) return 2;
  if (magnitude >= WEAK_CUT) return 1;
  return 0;
}

// Hexadécimal (#rgb, #rrggbb) ou rgb()/rgba() : le thème peut servir l'un ou l'autre.
function parseHex(color) {
  const text = String(color).trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const f = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/i.exec(text);
  return f ? [f[1], f[2], f[3]].map(Number) : null;
}

function toHex(rgb) {
  return '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/** Mélange `to` dans `from` à `share` (0 = from, 1 = to). Couleur non hexadécimale : `to` tel quel. */
function mix(from, to, share) {
  const a = parseHex(from);
  const b = parseHex(to);
  if (!a || !b) return to;
  return toHex(a.map((c, i) => c + (b[i] - c) * share));
}

function luminance(color) {
  const rgb = parseHex(color);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Texte lisible sur le fond donné : le plus contrasté de `a` et `b`. */
function readableOn(fill, a, b) {
  const lf = luminance(fill);
  const contrast = (c) => {
    const lc = luminance(c);
    return (Math.max(lf, lc) + 0.05) / (Math.min(lf, lc) + 0.05);
  };
  return contrast(a) >= contrast(b) ? a : b;
}

function sessionsForPair(pairwise, a, b) {
  if (!pairwise) return null;
  // Le back ne sert qu'un sens par paire ("RIO|AIXA", jamais "AIXA|RIO").
  return pairwise[`${a}|${b}`] ?? pairwise[`${b}|${a}`] ?? null;
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]);

function sessionsLabel(n) {
  return `${formatNumber(n, 0)} ${n > 1 ? 'séances communes' : 'séance commune'}`;
}

const toneOf = (colors) => (side, level) =>
  mix(colors.bgHover, side < 0 ? colors.info : colors.premium, level.share);

/**
 * Une pièce par palier et par signe. Bornes : |ρ| < 0,25, 0,25 ≤ |ρ| < 0,50,
 * |ρ| ≥ 0,50 ; zéro appartient au côté positif. Les MÊMES pièces pilotent la
 * couleur des cases (visualMap) et la légende HTML sous le graphique.
 */
export function buildPieces(colors) {
  const tone = toneOf(colors);
  return [
    { lte: -STRONG_CUT, label: 'forte négative', color: tone(-1, LEVELS[2]) },
    { gt: -STRONG_CUT, lte: -WEAK_CUT, label: 'modérée négative', color: tone(-1, LEVELS[1]) },
    { gt: -WEAK_CUT, lt: 0, label: 'faible négative', color: tone(-1, LEVELS[0]) },
    { gte: 0, lt: WEAK_CUT, label: 'faible positive', color: tone(1, LEVELS[0]) },
    { gte: WEAK_CUT, lt: STRONG_CUT, label: 'modérée positive', color: tone(1, LEVELS[1]) },
    { gte: STRONG_CUT, label: 'forte positive', color: tone(1, LEVELS[2]) },
  ];
}

export function buildOption(portfolio, colors) {
  const { tickers, correlation: matrix, pairwise_sessions: pairwise } = portfolio;
  const tone = toneOf(colors);
  const fillFor = (value) => tone(value < 0 ? -1 : 1, LEVELS[levelIndex(value)]);

  // UNE seule série heatmap : ECharts 6 lève « Heatmap must use with visualMap »
  // (HeatmapView, mode dev) pour toute série heatmap qu'aucun visualMap ne pilote,
  // et c'est ce qui faisait tomber le graphique sur son tableau au labo. La
  // diagonale et les cases nulles restent dans la série, avec un
  // `itemStyle.color` par case : le style par case (priorité 4500) l'emporte sur
  // visualMap (4000).
  const cells = [];
  tickers.forEach((rowTicker, i) => {
    tickers.forEach((colTicker, j) => {
      const base = { pair: [rowTicker, colTicker], isDiagonal: false, isNull: false };
      // La diagonale se repère par l'INDICE : le back sert 0,9999999999999999 et
      // 1,0000000000000002, un test sur la valeur en raterait trois sur quatre.
      if (i === j) {
        cells.push({
          ...base,
          isDiagonal: true,
          value: [j, i, 1],
          text: '1,00',
          itemStyle: { color: colors.bgHover },
          label: { color: colors.textTertiary },
        });
        return;
      }
      const value = matrix?.[i]?.[j] ?? null;
      const sessions = sessionsForPair(pairwise, rowTicker, colTicker);
      if (value === null) {
        // Aucune valeur : pas de teinte de palette, une case de fond de carte.
        // ECharts SAUTE toute case dont la valeur est NaN (HeatmapView : `isNaN`
        // → `continue`), donc une valeur null ne se dessine pas : la case porte
        // un 0 de substitution, jamais lu (sa couleur est imposée par case, et
        // `isNull` dit que ce 0 n'est pas une mesure).
        cells.push({
          ...base,
          isNull: true,
          value: [j, i, 0],
          text: '—',
          sessions,
          itemStyle: { color: colors.bgCard },
          label: { color: colors.textTertiary },
        });
        return;
      }
      cells.push({
        ...base,
        value: [j, i, value],
        text: formatNumber(value, 2),
        sessions,
        label: { color: readableOn(fillFor(value), colors.bg, colors.textPrimary) },
      });
    });
  });

  const cellStyle = { borderColor: colors.bgCard, borderWidth: 2 };
  const label = {
    show: true,
    fontFamily: SANS,
    fontSize: 12,
    formatter: (p) => p.data.text,
  };
  const axis = {
    type: 'category',
    data: tickers,
    splitArea: { show: false },
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: colors.textSecondary, fontSize: 11 },
  };

  return {
    animation: false,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: SANS, color: colors.textSecondary },
    grid: { top: 8, left: 8, right: 8, bottom: 8, containLabel: true },
    xAxis: { ...axis, position: 'top' },
    yAxis: { ...axis, inverse: true },
    visualMap: {
      type: 'piecewise',
      dimension: 2,
      seriesIndex: 0,
      // Légende MASQUÉE dans le canvas : mesuré dans Chromium (F4-e), ses six
      // pièces sur une ligne débordaient des deux côtés d'un cadre de 535 px
      // (« rte négative », « forte p »), et ECharts ne passe pas à la ligne. La
      // légende est rendue en HTML sous le graphique, depuis les mêmes pièces.
      show: false,
      // La légende ne filtre pas : un clic masquerait des cases sans le dire.
      selectedMode: false,
      pieces: buildPieces(colors),
    },
    tooltip: {
      trigger: 'item',
      backgroundColor: colors.bgCard,
      borderColor: colors.border,
      textStyle: { color: colors.textPrimary, fontFamily: SANS, fontSize: 12 },
      formatter: (p) => {
        const d = p?.data;
        if (!d?.pair || d.isDiagonal) return '';
        const head = `${escapeHtml(d.pair[0])} / ${escapeHtml(d.pair[1])}`;
        if (d.isNull) {
          return `${head}<br/>corrélation non servie`;
        }
        const rho = `ρ ${d.text}`;
        return d.sessions == null
          ? `${head}<br/>${rho}`
          : `${head}<br/>${rho} · ${sessionsLabel(d.sessions)}`;
      },
    },
    series: [
      { type: 'heatmap', data: cells, label, itemStyle: cellStyle, emphasis: { disabled: true } },
    ],
  };
}

const MODULE_LOAD_FAILURE = /dynamically imported module|ChunkLoadError|Failed to fetch/;

/** Message de repli : échec de chargement du module, ou erreur de rendu du graphique. */
export function chartFailureReason(error) {
  // On lit aussi la chaîne des `cause` : un chargeur qui ré-emballe l'échec
  // (Vitest le fait sur un mock en échec) garde le message d'origine en cause.
  const parts = [];
  for (let e = error, depth = 0; e && depth < 5; e = e.cause, depth += 1) {
    parts.push(e.name ?? '', e.message ?? '');
  }
  return MODULE_LOAD_FAILURE.test(parts.join(' '))
    ? 'Graphique indisponible (chargement du module échoué)'
    : "Graphique indisponible : il n'a pas pu être affiché. Les valeurs restent lisibles ci-dessous.";
}

/** Faux quand le portefeuille ne sert aucune matrice : l'appelant n'affiche alors aucun cadre. */
export function hasCorrelation(portfolio) {
  const tickers = portfolio?.tickers;
  return Boolean(tickers && portfolio?.correlation && tickers.length > 0);
}

export default function CorrelationMatrix({ portfolio, expanded = false }) {
  const colors = useThemeColors();
  const valid = hasCorrelation(portfolio);
  const option = useMemo(
    () => (valid && portfolio.tickers.length > 1 ? buildOption(portfolio, colors) : null),
    [valid, portfolio, colors]
  );
  const pieces = useMemo(() => buildPieces(colors), [colors]);

  if (!valid) return null;

  const tickers = portfolio.tickers;
  if (tickers.length === 1) {
    return (
      <p className="text-xs text-text-secondary">
        Une seule ligne : pas de corrélation à montrer
      </p>
    );
  }

  const matrix = portfolio.correlation;
  const table = (hidden) => (
    <table className={hidden ? 'sr-only' : 'w-full text-xs font-mono font-tabular mt-2'}>
      <caption>Matrice de corrélation, valeurs servies</caption>
      <thead>
        <tr>
          <th scope="col">Ligne</th>
          {tickers.map((t) => (
            <th key={t} scope="col">
              {t}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {tickers.map((rowTicker, i) => (
          <tr key={rowTicker}>
            <th scope="row">{rowTicker}</th>
            {tickers.map((colTicker, j) => (
              <td key={colTicker}>
                {i === j ? '1,00' : formatNumber(matrix?.[i]?.[j] ?? null, 2)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  const height = expanded ? '70vh' : Math.max(200, tickers.length * 44 + 24);
  return (
    <div>
      {/* Deux échecs, deux messages : le module du graphique ne se charge pas
          (hors ligne après un déploiement), ou il se charge et lève au rendu.
          Dans les deux cas le tableau des valeurs devient visible : les
          chiffres restent lisibles, le reste de la page vit. */}
      <ChartErrorBoundary
        fallback={(error) => (
          <>
            <DataUnavailable reason={chartFailureReason(error)} />
            {table(false)}
          </>
        )}
      >
        <Suspense fallback={<LoadingSkeleton className="h-60" />}>
          <EChart
            option={option}
            ariaLabel={`Matrice de corrélation de ${tickers.length} lignes`}
            height={height}
          />
        </Suspense>
        {/* Légende des teintes : elle passe à la ligne, le canvas non. */}
        <ul aria-label="Légende des teintes" className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xxs text-text-secondary">
          {pieces.map((p) => (
            <li key={p.label} className="flex items-center gap-1">
              <span aria-hidden="true" className="inline-block w-3 h-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
              {p.label}
            </li>
          ))}
          <li className="text-text-tertiary">paliers à 0,25 et 0,50 ; chiffre affiché : ρ tel que servi</li>
        </ul>
        {/* Mêmes valeurs que le graphique, pour les lecteurs d'écran. */}
        {table(true)}
      </ChartErrorBoundary>
    </div>
  );
}
