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
  height = 200,
}: SpectralPlotProps) {
  const curves = getSpectralCurves(380, 1100, 10);
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 34;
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
  const ticks = [400, 470, 550, 590, 630, 750, 900, 1100];

  return (
    <div className="ov-svg-wrap">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Normalized opsin spectral response curves and PBM band">
        {/* PBM non-gating reference band */}
        <rect
          x={pbmX0}
          y={padT}
          width={pbmX1 - pbmX0}
          height={plotH}
          fill="#992222"
          fillOpacity={0.09}
        />
        <text x={pbmX0 + 6} y={padT + 14} fontSize={10} fill="#992222">
          PBM Reference Band (630–1100 nm, non-gating)
        </text>

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#666" strokeWidth={1} />
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#666" strokeWidth={1} />

        {/* Y labels */}
        <text x={padL - 6} y={padT + 4} fontSize={10} textAnchor="end" fill="#444">1.0</text>
        <text x={padL - 6} y={padT + plotH / 2 + 4} fontSize={10} textAnchor="end" fill="#444">0.5</text>
        <text x={padL - 6} y={padT + plotH + 4} fontSize={10} textAnchor="end" fill="#444">0.0</text>

        {/* X ticks */}
        {ticks.map((wl) => (
          <g key={wl}>
            <line x1={xOf(wl)} y1={padT + plotH} x2={xOf(wl)} y2={padT + plotH + 4} stroke="#666" />
            <text x={xOf(wl)} y={padT + plotH + 16} fontSize={10} textAnchor="middle" fill="#444">
              {wl}
            </text>
          </g>
        ))}
        <text x={padL + plotW / 2} y={height - 4} fontSize={11} textAnchor="middle" fill="#333">
          Wavelength (nm)
        </text>

        {/* ChR2 curve */}
        <path
          d={toPath('chr2')}
          fill="none"
          stroke="var(--ov-accent-chr2)"
          strokeWidth={selectedOpsin === 'chr2' ? 2.5 : 1.3}
          strokeDasharray={selectedOpsin === 'chr2' ? undefined : '4 3'}
        />

        {/* ChrimsonR curve */}
        <path
          d={toPath('chrimsonr')}
          fill="none"
          stroke="var(--ov-accent-chrimsonr)"
          strokeWidth={selectedOpsin === 'chrimsonr' ? 2.5 : 1.3}
          strokeDasharray={selectedOpsin === 'chrimsonr' ? undefined : '4 3'}
        />

        {/* Selected wavelength vertical marker */}
        <line x1={selX} y1={padT} x2={selX} y2={padT + plotH} stroke="#111" strokeWidth={1.5} strokeDasharray="3 2" />
        <text x={Math.min(width - 60, Math.max(padL + 4, selX + 4))} y={padT + plotH - 6} fontSize={10} fill="#111">
          {selectedWavelengthNm} nm
        </text>

        {/* Legend */}
        <g transform={`translate(${padL + 8}, ${padT + 14})`}>
          <line x1={0} y1={0} x2={16} y2={0} stroke="var(--ov-accent-chr2)" strokeWidth={2} />
          <text x={20} y={4} fontSize={10} fill="#222">ChR2 (~470 nm)</text>
          <line x1={0} y1={14} x2={16} y2={14} stroke="var(--ov-accent-chrimsonr)" strokeWidth={2} />
          <text x={20} y={18} fontSize={10} fill="#222">ChrimsonR (~590 nm)</text>
        </g>
      </svg>
    </div>
  );
}
