/**
 * Stage 1 — Construct & Expression (Bioinformatics Model)
 *
 * GUARDRAIL:
 * AAV2 is the viral vector / capsid delivery vehicle — NOT the opsin gene.
 * The transgene cassette is explicitly modeled as:
 *   5'-ITR -> Promoter -> Opsin CDS (ChR2 or ChrimsonR) -> Regulatory Elements (WPRE/PolyA) -> 3'-ITR
 *
 * The NxN membrane expression grid is a DETERMINISTIC SIMULATED EXPRESSION OVERLAY
 * for educational/modeling purposes, NOT real fluorescence microscopy data.
 */

import {
  AAV2_MAX_CAPACITY_BP,
  OPSIN_SPECS,
  PROMOTER_LENGTH_BP,
} from '../domain/schemas';
import type { ConstructConfig, ConstructSummary } from '../domain/types';

const ITR_PAIR_BP = 290;
const WPRE_BP = 590;
const POLY_A_BP: Record<ConstructConfig['regulatory']['polyA'], number> = {
  'bGH-PolyA': 225,
  'SV40-PolyA': 240,
  'hGH-PolyA': 480,
};
const KOZAK_AND_LINKER_BP = 60;

/** Deterministic pseudo-random helper so expression maps are reproducible. */
function seededNoise(row: number, col: number, seed: number): number {
  const x = Math.sin((row + 1) * 12.9898 + (col + 1) * 78.233 + seed * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates an NxN modeled membrane expression / receptive-field density map.
 * Wild-type RGC (expressionEnabled === false) yields 0% opsin density everywhere.
 */
export function generateExpressionMap(config: ConstructConfig): number[][] {
  const n = Math.max(4, Math.min(32, Math.round(config.gridSize)));
  const map: number[][] = [];

  if (!config.expressionEnabled || config.transductionEfficiency <= 0) {
    for (let r = 0; r < n; r++) {
      map.push(new Array<number>(n).fill(0));
    }
    return map;
  }

  // Regulatory elements slightly boost modeled surface expression efficiency.
  const regulatoryBoost =
    (config.regulatory.wpreEnabled ? 1.08 : 0.92) *
    (config.regulatory.kozakOptimized ? 1.04 : 0.96);

  const seed = config.opsinCds === 'chr2' ? 11 : 29;
  const center = (n - 1) / 2;

  for (let r = 0; r < n; r++) {
    const row: number[] = [];
    for (let c = 0; c < n; c++) {
      // Mild radial foveal-like dropoff combined with deterministic cell-to-cell variability.
      const distNorm = Math.hypot(r - center, c - center) / Math.max(1, center * Math.SQRT2);
      const radialWeight = 1.0 - 0.18 * distNorm;
      const cellVariability = 0.78 + 0.36 * seededNoise(r, c, seed);
      const raw = config.transductionEfficiency * regulatoryBoost * radialWeight * cellVariability;
      row.push(Number(Math.max(0, Math.min(1, raw)).toFixed(3)));
    }
    map.push(row);
  }

  return map;
}

/**
 * Computes the Stage 1 summary comparing engineered AAV2 construct vs wild-type RGC.
 */
export function evaluateConstruct(config: ConstructConfig): ConstructSummary {
  const opsin = OPSIN_SPECS[config.opsinCds];
  const promoterBp = PROMOTER_LENGTH_BP[config.promoter];
  const wpreBp = config.regulatory.wpreEnabled ? WPRE_BP : 0;
  const polyABp = POLY_A_BP[config.regulatory.polyA];
  const estimatedTotalBp =
    ITR_PAIR_BP + promoterBp + KOZAK_AND_LINKER_BP + opsin.cdsLengthBp + wpreBp + polyABp;

  const expressionMap = generateExpressionMap(config);
  let sum = 0;
  let count = 0;
  for (const row of expressionMap) {
    for (const v of row) {
      sum += v;
      count += 1;
    }
  }
  const mean = count > 0 ? sum / count : 0;

  const regParts = [
    config.regulatory.kozakOptimized ? 'Kozak' : null,
    config.regulatory.wpreEnabled ? 'WPRE' : null,
    config.regulatory.polyA,
  ]
    .filter(Boolean)
    .join(' + ');

  const cassetteArchitecture = config.expressionEnabled
    ? `${config.vectorCapsid} capsid carrying [ITR - ${config.promoter} - ${opsin.id.toUpperCase()} CDS - ${regParts} - ITR]`
    : `Wild-type RGC (untransduced control — 0% exogenous opsin expression)`;

  return {
    isWildType: !config.expressionEnabled,
    effectiveExpressionMean: Number(mean.toFixed(3)),
    cassetteArchitecture,
    estimatedTotalBp,
    aav2CapacityBp: AAV2_MAX_CAPACITY_BP,
    fitsAav2Capacity: estimatedTotalBp <= AAV2_MAX_CAPACITY_BP,
    mapDisclaimer:
      'Simulated membrane expression / receptive-field density overlay (NOT real microscopy or fluorescence imaging).',
    expressionMap,
  };
}
