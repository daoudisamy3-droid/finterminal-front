import { useEffect, useRef, useState, useMemo } from 'react';
import { createChart, LineStyle, CrosshairMode } from 'lightweight-charts';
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

const COLORS = {
  bg: 'transparent',
  textTertiary: '#5A6478',
  textSecondary: '#8B95A7',
  grid: '#1A1F2A',
  positive: '#00D395',
  negative: '#FF3B5C',
  ma50: '#FFB800',
  ma200: '#2D7FF9',
  bbUpper: '#8B5CF6',
  bbLower: '#8B5CF6',
  tooltipBg: '#131820',
};

const BASE_CHART_OPTIONS = {
  layout: {
    background: { color: 'transparent' },
    textColor: COLORS.textTertiary,
    fontSize: 10,
    fontFamily: "'JetBrains Mono', monospace",
  },
  grid: {
    vertLines: { color: COLORS.grid, style: LineStyle.Solid },
    horzLines: { color: COLORS.grid, style: LineStyle.Solid },
  },
  rightPriceScale: {
    borderColor: 'transparent',
    textColor: COLORS.textTertiary,
  },
  timeScale: {
    borderColor: 'transparent',
    timeVisible: false,
    secondsVisible: false,
  },
};

export default function PricesChart({ symbol }) {
  const [timeframe, setTimeframe] = useState('1A');
  const [chartType, setChartType] = useState('candle');
  const [activeOverlays, setActiveOverlays] = useState(new Set(['ma50', 'vprofile']));
  const [profileGeom, setProfileGeom] = useState({ bars: [], plotWidth: 0 });
  const [activeIndicators, setActiveIndicators] = useState(new Set(['volume']));

  const mainContainerRef = useRef(null);
  const volumeContainerRef = useRef(null);
  const rsiContainerRef = useRef(null);
  const macdContainerRef = useRef(null);

  const chartsRef = useRef({});
  const seriesRef = useRef({});

  const { data: ohlcv, isLoading, isError } = useTickerOHLCV(symbol);
  const techQuery = useTickerTechnicals(symbol);
  const tech = useMemo(
    () =>
      technicalsView(techQuery.data, {
        isLoading: techQuery.isLoading,
        isError: techQuery.isError,
      }),
    [techQuery.data, techQuery.isLoading, techQuery.isError]
  );

  const filteredData = useMemo(() => {
    if (!ohlcv || ohlcv.length === 0) return [];
    if (timeframe === 'MAX') return ohlcv;
    const days = TIMEFRAME_DAYS[timeframe];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return ohlcv.filter((row) => new Date(row.date) >= cutoff);
  }, [ohlcv, timeframe]);

  const chartData = useMemo(() => {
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

  // Même requête que les bougies, lue avec son enveloppe : séance en cours et
  // règle d'ajustement des prix.
  const { data: ohlcvEnvelope } = useTickerOHLCVEnvelope(symbol);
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
        vertLine: {
          color: COLORS.textTertiary,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: COLORS.tooltipBg,
        },
        horzLine: {
          color: COLORS.textTertiary,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: COLORS.tooltipBg,
        },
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
    const syncHandlers = charts.map((chart, i) => {
      const handler = (range) => {
        charts.forEach((other, j) => {
          if (i !== j) other.timeScale().setVisibleLogicalRange(range);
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
  }, [activeIndicators]);

  // Main series (candle/line/area)
  useEffect(() => {
    const chart = chartsRef.current.main;
    if (!chart || chartData.length === 0) return;

    if (seriesRef.current.main) {
      chart.removeSeries(seriesRef.current.main);
    }

    let series;
    if (chartType === 'candle') {
      series = chart.addCandlestickSeries({
        upColor: COLORS.positive,
        downColor: COLORS.negative,
        borderUpColor: COLORS.positive,
        borderDownColor: COLORS.negative,
        wickUpColor: COLORS.positive,
        wickDownColor: COLORS.negative,
      });
      series.setData(chartData);
    } else if (chartType === 'line') {
      series = chart.addLineSeries({
        color: COLORS.positive,
        lineWidth: 2,
      });
      series.setData(chartData.map((d) => ({ time: d.time, value: d.close })));
    } else {
      series = chart.addAreaSeries({
        lineColor: COLORS.positive,
        lineWidth: 2,
        topColor: COLORS.positive + '40',
        bottomColor: COLORS.positive + '00',
      });
      series.setData(chartData.map((d) => ({ time: d.time, value: d.close })));
    }
    seriesRef.current.main = series;
    chart.timeScale().fitContent();
  }, [chartData, chartType]);

  // Profil de volume : barres posées par-dessus le tracé, alignées sur
  // l'échelle de prix de la série principale. L'échelle bouge au défilement
  // et au zoom (mise à l'échelle automatique) : la géométrie suit, le profil
  // lui-même reste celui de la fenêtre choisie.
  useEffect(() => {
    const chart = chartsRef.current.main;
    if (!chart || !seriesRef.current.main || !activeOverlays.has('vprofile')) {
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
  }, [profile, chartData, chartType, activeOverlays]);

  // Overlays (MA50, MA200, Bollinger)
  useEffect(() => {
    const chart = chartsRef.current.main;
    if (!chart || chartData.length === 0) return;

    ['ma50', 'ma200', 'bbUpper', 'bbLower'].forEach((key) => {
      if (seriesRef.current[key]) {
        chart.removeSeries(seriesRef.current[key]);
        delete seriesRef.current[key];
      }
    });

    if (activeOverlays.has('ma50')) {
      const s = chart.addLineSeries({
        color: COLORS.ma50,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(seriesLine(tech, 'sma_50', firstTime));
      seriesRef.current.ma50 = s;
    }
    if (activeOverlays.has('ma200')) {
      const s = chart.addLineSeries({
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
      const sUp = chart.addLineSeries({
        color: COLORS.bbUpper,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      sUp.setData(upper);
      seriesRef.current.bbUpper = sUp;
      const sLow = chart.addLineSeries({
        color: COLORS.bbLower,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      sLow.setData(lower);
      seriesRef.current.bbLower = sLow;
    }
  }, [chartData, activeOverlays, tech, firstTime]);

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
      color:
        d.close >= d.open
          ? COLORS.positive + '60'
          : COLORS.negative + '60',
    }));

    if (chartsRef.current.volume) {
      seriesRef.current.volume?.setData(volumeData);
      return;
    }
    const chart = createChart(volumeContainerRef.current, {
      ...BASE_CHART_OPTIONS,
      width: volumeContainerRef.current.clientWidth,
      height: volumeContainerRef.current.clientHeight,
    });
    const series = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
    });
    series.setData(volumeData);
    chartsRef.current.volume = chart;
    seriesRef.current.volume = series;
  }, [activeIndicators, chartData]);

  // RSI panel
  useEffect(() => {
    if (!activeIndicators.has('rsi')) {
      if (chartsRef.current.rsi) {
        chartsRef.current.rsi.remove();
        delete chartsRef.current.rsi;
        delete seriesRef.current.rsi;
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
    const series = chart.addLineSeries({
      color: COLORS.ma200,
      lineWidth: 1.5,
    });
    series.setData(rsiData);
    series.createPriceLine({
      price: 70,
      color: COLORS.negative,
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
    });
    series.createPriceLine({
      price: 30,
      color: COLORS.positive,
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
    });
    chartsRef.current.rsi = chart;
    seriesRef.current.rsi = series;
  }, [activeIndicators, chartData, tech, firstTime]);

  // MACD panel
  useEffect(() => {
    if (!activeIndicators.has('macd')) {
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
    const histSeries = chart.addHistogramSeries({
      priceFormat: { type: 'price', precision: 2 },
    });
    histSeries.setData(histogram);
    const macdSeries = chart.addLineSeries({
      color: COLORS.ma50,
      lineWidth: 1.5,
    });
    macdSeries.setData(macdLine);
    const signalSeries = chart.addLineSeries({
      color: COLORS.ma200,
      lineWidth: 1.5,
    });
    signalSeries.setData(signalLine);
    chartsRef.current.macd = chart;
    seriesRef.current.macdLine = macdSeries;
    seriesRef.current.macdSignal = signalSeries;
    seriesRef.current.macdHist = histSeries;
  }, [activeIndicators, chartData, tech, firstTime]);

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

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 h-[600px]">
        <LoadingSkeleton className="w-full h-full" />
      </div>
    );
  }

  if (isError || chartData.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 h-[600px] flex items-center justify-center">
        <DataUnavailable reason="Aucune donnée OHLCV disponible" />
      </div>
    );
  }

  // Les bougies restent si les indicateurs tombent : la panne est dite à part.
  const techNotes = chartNotes(tech, firstTime);

  const mainHeight = 360;
  const subHeight = 100;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4 flex-wrap shrink-0">
        <div className="flex items-center gap-4 flex-wrap">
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
          <div className="flex items-center gap-1">
            <span className="text-xxs uppercase tracking-wider text-text-tertiary mr-2">
              Indicateurs
            </span>
            {INDICATORS.map((ind) => (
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
        <TimeframeToggle
          options={TIMEFRAMES}
          value={timeframe}
          onChange={setTimeframe}
        />
      </div>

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
        {activeOverlays.has('vprofile') && profileGeom.bars.length > 0 && (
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
                  background: COLORS.textSecondary + (b.isPoc ? '59' : '2E'),
                }}
              />
            ))}
          </div>
        )}
      </div>

      {activeOverlays.has('vprofile') && (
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
      {activeIndicators.has('rsi') && (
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
      {activeIndicators.has('macd') && (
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
