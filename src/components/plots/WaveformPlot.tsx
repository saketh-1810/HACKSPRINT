interface Series {
  label: string;
  values: number[];
  color: string;
  dashed?: boolean;
}

interface WaveformPlotProps {
  title: string;
  yUnit: string;
  timeMs: number[];
  series: Series[];
  yMin?: number;
  yMax?: number;
  width?: number;
  height?: number;
}

export function WaveformPlot({
  title,
  yUnit,
  timeMs,
  series,
  yMin,
  yMax,
  width = 640,
  height = 170,
}: WaveformPlotProps) {
  const padL = 52;
  const padR = 14;
  const padT = 24;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const tMin = timeMs[0] ?? 0;
  const tMax = timeMs[timeMs.length - 1] ?? 1;
  const tSpan = Math.max(1e-6, tMax - tMin);

  let autoMin = Infinity;
  let autoMax = -Infinity;
  for (const s of series) {
    for (const v of s.values) {
      if (v < autoMin) autoMin = v;
      if (v > autoMax) autoMax = v;
    }
  }
  if (!Number.isFinite(autoMin)) autoMin = 0;
  if (!Number.isFinite(autoMax)) autoMax = 1;
  if (Math.abs(autoMax - autoMin) < 1e-6) {
    autoMax = autoMin + 1;
  }

  const vMin = yMin ?? autoMin;
  const vMax = yMax ?? autoMax;
  const vSpan = Math.max(1e-6, vMax - vMin);

  const xOf = (t: number) => padL + ((t - tMin) / tSpan) * plotW;
  const yOf = (v: number) => padT + (1 - (v - vMin) / vSpan) * plotH;

  // Downsample gently if there are many points for crisp, lightweight SVG
  const stride = Math.max(1, Math.floor(timeMs.length / 400));

  const buildPath = (vals: number[]) => {
    const parts: string[] = [];
    for (let i = 0; i < timeMs.length && i < vals.length; i += stride) {
      parts.push(`${i === 0 ? 'M' : 'L'} ${xOf(timeMs[i]).toFixed(1)} ${yOf(vals[i]).toFixed(1)}`);
    }
    return parts.join(' ');
  };

  return (
    <div className="ov-svg-wrap">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
        <text x={padL} y={14} fontSize={11} fontWeight={600} fill="#222">
          {title} ({yUnit})
        </text>

        {/* Legend */}
        <g transform={`translate(${width - padR - series.length * 115}, 14)`}>
          {series.map((s, idx) => (
            <g key={s.label} transform={`translate(${idx * 115}, 0)`}>
              <line
                x1={0}
                y1={-4}
                x2={14}
                y2={-4}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '4 2' : undefined}
              />
              <text x={18} y={0} fontSize={10} fill="#333">
                {s.label}
              </text>
            </g>
          ))}
        </g>

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#666" strokeWidth={1} />
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#666" strokeWidth={1} />

        {/* Y labels */}
        <text x={padL - 6} y={padT + 4} fontSize={10} textAnchor="end" fill="#444">
          {vMax.toFixed(1)}
        </text>
        <text x={padL - 6} y={padT + plotH / 2 + 4} fontSize={10} textAnchor="end" fill="#444">
          {((vMin + vMax) / 2).toFixed(1)}
        </text>
        <text x={padL - 6} y={padT + plotH + 4} fontSize={10} textAnchor="end" fill="#444">
          {vMin.toFixed(1)}
        </text>

        {/* X labels */}
        <text x={padL} y={height - 6} fontSize={10} fill="#444">{tMin.toFixed(0)} ms</text>
        <text x={padL + plotW / 2} y={height - 6} fontSize={10} textAnchor="middle" fill="#444">
          {((tMin + tMax) / 2).toFixed(0)} ms
        </text>
        <text x={padL + plotW} y={height - 6} fontSize={10} textAnchor="end" fill="#444">
          {tMax.toFixed(0)} ms
        </text>

        {series.map((s) => (
          <path
            key={s.label}
            d={buildPath(s.values)}
            fill="none"
            stroke={s.color}
            strokeWidth={1.8}
            strokeDasharray={s.dashed ? '4 2' : undefined}
          />
        ))}
      </svg>
    </div>
  );
}
