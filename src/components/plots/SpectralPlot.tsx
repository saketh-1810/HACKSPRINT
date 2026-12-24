import { PBM_BAND_MAX_NM, PBM_BAND_MIN_NM } from '../../domain/schemas';
import type { OpsinId } from '../../domain/types';
import { getSpectralCurves } from '../../engine/biophysics';

interface SpectralPlotProps {
  selectedOpsin: OpsinId;
  selectedWavelengthNm: number;
  width?: number;
  height?: number;
}

export function SpectralPlot({
  selectedOpsin,
  selectedWavelengthNm,
  width = 640,
  height = 190,
}: SpectralPlotProps) {
  const curves = getSpectralCurves(380, 1100, 10);
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const minNm = 380;
  const maxNm = 1100;

  const xOf = (wl: number) => padL + ((wl - minNm) / (maxNm - minNm)) * plotW;
  const yOf = (val: number) => padT + (1 - val) * plotH;

  const toPath = (key: 'chr2' | 'chrimsonr') =>
    curves
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.wavelengthNm).toFixed(1)} ${yOf(pt[key]).toFixed(1)}`)
      .join(' ');

  const pbmX0 = xOf(PBM_BAND_MIN_NM);
  const pbmX1 = xOf(PBM_BAND_MAX_NM);
  const selX = xOf(Math.max(minNm, Math.min(maxNm, selectedWavelengthNm)));
  const ticks = [400, 470, 590, 630, 800, 1100];

  return (
    <div className="ov-svg-wrap">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Normalized opsin spectral response curves and PBM band"
        style={{ width: '100%' }}
      >
        {/* PBM non-gating reference band */}
        <rect
          x={pbmX0}
          y={padT}
          width={pbmX1 - pbmX0}
          height={plotH}
          fill="rgba(255, 185, 95, 0.08)"
        />
        <text x={pbmX0 + 8} y={padT + 15} fontSize={10} fill="#FFB95F" fontFamily="Instrument Sans, sans-serif">
          PBM Reference Band (630–1,100 nm, non-gating)
        </text>

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#333C6B" strokeWidth={1} />
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#333C6B" strokeWidth={1} />

        {/* Y labels */}
        <text x={padL - 8} y={padT + 4} fontSize={10} textAnchor="end" fill="#87929A" fontFamily="Source Code Pro, monospace">1.0</text>
        <text x={padL - 8} y={padT + plotH / 2 + 4} fontSize={10} textAnchor="end" fill="#87929A" fontFamily="Source Code Pro, monospace">0.5</text>
        <text x={padL - 8} y={padT + plotH + 4} fontSize={10} textAnchor="end" fill="#87929A" fontFamily="Source Code Pro, monospace">0.0</text>

        {/* X ticks */}
        {ticks.map((wl) => (
          <text
            key={wl}
            x={xOf(wl)}
            y={padT + plotH + 17}
            fontSize={10}
            textAnchor="middle"
            fill={wl === 470 ? '#38BDF8' : wl === 590 ? '#FFB95F' : '#87929A'}
            fontFamily="Source Code Pro, monospace"
          >
            {wl === 1100 ? '1100 nm' : wl}
          </text>
        ))}

        {/* ChR2 curve */}
        <path
          d={toPath('chr2')}
          fill="none"
          stroke="#38BDF8"
          strokeWidth={selectedOpsin === 'chr2' ? 2.4 : 1.5}
          strokeDasharray={selectedOpsin === 'chr2' ? undefined : '4 3'}
        />

        {/* ChrimsonR curve */}
        <path
          d={toPath('chrimsonr')}
          fill="none"
          stroke="#FFB95F"
          strokeWidth={selectedOpsin === 'chrimsonr' ? 2.4 : 1.5}
          strokeDasharray={selectedOpsin === 'chrimsonr' ? undefined : '4 3'}
        />

        {/* Selected wavelength vertical marker */}
        <line
          x1={selX}
          y1={padT}
          x2={selX}
          y2={padT + plotH}
          stroke="#E1E2E8"
          strokeWidth={1.5}
          strokeDasharray="3 3"
        />
        <text
          x={Math.min(width - 54, Math.max(padL + 6, selX + 5))}
          y={padT + plotH - 8}
          fontSize={10}
          fill="#E1E2E8"
          fontFamily="Source Code Pro, monospace"
        >
          {selectedWavelengthNm} nm
        </text>
      </svg>
    </div>
  );
}
