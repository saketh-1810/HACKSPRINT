interface GridHeatmapProps {
  title: string;
  subtitle?: string;
  grid: number[][];
  maxValue?: number;
  cellSize?: number;
  accentColor?: 'gray' | 'cyan' | 'amber' | 'led';
  showValues?: boolean;
}

export function GridHeatmap({
  title,
  subtitle,
  grid,
  maxValue,
  cellSize = 24,
  accentColor = 'gray',
  showValues = false,
}: GridHeatmapProps) {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let maxVal = maxValue ?? 0;
  if (maxValue === undefined) {
    for (const row of grid) {
      for (const v of row) {
        if (v > maxVal) maxVal = v;
      }
    }
    if (maxVal <= 0) maxVal = 1;
  }

  const colorFor = (v: number) => {
    const norm = Math.max(0, Math.min(1, v / maxVal));
    if (accentColor === 'led') {
      return v > 0 ? '#cc2200' : '#2a2a2a';
    }
    if (accentColor === 'cyan') {
      return `rgba(0, 136, 170, ${0.08 + norm * 0.92})`;
    }
    if (accentColor === 'amber') {
      return `rgba(204, 85, 0, ${0.08 + norm * 0.92})`;
    }
    const shade = Math.round(245 - norm * 225);
    return `rgb(${shade}, ${shade}, ${shade})`;
  };

  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 2 }}>{title}</div>
      {subtitle && (
        <div className="ov-muted" style={{ fontSize: '0.78rem', marginBottom: 6 }}>
          {subtitle}
        </div>
      )}
      <div className="ov-svg-wrap" style={{ display: 'inline-block' }}>
        <svg
          width={cols * cellSize}
          height={rows * cellSize}
          viewBox={`0 0 ${cols * cellSize} ${rows * cellSize}`}
          role="img"
          aria-label={title}
        >
          {grid.map((row, r) =>
            row.map((val, c) => (
              <g key={`${r}-${c}`}>
                <rect
                  x={c * cellSize}
                  y={r * cellSize}
                  width={cellSize - 1}
                  height={cellSize - 1}
                  fill={colorFor(val)}
                  stroke="#ddd"
                  strokeWidth={0.5}
                >
                  <title>{`(${r},${c}): ${val}`}</title>
                </rect>
                {showValues && cellSize >= 22 && (
                  <text
                    x={c * cellSize + cellSize / 2}
                    y={r * cellSize + cellSize / 2 + 3}
                    fontSize={9}
                    textAnchor="middle"
                    fill={val / maxVal > 0.55 ? '#fff' : '#111'}
                  >
                    {Number.isInteger(val) ? val : val.toFixed(1)}
                  </text>
                )}
              </g>
            ))
          )}
        </svg>
      </div>
    </div>
  );
}
