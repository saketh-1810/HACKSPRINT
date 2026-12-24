/**
 * Stage 3 — Image-to-Spike Encoding & 8x8 Perceptual Reconstruction
 *
 * GUARDRAIL:
 * The serialized 8-byte hex string (e.g. "18 3C 66 66 7E 66 66 66") is strictly
 * for driving a MAX7219 8x8 LED matrix as a PHYSICAL DISPLAY of the decoded 8x8
 * perceptual buffer — NOT a neural decoder.
 */

import type {
  EncoderDecoderResult,
  HilCalibration,
  OpsinId,
  StimulusParams,
} from '../domain/types';
import { simulateBiophysics } from './biophysics';

/** Built-in synthetic 8x8 binary patterns for offline demos. */
export const PRESET_PATTERNS_8X8: Record<'A' | 'E' | 'T', number[][]> = {
  A: [
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
    [0, 0, 1, 1, 1, 1, 0, 0], // 0x3C
    [0, 1, 1, 0, 0, 1, 1, 0], // 0x66
    [0, 1, 1, 0, 0, 1, 1, 0], // 0x66
    [0, 1, 1, 1, 1, 1, 1, 0], // 0x7E
    [0, 1, 1, 0, 0, 1, 1, 0], // 0x66
    [0, 1, 1, 0, 0, 1, 1, 0], // 0x66
    [0, 1, 1, 0, 0, 1, 1, 0], // 0x66
  ],
  E: [
    [0, 1, 1, 1, 1, 1, 1, 0], // 0x7E
    [0, 1, 1, 0, 0, 0, 0, 0], // 0x60
    [0, 1, 1, 0, 0, 0, 0, 0], // 0x60
    [0, 1, 1, 1, 1, 1, 0, 0], // 0x7C
    [0, 1, 1, 0, 0, 0, 0, 0], // 0x60
    [0, 1, 1, 0, 0, 0, 0, 0], // 0x60
    [0, 1, 1, 1, 1, 1, 1, 0], // 0x7E
    [0, 0, 0, 0, 0, 0, 0, 0], // 0x00
  ],
  T: [
    [0, 1, 1, 1, 1, 1, 1, 0], // 0x7E
    [0, 1, 1, 1, 1, 1, 1, 0], // 0x7E
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
    [0, 0, 0, 1, 1, 0, 0, 0], // 0x18
  ],
};

/**
 * Generates a normalized grayscale grid for one of the built-in synthetic letters.
 * Supports rescaling if gridSize !== 8.
 */
export function getPresetGrid(pattern: 'A' | 'E' | 'T', gridSize = 8): number[][] {
  const base = PRESET_PATTERNS_8X8[pattern];
  if (gridSize === 8) {
    return base.map((row) => row.map((v) => v));
  }
  return resampleGrid(base, gridSize);
}

export function resampleGrid(src: number[][], targetSize: number): number[][] {
  const srcH = src.length;
  const srcW = src[0]?.length ?? 1;
  const n = Math.max(4, Math.min(32, Math.round(targetSize)));
  const out: number[][] = [];
  for (let r = 0; r < n; r++) {
    const row: number[] = [];
    const sr = Math.min(srcH - 1, Math.floor((r / n) * srcH));
    for (let c = 0; c < n; c++) {
      const sc = Math.min(srcW - 1, Math.floor((c / n) * srcW));
      row.push(src[sr][sc]);
    }
    out.push(row);
  }
  return out;
}

/**
 * Converts RGBA ImageData (from an uploaded image or webcam frame) into a
 * contrast-normalized grayscale grid of size NxN.
 */
export function preprocessImageData(imageData: ImageData, gridSize = 8): number[][] {
  const { width, height, data } = imageData;
  const n = Math.max(4, Math.min(32, Math.round(gridSize)));
  const grid: number[][] = [];
  const blockW = width / n;
  const blockH = height / n;

  let minVal = 1;
  let maxVal = 0;

  for (let r = 0; r < n; r++) {
    const row: number[] = [];
    const y0 = Math.floor(r * blockH);
    const y1 = Math.max(y0 + 1, Math.floor((r + 1) * blockH));
    for (let c = 0; c < n; c++) {
      const x0 = Math.floor(c * blockW);
      const x1 = Math.max(x0 + 1, Math.floor((c + 1) * blockW));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < Math.min(height, y1); y++) {
        for (let x = x0; x < Math.min(width, x1); x++) {
          const idx = (y * width + x) * 4;
          const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
          sum += lum;
          count += 1;
        }
      }
      const val = count > 0 ? sum / count : 0;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      row.push(val);
    }
    grid.push(row);
  }

  // Contrast normalize to [0, 1]
  const span = maxVal - minVal;
  if (span < 1e-4) {
    return grid.map((row) => row.map((v) => Number(v.toFixed(3))));
  }
  return grid.map((row) => row.map((v) => Number(((v - minVal) / span).toFixed(3))));
}

/** Computes Mean Squared Error between two equally sized grids in [0, 1]. */
export function computeMSE(a: number[][], b: number[][]): number {
  let sumSq = 0;
  let count = 0;
  const rows = Math.min(a.length, b.length);
  for (let r = 0; r < rows; r++) {
    const cols = Math.min(a[r].length, b[r].length);
    for (let c = 0; c < cols; c++) {
      const d = a[r][c] - b[r][c];
      sumSq += d * d;
      count += 1;
    }
  }
  return count > 0 ? Number((sumSq / count).toFixed(4)) : 0;
}

/** Computes global Structural Similarity Index (SSIM) between two normalized [0, 1] grids. */
export function computeSSIM(a: number[][], b: number[][]): number {
  const valsA: number[] = [];
  const valsB: number[] = [];
  const rows = Math.min(a.length, b.length);
  for (let r = 0; r < rows; r++) {
    const cols = Math.min(a[r].length, b[r].length);
    for (let c = 0; c < cols; c++) {
      valsA.push(a[r][c]);
      valsB.push(b[r][c]);
    }
  }
  const n = valsA.length;
  if (n === 0) return 0;

  const meanA = valsA.reduce((s, v) => s + v, 0) / n;
  const meanB = valsB.reduce((s, v) => s + v, 0) / n;

  let varA = 0;
  let varB = 0;
  let cov = 0;
  for (let i = 0; i < n; i++) {
    const da = valsA[i] - meanA;
    const db = valsB[i] - meanB;
    varA += da * da;
    varB += db * db;
    cov += da * db;
  }
  varA /= n;
  varB /= n;
  cov /= n;

  const c1 = 0.01 * 0.01;
  const c2 = 0.03 * 0.03;
  const num = (2 * meanA * meanB + c1) * (2 * cov + c2);
  const den = (meanA * meanA + meanB * meanB + c1) * (varA + varB + c2);
  return den === 0 ? 0 : Number(Math.max(0, Math.min(1, num / den)).toFixed(4));
}

/**
 * Serializes an 8x8 binary grid into 8 uppercase 2-digit hex bytes (MSB left).
 * Example for "A": ["18", "3C", "66", "66", "7E", "66", "66", "66"].
 * If input grid is not 8x8, it is resampled to 8x8 first for MAX7219 compatibility.
 */
export function serializeBinaryGridToHex8x8(binaryGrid: number[][]): string[] {
  const grid8 = binaryGrid.length === 8 && binaryGrid[0]?.length === 8
    ? binaryGrid
    : resampleGrid(binaryGrid, 8);

  return grid8.map((row) => {
    let byte = 0;
    for (let c = 0; c < 8; c++) {
      byte = (byte << 1) | (row[c] ? 1 : 0);
    }
    return byte.toString(16).toUpperCase().padStart(2, '0');
  });
}

/**
 * Runs Stage 3: encodes an input NxN normalized grayscale grid into RGC spike trains
 * (modulated by each cell's modeled opsin expression), reconstructs the perceptual
 * buffer, computes MSE/SSIM, and serializes an 8x8 binary frame to hex.
 */
export function runEncoderDecoder(
  inputGrid: number[][],
  expressionMap: number[][],
  opsinId: OpsinId,
  baseStimulus: StimulusParams,
  hilCalibration?: HilCalibration
): EncoderDecoderResult {
  const gridSize = inputGrid.length;
  // Use a slightly shorter per-cell window so an 8x8/16x16 grid runs instantaneously.
  const cellDurationMs = Math.min(250, Math.max(120, baseStimulus.duration_ms));

  const spikeCountGrid: number[][] = [];
  let maxSpikes = 0;
  let totalSpikes = 0;
  let totalCells = 0;

  for (let r = 0; r < gridSize; r++) {
    const rowCounts: number[] = [];
    for (let c = 0; c < gridSize; c++) {
      const px = Math.max(0, Math.min(1, inputGrid[r][c] ?? 0));
      const expr = expressionMap[r]?.[c] ?? expressionMap[0]?.[0] ?? 0;

      if (px <= 0.02 || expr <= 0.01) {
        rowCounts.push(0);
        totalCells += 1;
        continue;
      }

      const cellStimulus: StimulusParams = {
        ...baseStimulus,
        intensity_norm: baseStimulus.intensity_norm * px,
        duration_ms: cellDurationMs,
      };
      const res = simulateBiophysics(opsinId, cellStimulus, expr, hilCalibration, undefined, false);
      rowCounts.push(res.spikeCount);
      if (res.spikeCount > maxSpikes) maxSpikes = res.spikeCount;
      totalSpikes += res.spikeCount;
      totalCells += 1;
    }
    spikeCountGrid.push(rowCounts);
  }

  // Reference ceiling so low global response (e.g., PBM band or wild-type) stays dim
  // instead of normalizing noise up to 1.0.
  const refMaxSpikes = Math.max(1, maxSpikes, Math.round((cellDurationMs / 1000) * baseStimulus.frequency_hz * 0.6));
  const normDenom = Math.max(1, maxSpikes > 0 ? Math.max(maxSpikes, refMaxSpikes * 0.5) : 1);

  const reconstructedGrid: number[][] = spikeCountGrid.map((row) =>
    row.map((s) => Number(Math.max(0, Math.min(1, s / normDenom)).toFixed(3)))
  );

  // Threshold reconstructed buffer for 8x8 binary MAX7219 matrix export
  const binaryThreshold = 0.35;
  const binaryGrid: number[][] = reconstructedGrid.map((row) =>
    row.map((v) => (v >= binaryThreshold ? 1 : 0))
  );

  const matrixHex8x8 = serializeBinaryGridToHex8x8(binaryGrid);
  const mse = computeMSE(inputGrid, reconstructedGrid);
  const ssim = computeSSIM(inputGrid, reconstructedGrid);

  return {
    gridSize,
    inputGrid,
    spikeCountGrid,
    reconstructedGrid,
    binaryGrid,
    matrixHex8x8,
    matrixHexString: matrixHex8x8.join(' '),
    mse,
    ssim,
    meanSpikesPerCell: totalCells > 0 ? Number((totalSpikes / totalCells).toFixed(2)) : 0,
  };
}
