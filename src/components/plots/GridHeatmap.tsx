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
  cellSize = 26,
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
      return v > 0 ? '#EE442F' : '#161D47';
    }
    if (accentColor === 'cyan') {
      return norm > 0 ? `rgba(56, 189, 248, ${(0.12 + norm * 0.82).toFixed(2)})` : 'rgba(255, 255, 255, 0.04)';
    }
    if (accentColor === 'amber') {
      return norm > 0 ? `rgba(255, 185, 95, ${(0.12 + norm * 0.82).toFixed(2)})` : 'rgba(255, 255, 255, 0.04)';
    }
    return norm > 0 ? `rgba(225, 226, 232, ${(0.12 + norm * 0.88).toFixed(2)})` : '#161D47';
  };

  const textColorFor = (v: number) => {
    const norm = Math.max(0, Math.min(1, v / maxVal));
    if (accentColor === 'cyan' || accentColor === 'amber') {
      return norm > 0.55 ? '#001E2C' : '#E1E2E8';
    }
    return norm > 0.55 ? '#070B1E' : '#BDC8D1';
  };

  return (
    <div className="ov-stack-sm">
      <div>
        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--ov-text)' }}>{title}</div>
        {subtitle && (
          <div className="ov-muted" style={{ fontSize: '0.78rem' }}>
            {subtitle}
          </div>
        )}
      </div>
      <div className="ov-svg-wrap" style={{ padding: 8 }}>
        <svg
          width={cols * cellSize}
          height={rows * cellSize}
          viewBox={`0 0 ${cols * cellSize} ${rows * cellSize}`}
          role="img"
          aria-label={title}
          style={{ width: '100%', aspectRatio: '1 / 1' }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => (
              <g key={`${r}-${c}`}>
                <rect
                  x={c * cellSize}
                  y={r * cellSize}
                  width={cellSize - 2}
                  height={cellSize - 2}
                  rx={2}
                  fill={colorFor(val)}
                >
                  <title>{`(${r},${c}): ${val}`}</title>
                </rect>
                {showValues && cellSize >= 20 && (
                  <text
                    x={c * cellSize + (cellSize - 2) / 2}
                    y={r * cellSize + (cellSize - 2) / 2 + 3.5}
                    fontSize={9}
                    textAnchor="middle"
                    fill={textColorFor(val)}
                    fontFamily="Source Code Pro, monospace"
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
