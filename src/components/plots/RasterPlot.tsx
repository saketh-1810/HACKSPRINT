interface RasterPlotProps {
  spikeTimesMs: number[];
  durationMs: number;
  width?: number;
  height?: number;
}

export function RasterPlot({
  spikeTimesMs,
  durationMs,
  width = 860,
  height = 76,
}: RasterPlotProps) {
  const padL = 54;
  const padR = 14;
  const padT = 16;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const dur = Math.max(1, durationMs);

  return (
    <div className="ov-svg-wrap">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="RGC spike raster plot"
        style={{ width: '100%' }}
      >
        <text x={padL} y={11} fontSize={11} fontWeight={500} fill="#BDC8D1" fontFamily="Instrument Sans, sans-serif">
          Signal Timeline ({spikeTimesMs.length} signals)
        </text>
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#333C6B" strokeWidth={1} />

        {spikeTimesMs.map((t, i) => {
          const x = padL + (t / dur) * plotW;
          return (
            <line
              key={`${t}-${i}`}
              x1={x}
              y1={padT + 4}
              x2={x}
              y2={padT + plotH - 2}
              stroke="#38BDF8"
              strokeWidth={2}
            />
          );
        })}

        <text x={padL} y={height - 5} fontSize={10} fill="#87929A" fontFamily="Source Code Pro, monospace">0 ms</text>
        <text x={padL + plotW / 2} y={height - 5} fontSize={10} textAnchor="middle" fill="#87929A" fontFamily="Source Code Pro, monospace">
          {(dur / 2).toFixed(0)} ms
        </text>
        <text x={padL + plotW} y={height - 5} fontSize={10} textAnchor="end" fill="#87929A" fontFamily="Source Code Pro, monospace">
          {dur.toFixed(0)} ms
        </text>
      </svg>
    </div>
  );
}
