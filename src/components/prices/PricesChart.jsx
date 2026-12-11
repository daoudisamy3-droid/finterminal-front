import { useEffect, useRef, useState, useMemo } from 'react';
// lightweight-charts v5 (F4-b) : une série s'ajoute par `addSeries(Type, …)`.
import {
  AreaSeries,
  CandlestickSeries,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
} from 'lightweight-charts';
import { useTickerOHLCV } from '../../hooks/useTickerOHLCV';
import { useTickerTechnicals } from '../../hooks/useTickerTechnicals';
import { LoadingSkeleton, DataUnavailable, TimeframeToggle } from '../ui';
// Les courbes (moyennes, Bollinger, RSI, MACD) sont LUES dans `/technicals`
// (back #334), calculées sur toute l'histoire, et seulement COUPÉES ici à la
// fenêtre affichée : calculées sur la fenêtre, la même séance changeait de RSI
// selon le bouton (Phase 0 R32-0, six titres sur six).
import { chartNotes, seriesLine, technicalsView } from '../../utils/technicals';
// Profil de volume (F15) : estimé ici sur les bougies servies, sa méthode et
// ses écarts sont dits sous le graphique.
import { useTickerOHLCVEnvelope } from '../../hooks/useTickerOHLCV';
import {
  partialDay,
  pocText,
  profileBars,
  profileNotes,
  volumeProfile,
} from '../../utils/volumeProfile';
import { PROFILE_LABELS } from './volumeProfileLabels';
// Bougies de 1 h et 4 h (F2-h) : granularité lue dans l'adresse (`?bougie=`),
// cours bruts à l'heure de la place, indicateurs quotidiens masqués.
import { useSearchParams } from 'react-router-dom';
import { useTickerOHLCVIntraday } from '../../hooks/useTickerOHLCV';
import {
  CANDLE_INTERVALS,
  DEFAULT_INTRADAY_WINDOW,
  INTRADAY_PERIOD,
  INTRADAY_WINDOWS,
  intervalFromParam,
  intervalOf,
  intradayView,
} from '../../utils/ohlcvIntraday';
import { INTRADAY_LABELS } from './intradayLabels';
// Bougies d'une semaine et d'un mois (F95) : même sélecteur, même requête.
import { DEFAULT_LONG_WINDOW, LONG_WINDOWS, longView } from '../../utils/ohlcvLong';
import { LONG_LABELS } from './longLabels';
import FxClosesNote, { FxClosesText } from './FxClosesNote';
import { useThemeColors, withAlpha } from '../../theme/useThemeColors';
import { truncatedDetail } from '../../utils/truncatedHistory';
// Séance de la veille complétée par la cotation de clôture, ou vide (F109).
import { closingQuoteNote } from '../../utils/ohlcvVeille';

const TIMEFRAMES = ['1M', '3M', '1A', '5A', 'MAX'];

const TIMEFRAME_DAYS = {
  '1M': 30,
  '3M': 90,
  '1A': 365,
  '5A': 365 * 5,
  MAX: Infinity,
};

const CHART_TYPES = [
  { value: 'candle', label: 'Bougies' },
  { value: 'line', label: 'Ligne' },
  { value: 'area', label: 'Aire' },
];

const OVERLAYS = [
  { value: 'ma50', label: 'MA50' },
  { value: 'ma200', label: 'MA200' },
  { value: 'bollinger', label: 'Bollinger' },
  { value: 'vprofile', label: PROFILE_LABELS.toggle },
];

const INDICATORS = [
  { value: 'volume', label: 'Volume' },
  { value: 'rsi', label: 'RSI' },
  { value: 'macd', label: 'MACD' },
];

// Couleurs lues dans le thème (F3-b), jamais en dur : le même graphique se lit
// sur le fond sombre et sur le fond clair.
function paletteOf(c) {
  return {
    textTertiary: c.textTertiary,
    textSecondary: c.textSecondary,
    grid: c.border,
    positive: c.positive,
    negative: c.negative,
    ma50: c.warning,
    ma200: c.info,
    bbUpper: c.premium,
    bbLower: c.premium,
    tooltipBg: c.bgCard,
    // Barre en cours (intraday) : grisée, ni hausse ni baisse tant qu'elle bouge.
    partial: c.textSecondary,
  };
}

const EMPTY = [];

// Clôture absente (F95) : un point sans valeur, la place reste vide.
const closePoint = (d) => (d.close === null ? { time: d.time } : { time: d.time, value: d.close });

const BASE_CHART_OPTIONS = {
  layout: {
    background: { color: 'transparent' },
    fontSize: 10,
    fontFamily: "'JetBrains Mono', monospace",
    // Mention TradingView sur chaque panneau : la licence de la bibliothèque
    // la demande.
    attributionLogo: true,
  },
  grid: {
    vertLines: { style: LineStyle.Solid },
    horzLines: { style: LineStyle.Solid },
  },
  rightPriceScale: {
    borderColor: 'transparent',
  },
  timeScale: {
    borderColor: 'transparent',
    timeVisible: false,
    secondsVisible: false,
  },
};

// Options de couleur d'un panneau, appliquées à sa création puis à chaque
// changement de thème (sans recréer le graphique ni relire ses données).
function themeOptions(p) {
  return {
    layout: { textColor: p.textTertiary },
    grid: { vertLines: { color: p.grid }, horzLines: { color: p.grid } },
    rightPriceScale: { textColor: p.textTertiary },
    crosshair: {
      vertLine: { color: p.textTertiary, labelBackgroundColor: p.tooltipBg },
      horzLine: { color: p.textTertiary, labelBackgroundColor: p.tooltipBg },
    },
  };
}

// Bougies nommées une à une, repliées : jusqu'à 35 sur AIXA.DE en mois.
function CandleList({ lines, label }) {
  if (lines.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer">
        {lines.length} bougie{lines.length > 1 ? 's' : ''} {label}
      </summary>
      <ul className="pl-4 font-mono font-tabular">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </details>
  );
}

export default function PricesChart({ symbol }) {
  const [timeframe, setTimeframe] = useState('1A');
  const [chartType, setChartType] = useState('candle');
  const [activeOverlays, setActiveOverlays] = useState(new Set(['ma50', 'vprofile']));
  const [profileGeom, setProfileGeom] = useState({ bars: [], plotWidth: 0 });
  const [activeIndicators, setActiveIndicators] = useState(new Set(['volume']));
  const [intradayWindow, setIntradayWindow] = useState(DEFAULT_INTRADAY_WINDOW);
  const [longWindow, setLongWindow] = useState(DEFAULT_LONG_WINDOW);

  const [searchParams, setSearchParams] = useSearchParams();
  const intervalKey = intervalFromParam(searchParams.get('bougie'));
  const interval = intervalOf(intervalKey);
  const dailyOn = interval.timeframe === null;
  const intraday = interval.minutes !== null;
  const long = !dailyOn && !intraday;
  const intradayQuery = useTickerOHLCVIntraday(
    symbol,
    interval.timeframe,
    long ? interval.period : INTRADAY_PERIOD
  );
  const iview = useMemo(
    () => {
      if (intraday) return intradayView(intradayQuery.data, { intervalKey, windowKey: intradayWindow });
      if (long) return longView(intradayQuery.data, { intervalKey, windowKey: longWindow[intervalKey] });
      return null;
    },
    [intraday, long, intradayQuery.data, intervalKey, intradayWindow, longWindow]
  );
  const chooseInterval = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key === '1j') next.delete('bougie');
    else next.set('bougie', key);
    setSearchParams(next, { replace: true });
  };

  const mainContainerRef = useRef(null);
  const volumeContainerRef = useRef(null);
  const rsiContainerRef = useRef(null);
  const macdContainerRef = useRef(null);

  const chartsRef = useRef({});
  const seriesRef = useRef({});
  const themeColors = useThemeColors();
  const COLORS = useMemo(() => paletteOf(themeColors), [themeColors]);
  // Les graphiques se créent dans des effets qui ne dépendent pas du thème :
  // ils lisent les couleurs du moment par ce ref.
  const colorsRef = useRef(COLORS);
  colorsRef.current = COLORS;

  const { data: ohlcv, isLoading, isError, error } = useTickerOHLCV(symbol);
  const techQuery = useTickerTechnicals(symbol);
  const tech = useMemo(
    () =>
      technicalsView(techQuery.data, {
        isLoading: techQuery.isLoading,
        isError: techQuery.isError,
        error: techQuery.error,
      }),
    [techQuery.data, techQuery.isLoading, techQuery.isError, techQuery.error]
  );

  const filteredData = useMemo(() => {
    if (!ohlcv || ohlcv.length === 0) return [];
    if (timeframe === 'MAX') return ohlcv;
    const days = TIMEFRAME_DAYS[timeframe];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return ohlcv.filter((row) => new Date(row.date) >= cutoff);
  }, [ohlcv, timeframe]);

  const dailyChartData = useMemo(() => {
    return filteredData
      .map((row) => {
        const dateStr =
          typeof row.date === 'string'
            ? row.date.slice(0, 10)
            : new Date(row.date).toISOString().slice(0, 10);
        return {
          time: dateStr,
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
          volume: row.volume,
        };
      })
      .filter(
        (p) => p.close !== null && p.close !== undefined && !isNaN(p.close)
      );
  }, [filteredData]);

  // En intraday, `time` est l'heure murale de la place posée en UTC (secondes) :
  // l'axe l'affiche telle quelle, aucune conversion de fuseau.
  const chartData = dailyOn
    ? dailyChartData
    : iview?.state === 'ok'
      ? iview.candles
      : EMPTY;
  const rsiOn = activeIndicators.has('rsi') && dailyOn;
  const macdOn = activeIndicators.has('macd') && dailyOn;
  const profileOn = activeOverlays.has('vprofile') && dailyOn;

  // Même requête que les bougies, lue avec son enveloppe : séance en cours et
  // règle d'ajustement des prix.
  const { data: ohlcvEnvelope } = useTickerOHLCVEnvelope(symbol);
  const veilleNote = closingQuoteNote(ohlcvEnvelope);
  const profile = useMemo(
    () => volumeProfile(filteredData, { partial: partialDay(ohlcvEnvelope) }),
    [filteredData, ohlcvEnvelope]
  );

  // Première séance de la fenêtre : les séries servies y sont coupées.
  const firstTime = chartData.length > 0 ? chartData[0].time : null;

  // Mount main chart once
  useEffect(() => {
    if (!mainContainerRef.current) return;

    const chart = createChart(mainContainerRef.current, {
      ...BASE_CHART_OPTIONS,
      width: mainContainerRef.current.clientWidth,
      height: mainContainerRef.current.clientHeight,
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { width: 1, style: LineStyle.Dashed },
        horzLine: { width: 1, style: LineStyle.Dashed },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        mouseWheel: true,
        pinch: true,
        axisPressedMouseMove: {
          time: true,
          price: false,
        },
      },
    });

    chart.applyOptions(themeOptions(colorsRef.current));
    chartsRef.current.main = chart;

    requestAnimationFrame(() => {
      const container = mainContainerRef.current;
      if (container && chartsRef.current.main) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0) {
          chartsRef.current.main.resize(w, h);
          chartsRef.current.main.timeScale().fitContent();
        }
      }
    });

    return () => {
      Object.values(chartsRef.current).forEach((c) => c?.remove?.());
      chartsRef.current = {};
      seriesRef.current = {};
    };
  }, []);

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
      const refMap = {
        main: mainContainerRef,
        volume: volumeContainerRef,
        rsi: rsiContainerRef,
        macd: macdContainerRef,
      };
      Object.entries(chartsRef.current).forEach(([key, chart]) => {
        const container = refMap[key]?.current;
        if (container && chart) {
          chart.applyOptions({
            width: container.clientWidth,
            height: container.clientHeight,
          });
        }
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Synchronize time scales between all active charts
  useEffect(() => {
    const charts = Object.values(chartsRef.current).filter(Boolean);
    if (charts.length < 2) return;
    const syncHandlers = charts.map((chart) => {
      const handler = (range) => {
        // Un panneau vidé (bougies 1 h en chargement) annonce une plage nulle ;
        // la v5 la refuse (`range.from` lu sans garde) et la page tombait en
        // passant de 1J à 1H, mesuré dans Chromium le 2026-11-24.
        if (range === null) return;
        // Panneaux VIVANTS, relus à chaque fois : RSI et MACD sont retirés après
        // cet effet en quittant le jour, et déplacer un panneau retiré lève
        // « Object is disposed » (Chromium, 2026-12-07, de 1J à Semaine).
        Object.values(chartsRef.current).forEach((other) => {
          if (other !== chart) other.timeScale().setVisibleLogicalRange(range);
        });
      };
      chart.timeScale().subscribeVisibleLogicalRangeChange(handler);
      return { chart, handler };
    });
    return () => {
      syncHandlers.forEach(({ chart, handler }) =>
        chart.timeScale().unsubscribeVisibleLogicalRangeChange(handler)
      );
    };
  }, [activeIndicators, dailyOn]);

  // Heure sur l'axe en intraday seulement.
  useEffect(() => {
    Object.values(chartsRef.current).forEach((c) =>
      c?.applyOptions?.({ timeScale: { timeVisible: intraday } })
    );
  }, [intraday, activeIndicators]);

  // Main series (candle/line/area)
  useEffect(() => {
    const chart = chartsRef.current.main;
    if (!chart) return;

    if (seriesRef.current.main) {
      chart.removeSeries(seriesRef.current.main);
      delete seriesRef.current.main;
    }
    // Rien à tracer (barres intraday en chargement, absentes ou en panne) :
    // l'ancienne série est retirée plutôt que laissée sous une autre granularité.
    if (chartData.length === 0) return;

    let series;
    if (chartType === 'candle') {
      series = chart.addSeries(CandlestickSeries, {
        upColor: COLORS.positive,
        downColor: COLORS.negative,
        borderUpColor: COLORS.positive,
        borderDownColor: COLORS.negative,
        wickUpColor: COLORS.positive,
        wickDownColor: COLORS.negative,
      });
      // La barre en cours est grisée : ni hausse ni baisse tant qu'elle bouge.
      series.setData(
        chartData.map(({ partial, gap, ...d }) =>
          gap ? { time: d.time }
            : partial
              ? { ...d, color: COLORS.partial, borderColor: COLORS.partial, wickColor: COLORS.partial }
              : d
        )
      );
    } else if (chartType === 'line') {
      series = chart.addSeries(LineSeries, {
        color: COLORS.positive,
        lineWidth: 2,
      });
      series.setData(chartData.map(closePoint));
    } else {
      series = chart.addSeries(AreaSeries, {
        lineColor: COLORS.positive,
        lineWidth: 2,
        topColor: withAlpha(COLORS.positive, '40'),
        bottomColor: withAlpha(COLORS.positive, '00'),
      });
      series.setData(chartData.map(closePoint));
    }
    seriesRef.current.main = series;
    chart.timeScale().fitContent();
    // `fitContent` s'arrête à la dernière bougie TRACÉE : sans prix, la dernière
    // perdait sa place et le volume se décalait d'un cran.
    if (chartData[chartData.length - 1].gap) {
      chart.timeScale().setVisibleLogicalRange({ from: -0.5, to: chartData.length - 0.5 });
    }
  }, [chartData, chartType, COLORS]);

  // Profil de volume : barres posées par-dessus le tracé, alignées sur
  // l'échelle de prix de la série principale. L'échelle bouge au défilement
  // et au zoom (mise à l'échelle automatique) : la géométrie suit, le profil
  // lui-même reste celui de la fenêtre choisie.
  useEffect(() => {
    const chart = chartsRef.current.main;
    if (!chart || !seriesRef.current.main || !profileOn) {
      setProfileGeom({ bars: [], plotWidth: 0 });
      return undefined;
    }
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const series = seriesRef.current.main;
        if (!series || !chartsRef.current.main) return;
        const plotWidth = chart.timeScale().width();
        setProfileGeom({
          bars: profileBars(profile, (p) => series.priceToCoordinate(p), plotWidth),
          plotWidth,
        });
      });
    };
    update();
    chart.timeScale().subscribeVisibleLogicalRangeChange(update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(update);
      window.removeEventListener('resize', update);
    };
  }, [profile, chartData, chartType, profileOn]);

  // Overlays (MA50, MA200, Bollinger) — séries QUOTIDIENNES de `/technicals`,
  // jamais posées sur des bougies d'une autre granularité.
  useEffect(() => {
    const chart = chartsRef.current.main;
    if (!chart) return;

    ['ma50', 'ma200', 'bbUpper', 'bbLower'].forEach((key) => {
      if (seriesRef.current[key]) {
        chart.removeSeries(seriesRef.current[key]);
        delete seriesRef.current[key];
      }
    });
    if (chartData.length === 0 || !dailyOn) return;

    if (activeOverlays.has('ma50')) {
      const s = chart.addSeries(LineSeries, {
        color: COLORS.ma50,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(seriesLine(tech, 'sma_50', firstTime));
      seriesRef.current.ma50 = s;
    }
    if (activeOverlays.has('ma200')) {
      const s = chart.addSeries(LineSeries, {
        color: COLORS.ma200,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(seriesLine(tech, 'sma_200', firstTime));
      seriesRef.current.ma200 = s;
    }
    if (activeOverlays.has('bollinger')) {
      // Deux bandes servies ; la ligne médiane (SMA 20) ne l'est pas, elle
      // n'est donc plus tracée plutôt que recalculée ici.
      const upper = seriesLine(tech, 'bb_upper', firstTime);
      const lower = seriesLine(tech, 'bb_lower', firstTime);
      const sUp = chart.addSeries(LineSeries, {
        color: COLORS.bbUpper,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      sUp.setData(upper);
      seriesRef.current.bbUpper = sUp;
      const sLow = chart.addSeries(LineSeries, {
        color: COLORS.bbLower,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      sLow.setData(lower);
      seriesRef.current.bbLower = sLow;
    }
  }, [chartData, activeOverlays, tech, firstTime, dailyOn, COLORS]);

  // Volume panel
  useEffect(() => {
    if (!activeIndicators.has('volume')) {
      if (chartsRef.current.volume) {
        chartsRef.current.volume.remove();
        delete chartsRef.current.volume;
        delete seriesRef.current.volume;
      }
      return;
    }
    if (!volumeContainerRef.current) return;

    const volumeData = chartData.map((d) => ({
      time: d.time,
      value: d.volume,
      color: withAlpha(
        d.partial || d.gap ? COLORS.partial : d.close >= d.open ? COLORS.positive : COLORS.negative,
        '60'
      ),
    }));

    if (chartsRef.current.volume) {
      seriesRef.current.volume?.setData(volumeData);
      // Recadré comme le graphique principal : synchronisé, il lui imposait son
      // ancien zoom (EOG, 10 ans de semaines demandés, 2022 à 2026 affichés).
      chartsRef.current.volume.timeScale().fitContent();
      return;
    }
    const chart = createChart(volumeContainerRef.current, {
      ...BASE_CHART_OPTIONS,
      timeScale: { ...BASE_CHART_OPTIONS.timeScale, timeVisible: intraday },
      width: volumeContainerRef.current.clientWidth,
      height: volumeContainerRef.current.clientHeight,
    });
    chart.applyOptions(themeOptions(colorsRef.current));
    const series = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
    });
    series.setData(volumeData);
    chart.timeScale().fitContent();
    chartsRef.current.volume = chart;
    seriesRef.current.volume = series;
  }, [activeIndicators, chartData, intraday, COLORS]);

  // RSI panel (quotidien : masqué en intraday)
  useEffect(() => {
    if (!rsiOn) {
      if (chartsRef.current.rsi) {
        chartsRef.current.rsi.remove();
        delete chartsRef.current.rsi;
        delete seriesRef.current.rsi;
        delete seriesRef.current.rsiHigh;
        delete seriesRef.current.rsiLow;
      }
      return;
    }
    if (!rsiContainerRef.current) return;

    const rsiData = seriesLine(tech, 'rsi_14', firstTime);

    if (chartsRef.current.rsi) {
      seriesRef.current.rsi?.setData(rsiData);
      return;
    }
    const chart = createChart(rsiContainerRef.current, {
      ...BASE_CHART_OPTIONS,
      width: rsiContainerRef.current.clientWidth,
      height: rsiContainerRef.current.clientHeight,
    });
    const pal = colorsRef.current;
    chart.applyOptions(themeOptions(pal));
    const series = chart.addSeries(LineSeries, {
      color: pal.ma200,
      lineWidth: 1.5,
    });
    series.setData(rsiData);
    const rsiHigh = series.createPriceLine({
      price: 70,
      color: pal.negative,
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
    });
    const rsiLow = series.createPriceLine({
      price: 30,
      color: pal.positive,
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
    });
    chartsRef.current.rsi = chart;
    seriesRef.current.rsi = series;
    seriesRef.current.rsiHigh = rsiHigh;
    seriesRef.current.rsiLow = rsiLow;
  }, [rsiOn, chartData, tech, firstTime]);

  // MACD panel (quotidien : masqué en intraday)
  useEffect(() => {
    if (!macdOn) {
      if (chartsRef.current.macd) {
        chartsRef.current.macd.remove();
        delete chartsRef.current.macd;
        delete seriesRef.current.macdLine;
        delete seriesRef.current.macdSignal;
        delete seriesRef.current.macdHist;
      }
      return;
    }
    if (!macdContainerRef.current) return;

    const macdLine = seriesLine(tech, 'macd', firstTime);
    const signalLine = seriesLine(tech, 'macd_signal', firstTime);
    // Barres d'une seule teinte : l'histogramme est un écart, pas un jugement.
    const histogram = seriesLine(tech, 'macd_hist', firstTime).map((p) => ({
      ...p,
      color: COLORS.textTertiary,
    }));

    if (chartsRef.current.macd) {
      seriesRef.current.macdLine?.setData(macdLine);
      seriesRef.current.macdSignal?.setData(signalLine);
      seriesRef.current.macdHist?.setData(histogram);
      return;
    }
    const chart = createChart(macdContainerRef.current, {
      ...BASE_CHART_OPTIONS,
      width: macdContainerRef.current.clientWidth,
      height: macdContainerRef.current.clientHeight,
    });
    chart.applyOptions(themeOptions(COLORS));
    const histSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'price', precision: 2 },
    });
    histSeries.setData(histogram);
    const macdSeries = chart.addSeries(LineSeries, {
      color: COLORS.ma50,
      lineWidth: 1.5,
    });
    macdSeries.setData(macdLine);
    const signalSeries = chart.addSeries(LineSeries, {
      color: COLORS.ma200,
      lineWidth: 1.5,
    });
    signalSeries.setData(signalLine);
    chartsRef.current.macd = chart;
    seriesRef.current.macdLine = macdSeries;
    seriesRef.current.macdSignal = signalSeries;
    seriesRef.current.macdHist = histSeries;
    // L'histogramme porte sa teinte point par point : le thème change, ses
    // données sont réécrites avec la nouvelle (branche du dessus).
  }, [macdOn, chartData, tech, firstTime, COLORS]);

  // Troisième effet (F3-b) : le thème change, chaque panneau garde sa création
  // et ses données ; ses couleurs et celles des séries qui ne sont pas
  // recréées sont réappliquées.
  useEffect(() => {
    Object.values(chartsRef.current).forEach((c) => c?.applyOptions?.(themeOptions(COLORS)));
    const s = seriesRef.current;
    s.rsi?.applyOptions({ color: COLORS.ma200 });
    s.rsiHigh?.applyOptions({ color: COLORS.negative });
    s.rsiLow?.applyOptions({ color: COLORS.positive });
    s.macdLine?.applyOptions({ color: COLORS.ma50 });
    s.macdSignal?.applyOptions({ color: COLORS.ma200 });
  }, [COLORS]);

  const toggleOverlay = (val) => {
    setActiveOverlays((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  };

  const toggleIndicator = (val) => {
    setActiveIndicators((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  };

  // Le conteneur du graphique reste MONTÉ dans tous les états : le graphique
  // est créé une fois, au montage, et changer de granularité ne doit pas le
  // perdre. Chargement, panne et absence se posent PAR-DESSUS le tracé vide.
  let overlay = null;
  if (!dailyOn) {
    if (intradayQuery.isLoading) overlay = { kind: 'loading' };
    // En semaine et en mois, un titre inconnu répond 404 : une absence, pas une panne.
    else if (long && intradayQuery.error?.response?.status === 404)
      overlay = { kind: 'error', reason: INTRADAY_LABELS.none };
    else if (intradayQuery.isError)
      overlay = { kind: 'error', reason: truncatedDetail(intradayQuery.error) ?? INTRADAY_LABELS.error };
    else if (iview?.state === 'none') overlay = { kind: 'error', reason: INTRADAY_LABELS.none };
    else if (iview?.state === 'empty') overlay = { kind: 'error', reason: INTRADAY_LABELS.emptyWindow };
  } else if (isLoading) {
    overlay = { kind: 'loading' };
  } else if (isError || chartData.length === 0) {
    overlay = { kind: 'error', reason: truncatedDetail(error) ?? 'Aucune donnée OHLCV disponible' };
  }

  // Les bougies restent si les indicateurs tombent : la panne est dite à part.
  // Hors quotidien les indicateurs sont masqués : leurs notes aussi. Historique
  // amputé : la phrase est déjà à la place des bougies, pas deux fois.
  const techNotes = dailyOn && truncatedDetail(error) === null ? chartNotes(tech, firstTime) : [];
  const windowOptions = INTRADAY_WINDOWS.map((w) => w.label);
  const windowLabel =
    (INTRADAY_WINDOWS.find((w) => w.key === intradayWindow) ?? INTRADAY_WINDOWS[1]).label;

  const mainHeight = 360;
  const subHeight = 100;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4 flex-wrap shrink-0">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1" role="group" aria-label={INTRADAY_LABELS.candle}>
            <span className="text-xxs uppercase tracking-wider text-text-tertiary mr-2">
              {INTRADAY_LABELS.candle}
            </span>
            {CANDLE_INTERVALS.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={intervalKey === c.key}
                onClick={() => chooseInterval(c.key)}
                className={`px-3 py-1.5 rounded-btn text-xs font-medium transition-colors ${
                  intervalKey === c.key
                    ? 'bg-bg-hover text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-xxs uppercase tracking-wider text-text-tertiary mr-2">
              Type
            </span>
            {CHART_TYPES.map((t) => (
              <button
                key={t.value}
                onClick={() => setChartType(t.value)}
                className={`px-3 py-1.5 rounded-btn text-xs font-medium transition-colors ${
                  chartType === t.value
                    ? 'bg-bg-hover text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {dailyOn && (
          <div className="flex items-center gap-1">
            <span className="text-xxs uppercase tracking-wider text-text-tertiary mr-2">
              Overlays
            </span>
            {OVERLAYS.map((o) => (
              <button
                key={o.value}
                onClick={() => toggleOverlay(o.value)}
                className={`px-3 py-1.5 rounded-btn text-xs font-medium transition-colors ${
                  activeOverlays.has(o.value)
                    ? 'bg-bg-hover text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          )}
          <div className="flex items-center gap-1">
            <span className="text-xxs uppercase tracking-wider text-text-tertiary mr-2">
              Indicateurs
            </span>
            {INDICATORS.filter((ind) => dailyOn || ind.value === 'volume').map((ind) => (
              <button
                key={ind.value}
                onClick={() => toggleIndicator(ind.value)}
                className={`px-3 py-1.5 rounded-btn text-xs font-medium transition-colors ${
                  activeIndicators.has(ind.value)
                    ? 'bg-bg-hover text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {ind.label}
              </button>
            ))}
          </div>
        </div>
        {intraday ? (
          <TimeframeToggle
            options={windowOptions}
            value={windowLabel}
            onChange={(label) =>
              setIntradayWindow(
                (INTRADAY_WINDOWS.find((w) => w.label === label) ?? INTRADAY_WINDOWS[1]).key
              )
            }
          />
        ) : long ? (
          <TimeframeToggle
            options={LONG_WINDOWS[intervalKey].map((w) => w.label)}
            value={longWindow[intervalKey]}
            onChange={(label) => setLongWindow((prev) => ({ ...prev, [intervalKey]: label }))}
          />
        ) : (
          <TimeframeToggle
            options={TIMEFRAMES}
            value={timeframe}
            onChange={setTimeframe}
          />
        )}
      </div>

      {iview && (
        <div className="space-y-0.5 text-xxs text-text-tertiary">
          <div>{iview.masked}</div>
          {iview.notes.map((n) => (
            <div key={n}>{n}</div>
          ))}
          {long && <CandleList lines={iview.gaps} label={LONG_LABELS.gaps} />}
          {long && <CandleList lines={iview.corrections} label={LONG_LABELS.corrections} />}
        </div>
      )}

      {techNotes.length > 0 && (
        <div className="space-y-0.5 text-xxs text-text-tertiary">
          {techNotes.map((n) => (
            <div key={n}>{n}</div>
          ))}
        </div>
      )}

      <div className="relative w-full">
        <div
          ref={mainContainerRef}
          style={{ height: `${mainHeight}px` }}
          className="w-full"
        />
        {overlay && (
          <div className="absolute inset-0 flex items-center justify-center bg-bg-card">
            {overlay.kind === 'loading' ? (
              <LoadingSkeleton className="w-full h-full" />
            ) : (
              <DataUnavailable reason={overlay.reason} />
            )}
          </div>
        )}
        {profileOn && profileGeom.bars.length > 0 && (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {profileGeom.bars.map((b) => (
              <div
                key={b.low}
                style={{
                  position: 'absolute',
                  top: `${b.top}px`,
                  height: `${b.height}px`,
                  width: `${b.width}px`,
                  left: `${profileGeom.plotWidth - b.width}px`,
                  // Une seule teinte neutre ; la tranche au plus fort volume
                  // est seulement plus opaque.
                  background: withAlpha(COLORS.textSecondary, b.isPoc ? '59' : '2E'),
                }}
              />
            ))}
          </div>
        )}
      </div>

      {dailyOn && veilleNote && <div className="text-xxs text-text-tertiary">{veilleNote}</div>}

      {/* Paire de change (F79) : chaque granularité a sa phrase, sauf 1 h et 4 h. */}
      {dailyOn && <FxClosesNote symbol={symbol} />}
      {long && <FxClosesText body={intradayQuery.data} />}

      {profileOn && !overlay && (
        <div className="space-y-0.5 text-xxs text-text-tertiary">
          <div className="uppercase tracking-wider">{PROFILE_LABELS.title}</div>
          {profileNotes(profile, ohlcvEnvelope, timeframe).map((n) => (
            <div key={n}>{n}</div>
          ))}
          {pocText(profile) && (
            <div className="font-mono font-tabular text-text-secondary">{pocText(profile)}</div>
          )}
        </div>
      )}

      {activeIndicators.has('volume') && (
        <div className="border-t border-border pt-2">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            Volume
          </div>
          <div
            ref={volumeContainerRef}
            style={{ height: `${subHeight}px` }}
            className="w-full"
          />
        </div>
      )}
      {rsiOn && (
        <div className="border-t border-border pt-2">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            RSI 14
          </div>
          <div
            ref={rsiContainerRef}
            style={{ height: `${subHeight}px` }}
            className="w-full"
          />
        </div>
      )}
      {macdOn && (
        <div className="border-t border-border pt-2">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
            MACD (12, 26, 9)
          </div>
          <div
            ref={macdContainerRef}
            style={{ height: `${subHeight}px` }}
            className="w-full"
          />
        </div>
      )}
    </div>
  );
}
