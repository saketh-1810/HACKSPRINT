interface RasterPlotProps {
  spikeTimesMs: number[];
  durationMs: number;
  width?: number;
  height?: number;
}

export function RasterPlot({
  spikeTimesMs,
  durationMs,
  width = 640,
  height = 84,
}: RasterPlotProps) {
  const padL = 52;
  const padR = 14;
  const padT = 20;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const dur = Math.max(1, durationMs);

  return (
    <div className="ov-svg-wrap">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="RGC spike raster plot">
        <text x={padL} y={13} fontSize={11} fontWeight={600} fill="#222">
          Spike Raster ({spikeTimesMs.length} spikes)
        </text>
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="#fafafa" stroke="#ccc" />

        {spikeTimesMs.map((t, i) => {
          const x = padL + (t / dur) * plotW;
          return (
            <line
              key={`${t}-${i}`}
              x1={x}
              y1={padT + 4}
              x2={x}
              y2={padT + plotH - 4}
              stroke="#111"
              strokeWidth={2}
            />
          );
        })}

        <text x={padL} y={height - 5} fontSize={10} fill="#444">0 ms</text>
        <text x={padL + plotW / 2} y={height - 5} fontSize={10} textAnchor="middle" fill="#444">
          {(dur / 2).toFixed(0)} ms
        </text>
        <text x={padL + plotW} y={height - 5} fontSize={10} textAnchor="end" fill="#444">
          {dur.toFixed(0)} ms
        </text>
      </svg>
    </div>
  );
}
