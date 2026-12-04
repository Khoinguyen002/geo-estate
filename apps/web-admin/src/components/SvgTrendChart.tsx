import React, { useState } from 'react';

export interface TrendDataPoint {
  timestamp: string;
  nlp_f1?: number;
  cv_accuracy?: number;
  search_ndcg5?: number;
  rec_hit_rate?: number;
  latency_p95_ms?: number;
}

interface SvgTrendChartProps {
  data: TrendDataPoint[];
  height?: number;
}

export const SvgTrendChart: React.FC<SvgTrendChartProps> = ({ data, height = 240 }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 w-full items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-500 border border-slate-200">
        Chưa có dữ liệu lịch sử đánh giá
      </div>
    );
  }

  const paddingX = 40;
  const paddingY = 30;
  const width = 640;
  const chartW = width - paddingX * 2;
  const chartH = height - paddingY * 2;

  // Extract points
  const points = data.map((d, i) => {
    const x = paddingX + (i / Math.max(data.length - 1, 1)) * chartW;
    const f1 = (d.nlp_f1 ?? 0.9) * 100; // 0 - 100%
    const search = (d.search_ndcg5 ?? 0.9) * 100; // 0 - 100%
    const rec = (d.rec_hit_rate ?? 0.9) * 100;

    // Y scale: 70% to 100%
    const minY = 70;
    const maxY = 100;
    const normF1 = Math.min(Math.max((f1 - minY) / (maxY - minY), 0), 1);
    const normSearch = Math.min(Math.max((search - minY) / (maxY - minY), 0), 1);
    const normRec = Math.min(Math.max((rec - minY) / (maxY - minY), 0), 1);

    const yF1 = paddingY + (1 - normF1) * chartH;
    const ySearch = paddingY + (1 - normSearch) * chartH;
    const yRec = paddingY + (1 - normRec) * chartH;

    return { x, yF1, ySearch, yRec, raw: d };
  });

  const pathF1 = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yF1}`).join(' ');
  const pathSearch = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.ySearch}`).join(' ');

  // Area under F1
  const areaF1 = `${pathF1} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

  return (
    <div className="relative w-full overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xs">
      <div className="mb-3 sm:mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h4 className="text-sm font-bold tracking-tight text-slate-900">
            Xu Hướng Biến Thiên Chất Lượng AI (Historical Trend)
          </h4>
          <p className="text-xs text-slate-500">Đo lường F1-Score (NLP) và NDCG@5 (Search) qua các mốc chạy</p>
        </div>
        <div className="flex items-center gap-3 sm:gap-4 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#007AFF]" />
            <span className="text-slate-700">NLP F1</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#34C759]" />
            <span className="text-slate-700">Search NDCG@5</span>
          </div>
        </div>
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full overflow-visible"
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id="gradientF1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#007AFF" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#007AFF" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
            const y = paddingY + pct * chartH;
            const labelVal = Math.round(100 - pct * 30);
            return (
              <g key={idx}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={paddingX - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="-apple-system, SF Pro Text, sans-serif"
                >
                  {labelVal}%
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          <path d={areaF1} fill="url(#gradientF1)" />

          {/* Lines */}
          <path
            d={pathF1}
            fill="none"
            stroke="#007AFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathSearch}
            fill="none"
            stroke="#34C759"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive points */}
          {points.map((p, idx) => {
            const isHovered = hoverIndex === idx;
            return (
              <g key={idx} onMouseEnter={() => setHoverIndex(idx)} className="cursor-pointer">
                {/* Invisible hover bar */}
                <rect
                  x={p.x - 15}
                  y={paddingY}
                  width="30"
                  height={chartH}
                  fill="transparent"
                />

                {isHovered && (
                  <line
                    x1={p.x}
                    y1={paddingY}
                    x2={p.x}
                    y2={height - paddingY}
                    stroke="#94A3B8"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                  />
                )}

                {/* Point F1 */}
                <circle
                  cx={p.x}
                  cy={p.yF1}
                  r={isHovered ? 5 : 3.5}
                  fill="#FFFFFF"
                  stroke="#007AFF"
                  strokeWidth="2.5"
                  className="transition-all duration-150"
                />

                {/* Point Search */}
                <circle
                  cx={p.x}
                  cy={p.ySearch}
                  r={isHovered ? 5 : 3.5}
                  fill="#FFFFFF"
                  stroke="#34C759"
                  strokeWidth="2.5"
                  className="transition-all duration-150"
                />
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Popup */}
        {hoverIndex !== null && points[hoverIndex] && (
          <div
            className="pointer-events-none absolute top-2 z-20 -translate-x-1/2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-md"
            style={{
              left: `${(points[hoverIndex].x / width) * 100}%`,
            }}
          >
            <div className="font-bold text-slate-900">
              {new Date(points[hoverIndex].raw.timestamp).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
              })}
            </div>
            <div className="mt-1 flex flex-col gap-0.5 text-[11px]">
              <span className="font-semibold text-[#007AFF]">
                NLP F1: {((points[hoverIndex].raw.nlp_f1 ?? 0) * 100).toFixed(1)}%
              </span>
              <span className="font-semibold text-emerald-600">
                NDCG@5: {(points[hoverIndex].raw.search_ndcg5 ?? 0).toFixed(3)}
              </span>
              <span className="font-medium text-slate-500">
                Rec Hit Rate: {((points[hoverIndex].raw.rec_hit_rate ?? 0) * 100).toFixed(1)}%
              </span>
              <span className="font-medium text-slate-500">
                P95 Latency: {points[hoverIndex].raw.latency_p95_ms ?? 0}ms
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
