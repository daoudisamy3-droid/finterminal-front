import { useState, useMemo } from 'react';
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import { useTickerOHLCV } from '../../hooks/useTickerOHLCV';
import { LoadingSkeleton, DataUnavailable, TimeframeToggle } from '../ui';
import { formatCurrency } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

const TIMEFRAMES = ['1J', '1S', '1M', '3M', '1A', '5A', 'MAX'];

const TIMEFRAME_DAYS = {
  '1J': 1,
  '1S': 7,
  '1M': 30,
  '3M': 90,
  '1A': 365,
  '5A': 365 * 5,
  MAX: Infinity,
};

export default function PriceChart({ symbol, currency = 'USD' }) {
  const [timeframe, setTimeframe] = useState('1A');
  const { data: ohlcv, isLoading, isError } = useTickerOHLCV(symbol);

  const filteredData = useMemo(() => {
    if (!ohlcv || ohlcv.length === 0) return [];
    if (timeframe === 'MAX') return ohlcv;

    const days = TIMEFRAME_DAYS[timeframe];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    return ohlcv.filter((row) => {
      const rowDate = new Date(row.date);
      return rowDate >= cutoff;
    });
  }, [ohlcv, timeframe]);

  const isPositive = useMemo(() => {
    if (filteredData.length < 2) return true;
    const first = filteredData[0].close;
    const last = filteredData[filteredData.length - 1].close;
    return last >= first;
  }, [filteredData]);

  const lineColor = isPositive ? '#00D395' : '#FF3B5C';
  const gradientId = `gradient-${isPositive ? 'pos' : 'neg'}-${symbol}`;

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 h-[280px]">
        <LoadingSkeleton className="w-full h-full" />
      </div>
    );
  }

  if (isError || filteredData.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 h-[280px] flex items-center justify-center">
        <DataUnavailable reason="Aucune donnée OHLCV disponible" />
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[280px] flex flex-col">
      <div className="flex justify-end mb-3">
        <TimeframeToggle
          options={TIMEFRAMES}
          value={timeframe}
          onChange={setTimeframe}
        />
      </div>

      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={filteredData}
            margin={{ top: 5, right: 10, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={lineColor} stopOpacity={0.3} />
                <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              tick={{
                fill: '#5A6478',
                fontSize: 10,
                fontFamily: 'JetBrains Mono',
              }}
              tickFormatter={(date) => formatDateShort(date)}
              axisLine={{ stroke: '#1F2937' }}
              tickLine={false}
              minTickGap={50}
            />
            <YAxis
              tick={{
                fill: '#5A6478',
                fontSize: 10,
                fontFamily: 'JetBrains Mono',
              }}
              axisLine={false}
              tickLine={false}
              orientation="right"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => v.toFixed(0)}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#131820',
                border: '1px solid #1F2937',
                borderRadius: '6px',
                fontSize: '12px',
                fontFamily: 'JetBrains Mono',
              }}
              labelStyle={{ color: '#8B95A7' }}
              itemStyle={{ color: '#E5E9F0' }}
              labelFormatter={(date) => formatDateShort(date)}
              formatter={(value) => [formatCurrency(value, currency), 'Cours']}
            />
            <Area
              type="monotone"
              dataKey="close"
              stroke={lineColor}
              strokeWidth={1.5}
              fill={`url(#${gradientId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
