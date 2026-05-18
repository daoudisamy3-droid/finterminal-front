import { useEffect, useRef, useState, useMemo } from 'react';
import { createChart, LineStyle } from 'lightweight-charts';
import { useTickerOHLCV } from '../../hooks/useTickerOHLCV';
import { LoadingSkeleton, DataUnavailable, TimeframeToggle } from '../ui';

const TIMEFRAMES = ['1S', '1M', '3M', '1A', '5A', 'MAX'];

const TIMEFRAME_DAYS = {
  '1S': 7,
  '1M': 30,
  '3M': 90,
  '1A': 365,
  '5A': 365 * 5,
  MAX: Infinity,
};

const COLORS = {
  textTertiary: '#5A6478',
  positive: '#00D395',
  negative: '#FF3B5C',
  grid: '#1A1F2A',
  tooltipBg: '#131820',
};

export default function PriceChart({ symbol }) {
  const [timeframe, setTimeframe] = useState('1A');
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);

  const { data: ohlcv, isLoading, isError } = useTickerOHLCV(symbol);

  const filteredData = useMemo(() => {
    if (!ohlcv || ohlcv.length === 0) return [];
    if (timeframe === 'MAX') return ohlcv;

    const days = TIMEFRAME_DAYS[timeframe];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    return ohlcv.filter((row) => new Date(row.date) >= cutoff);
  }, [ohlcv, timeframe]);

  const isPositive = useMemo(() => {
    if (filteredData.length < 2) return true;
    const first = filteredData[0].close;
    const last = filteredData[filteredData.length - 1].close;
    return last >= first;
  }, [filteredData]);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
      layout: {
        background: { color: 'transparent' },
        textColor: COLORS.textTertiary,
        fontSize: 10,
        fontFamily: "'JetBrains Mono', monospace",
      },
      grid: {
        vertLines: { color: COLORS.grid, style: LineStyle.Solid, visible: true },
        horzLines: { color: COLORS.grid, style: LineStyle.Solid, visible: true },
      },
      rightPriceScale: {
        borderColor: 'transparent',
        textColor: COLORS.textTertiary,
      },
      timeScale: {
        borderColor: 'transparent',
        timeVisible: false,
        secondsVisible: false,
        rightOffset: 5,
      },
      crosshair: {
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
      handleScroll: true,
      handleScale: true,
    });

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

    const lineColor = isPositive ? COLORS.positive : COLORS.negative;

    const lineSeries = chartRef.current.addAreaSeries({
      lineColor,
      lineWidth: 2,
      topColor: lineColor + '40',
      bottomColor: lineColor + '00',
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
  }, [filteredData, isPositive]);

  if (isError && (!filteredData || filteredData.length === 0)) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 h-[280px] flex items-center justify-center">
        <DataUnavailable reason="Aucune donnée OHLCV disponible" />
      </div>
    );
  }

  const showSkeleton = isLoading;
  const showEmpty = !isLoading && filteredData.length === 0;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[280px] flex flex-col">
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
    </div>
  );
}
