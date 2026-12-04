import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SeriesPoint } from '@/lib/history';
import { formatCurrency, formatDate } from '@/lib/format';

function compactCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
    notation: value >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: 0,
  }).format(value);
}

export function PriceChart({
  points,
  currency = 'EUR',
  height = 220,
}: {
  points: SeriesPoint[];
  currency?: string;
  height?: number;
}) {
  const { t } = useTranslation();
  const gradientId = useId().replace(/:/g, '');

  if (points.length === 0) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-line bg-canvas/55 px-6 py-10 text-center text-sm text-muted">
        {t('price.chartEmpty')}
      </div>
    );
  }

  const width = 640;
  const padding = { top: 18, right: 12, bottom: 28, left: 54 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const values = points.map((point) => point.value);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const spread = Math.max(maxValue - minValue, maxValue * 0.08, 1);
  const yMin = Math.max(0, minValue - spread * 0.22);
  const yMax = maxValue + spread * 0.22;
  const times = points.map((point) => Date.parse(point.date));
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);

  const x = (date: string, index: number) => {
    if (points.length === 1 || maxTime === minTime) {
      return padding.left + innerWidth / 2;
    }
    return padding.left + ((Date.parse(date) - minTime) / (maxTime - minTime)) * innerWidth;
  };
  const y = (value: number) =>
    padding.top + innerHeight - ((value - yMin) / Math.max(yMax - yMin, 0.01)) * innerHeight;

  const coordinates = points.map((point, index) => ({
    ...point,
    x: x(point.date, index),
    y: y(point.value),
  }));

  const linePath = coordinates
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
  const areaPath =
    coordinates.length > 0
      ? `${linePath} L ${coordinates[coordinates.length - 1]!.x.toFixed(2)} ${padding.top + innerHeight} L ${coordinates[0]!.x.toFixed(2)} ${padding.top + innerHeight} Z`
      : '';
  const gridValues = Array.from({ length: 4 }, (_, index) => yMin + ((yMax - yMin) / 3) * index);

  return (
    <figure className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`${t('price.chart')}: ${compactCurrency(minValue, currency)} bis ${compactCurrency(maxValue, currency)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--app-primary)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--app-primary)" stopOpacity="0.015" />
          </linearGradient>
        </defs>

        {gridValues.map((value, index) => (
          <g key={index}>
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={y(value)}
              y2={y(value)}
              stroke="var(--app-line)"
              strokeDasharray="3 6"
              strokeWidth="1"
            />
            <text
              x={padding.left - 10}
              y={y(value) + 4}
              textAnchor="end"
              fill="var(--app-muted)"
              fontSize="11"
              fontFamily="var(--font-sans)"
            >
              {compactCurrency(value, currency)}
            </text>
          </g>
        ))}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="var(--app-primary)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coordinates.map((point, index) => (
          <circle
            key={`${point.date}-${index}`}
            cx={point.x}
            cy={point.y}
            r={coordinates.length > 18 ? 2 : 3.2}
            fill="var(--app-surface)"
            stroke="var(--app-primary)"
            strokeWidth="2"
          />
        ))}

        <text
          x={padding.left}
          y={height - 6}
          fill="var(--app-muted)"
          fontSize="11"
          fontFamily="var(--font-sans)"
        >
          {formatDate(points[0]!.date)}
        </text>
        {points.length > 1 ? (
          <text
            x={width - padding.right}
            y={height - 6}
            textAnchor="end"
            fill="var(--app-muted)"
            fontSize="11"
            fontFamily="var(--font-sans)"
          >
            {formatDate(points[points.length - 1]!.date)}
          </text>
        ) : null}
      </svg>

      <details className="rounded-xl border border-line bg-canvas/45 px-3 py-2 text-sm">
        <summary className="cursor-pointer font-bold text-ink">{t('price.chartTable')}</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="text-muted">
                <th className="py-1 pr-3 font-bold">{t('price.date')}</th>
                <th className="py-1 text-right font-bold">{t('price.value')}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date} className="border-t border-line/70">
                  <td className="py-1.5 pr-3">{formatDate(point.date)}</td>
                  <td className="tabular py-1.5 text-right font-bold">
                    {formatCurrency(point.value, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
