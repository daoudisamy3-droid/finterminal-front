import { useEffect, useRef, useState, useMemo } from 'react';
// lightweight-charts v5 (F4-b) : une série s'ajoute par `addSeries(Type, …)`.
import { AreaSeries, createChart, LineStyle } from 'lightweight-charts';
import { useTickerOHLCV } from '../../hooks/useTickerOHLCV';
import { LoadingSkeleton, DataUnavailable, TimeframeToggle } from '../ui';
import { useThemeColors, withAlpha } from '../../theme/useThemeColors';
import { closedRows } from '../../utils/technicalIndicators';
import { truncatedDetail } from '../../utils/truncatedHistory';
import FxClosesNote from '../prices/FxClosesNote';

const TIMEFRAMES = ['1S', '1M', '3M', '1A', '5A', 'MAX'];

const TIMEFRAME_DAYS = {
  '1S': 7,
  '1M': 30,
  '3M': 90,
  '1A': 365,
  '5A': 365 * 5,
  MAX: Infinity,
};

// Couleurs lues dans le thème (F3-b) : axes et texte en tertiaire, grille en
// bordure, étiquettes du réticule sur le fond de carte.
function themeOptions(c) {
  return {
    layout: { textColor: c.textTertiary },
    grid: {
      vertLines: { color: c.border },
      horzLines: { color: c.border },
    },
    rightPriceScale: { textColor: c.textTertiary },
    crosshair: {
      vertLine: { color: c.textTertiary, labelBackgroundColor: c.bgCard },
      horzLine: { color: c.textTertiary, labelBackgroundColor: c.bgCard },
    },
  };
}

/**
 * Cours de clôture de la Synthèse, monté dans un `Panel` (F3-c) qui porte le
 * cadre et le titre. La période peut être tenue par le parent
 * (`timeframe`/`onTimeframeChange`) : agrandi, le graphique est DÉMONTÉ puis
 * remonté dans le dialogue, et une période gardée ici reviendrait à « 1A ».
 * `expanded` lui fait prendre la hauteur du dialogue.
 */
export default function PriceChart({ symbol, timeframe: heldTimeframe, onTimeframeChange, expanded = false }) {
  const [ownTimeframe, setOwnTimeframe] = useState('1A');
  const timeframe = heldTimeframe ?? ownTimeframe;
  const setTimeframe = onTimeframeChange ?? setOwnTimeframe;
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const colors = useThemeColors();
  // Le graphique est créé une fois : il lit les couleurs du moment par ce
  // ref, puis le troisième effet les réapplique à chaque changement de thème.
  const colorsRef = useRef(colors);
  colorsRef.current = colors;

  const { data: ohlcv, isLoading, isError, error } = useTickerOHLCV(symbol);

  const filteredData = useMemo(() => {
    if (!ohlcv || ohlcv.length === 0) return [];
    if (timeframe === 'MAX') return ohlcv;

    const days = TIMEFRAME_DAYS[timeframe];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    return ohlcv.filter((row) => new Date(row.date) >= cutoff);
  }, [ohlcv, timeframe]);

  const isPositive = useMemo(() => {
    const rows = closedRows(filteredData);
    if (rows.length < 2) return true;
    return rows[rows.length - 1].close >= rows[0].close;
  }, [filteredData]);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
      layout: {
        background: { color: 'transparent' },
        fontSize: 10,
        fontFamily: "'JetBrains Mono', monospace",
        // Mention TradingView : la licence de la bibliothèque la demande.
        attributionLogo: true,
      },
      grid: {
        vertLines: { style: LineStyle.Solid, visible: true },
        horzLines: { style: LineStyle.Solid, visible: true },
      },
      rightPriceScale: {
        borderColor: 'transparent',
      },
      timeScale: {
        borderColor: 'transparent',
        timeVisible: false,
        secondsVisible: false,
        rightOffset: 5,
      },
      crosshair: {
        vertLine: { width: 1, style: LineStyle.Dashed },
        horzLine: { width: 1, style: LineStyle.Dashed },
      },
      handleScroll: true,
      handleScale: true,
    });
    chart.applyOptions(themeOptions(colorsRef.current));

    chartRef.current = chart;

    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current && chartRef.current) {
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        if (w > 0) {
          chartRef.current.resize(w, h);
          chartRef.current.timeScale().fitContent();
        }
      }
    });
    resizeObserver.observe(containerRef.current);

    requestAnimationFrame(() => {
      if (containerRef.current && chartRef.current) {
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        if (w > 0) {
          chartRef.current.resize(w, h);
          chartRef.current.timeScale().fitContent();
        }
      }
    });

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chartRef.current || filteredData.length === 0) return;

    if (seriesRef.current) {
      chartRef.current.removeSeries(seriesRef.current);
      seriesRef.current = null;
    }

    const lineColor = isPositive ? colors.positive : colors.negative;

    const lineSeries = chartRef.current.addSeries(AreaSeries, {
      lineColor,
      lineWidth: 2,
      topColor: withAlpha(lineColor, '40'),
      bottomColor: withAlpha(lineColor, '00'),
      priceLineVisible: false,
      lastValueVisible: true,
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01,
      },
    });

    const seriesData = filteredData
      .map((row) => {
        const dateStr =
          typeof row.date === 'string'
            ? row.date.slice(0, 10)
            : new Date(row.date).toISOString().slice(0, 10);
        return { time: dateStr, value: row.close };
      })
      .filter(
        (p) => p.value !== null && p.value !== undefined && !isNaN(p.value)
      );

    lineSeries.setData(seriesData);
    seriesRef.current = lineSeries;

    chartRef.current.timeScale().fitContent();
  }, [filteredData, isPositive, colors]);

  // Troisième effet : le thème change, le graphique garde sa création et ses
  // données, seules ses couleurs sont réappliquées.
  useEffect(() => {
    chartRef.current?.applyOptions(themeOptions(colors));
  }, [colors]);

  // Le cadre est celui du Panel ; ici, la seule hauteur. 248 px = les 280 de
  // l'ancienne carte moins son rembourrage.
  const box = expanded ? 'flex-1 min-h-[320px]' : 'h-[248px]';

  if (isError && (!filteredData || filteredData.length === 0)) {
    return (
      <div className={`${box} flex items-center justify-center`}>
        <DataUnavailable reason={truncatedDetail(error) ?? 'Aucune donnée OHLCV disponible'} />
      </div>
    );
  }

  const showSkeleton = isLoading;
  const showEmpty = !isLoading && filteredData.length === 0;

  return (
    <div className={`${box} flex flex-col`}>
      <div className="flex justify-end mb-3 shrink-0">
        <TimeframeToggle
          options={TIMEFRAMES}
          value={timeframe}
          onChange={setTimeframe}
        />
      </div>

      <div className="flex-1 w-full relative">
        <div ref={containerRef} className="absolute inset-0" />
        {showSkeleton && (
          <div className="absolute inset-0 flex items-center justify-center">
            <LoadingSkeleton className="w-full h-full" />
          </div>
        )}
        {showEmpty && (
          <div className="absolute inset-0 flex items-center justify-center">
            <DataUnavailable reason="Aucune donnée OHLCV disponible" />
          </div>
        )}
      </div>

      <FxClosesNote symbol={symbol} className="mt-2 shrink-0" />
    </div>
  );
}
