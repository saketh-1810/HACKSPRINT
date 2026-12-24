/**
 * Stage 2 — Spectral Gating, Photocurrent & RGC Spikes (Biophysics Engine)
 *
 * SCIENTIFIC GUARDRAILS:
 * - ChR2 peak ~470 nm (cyan-blue), ChrimsonR peak ~590 nm (amber/red-shifted).
 * - Photobiomodulation (PBM, ~630–1100 nm) is a metabolic modulation regime
 *   (e.g., mitochondrial cytochrome c oxidase) — NOT direct microbial opsin
 *   channel gating. Wavelengths in the PBM band are explicitly annotated and
 *   do NOT drive artificial opsin spikes.
 * - Never a binary "door lock" or "blue = stronger spikes" rule.
 * - HIL calibration hook accepts measured optical attenuation, rise/fall lag,
 *   and timing jitter so commanded vs. measured deltas alter predicted spikes.
 */

import {
  DEFAULT_HIL_CALIBRATION,
  OPSIN_SPECS,
  PBM_BAND_MAX_NM,
  PBM_BAND_MIN_NM,
} from '../domain/schemas';
import type {
  BiophysicsResult,
  FailureSweeps,
  HilCalibration,
  LifParams,
  OpsinId,
  StimulusParams,
  SweepPoint,
} from '../domain/types';

export const DEFAULT_LIF_PARAMS: LifParams = {
  vRestMv: -70,
  vThresholdMv: -50,
  vResetMv: -72,
  tauMMs: 12,
  rMemMohm: 220,
  refractoryMs: 3.0,
};

/**
 * Asymmetric Gaussian-like normalized spectral tuning curve in [0, 1].
 * Explicit separation from PBM band: beyond ~660 nm for ChrimsonR (or ~580 nm for ChR2),
 * opsin gating rolls smoothly toward ~0 to avoid claiming PBM wavelengths gate opsins.
 */
export function computeSpectralSensitivity(opsinId: OpsinId, wavelengthNm: number): number {
  const spec = OPSIN_SPECS[opsinId];
  const delta = wavelengthNm - spec.peakWavelengthNm;
  const sigma = delta < 0 ? spec.sigmaBlueNm : spec.sigmaRedNm;
  const raw = Math.exp(-0.5 * (delta / sigma) ** 2);

  // Smooth suppression in deep red/NIR (PBM-only regime) where microbial opsin
  // single-photon gating is effectively negligible in this prototype model.
  if (wavelengthNm >= PBM_BAND_MIN_NM) {
    const pbmRollOff = Math.exp(-(((wavelengthNm - PBM_BAND_MIN_NM) / 28) ** 2));
    return Number((raw * pbmRollOff * 0.25).toFixed(4));
  }

  return Number(Math.max(0, Math.min(1, raw)).toFixed(4));
}

export function isWavelengthInPbmBand(wavelengthNm: number): boolean {
  return wavelengthNm >= PBM_BAND_MIN_NM && wavelengthNm <= PBM_BAND_MAX_NM;
}

export function getSpectralCurves(
  minNm = 380,
  maxNm = 1100,
  stepNm = 10
): Array<{ wavelengthNm: number; chr2: number; chrimsonr: number; isPbmBand: boolean }> {
  const points: Array<{
    wavelengthNm: number;
    chr2: number;
    chrimsonr: number;
    isPbmBand: boolean;
  }> = [];
  for (let wl = minNm; wl <= maxNm; wl += stepNm) {
    points.push({
      wavelengthNm: wl,
      chr2: computeSpectralSensitivity('chr2', wl),
      chrimsonr: computeSpectralSensitivity('chrimsonr', wl),
      isPbmBand: isWavelengthInPbmBand(wl),
    });
  }
  return points;
}

/** Deterministic PRNG for reproducible timing jitter. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates ideal commanded square pulse train in [0, intensity_norm].
 */
export function generatePulseTrain(
  stimulus: StimulusParams,
  jitterMs = 0,
  seed = 1337
): { timeMs: number[]; commanded: number[] } {
  const dt = Math.max(0.1, stimulus.dt_ms);
  const steps = Math.max(10, Math.floor(stimulus.duration_ms / dt));
  const freq = Math.max(0.5, stimulus.frequency_hz);
  const periodMs = 1000 / freq;
  const duty = Math.max(0, Math.min(1, stimulus.duty_cycle));
  const intensity = Math.max(0, Math.min(1, stimulus.intensity_norm));

  const rng = mulberry32(seed);
  const maxCycles = Math.ceil(stimulus.duration_ms / periodMs) + 2;
  const cycleOffsets: number[] = [];
  for (let c = 0; c < maxCycles; c++) {
    // Approximate zero-mean jitter using average of two uniforms (triangular)
    const u = rng() + rng() - 1;
    cycleOffsets.push(jitterMs > 0 ? u * jitterMs * 1.4 : 0);
  }

  const timeMs: number[] = new Array(steps);
  const commanded: number[] = new Array(steps);

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    timeMs[i] = Number(t.toFixed(2));
    const cycleIdx = Math.floor(t / periodMs);
    const offset = cycleOffsets[cycleIdx] ?? 0;
    const phase = ((t - offset) % periodMs + periodMs) % periodMs;
    commanded[i] = phase < periodMs * duty ? intensity : 0;
  }

  return { timeMs, commanded };
}

/**
 * Applies physical LED/driver first-order rise/fall lag and optical attenuation
 * measured by an HIL photodiode.
 */
export function applyOpticalHilFilter(
  commanded: number[],
  dtMs: number,
  hil: HilCalibration
): number[] {
  const att = Math.max(0, Math.min(1.2, hil.attenuationFactor));
  // Convert 10-90% rise/fall time (~2.197 * tau) to RC time constant
  const tauRise = Math.max(0.05, hil.riseMs / 2.197);
  const tauFall = Math.max(0.05, hil.fallMs / 2.197);

  const out: number[] = new Array(commanded.length);
  let y = 0;
  for (let i = 0; i < commanded.length; i++) {
    const target = commanded[i] * att;
    const tau = target >= y ? tauRise : tauFall;
    const alpha = Math.min(1, dtMs / tau);
    y = y + alpha * (target - y);
    out[i] = Number(y.toFixed(4));
  }
  return out;
}

/**
 * Runs the Stage 2 opsin kinetic model + LIF RGC membrane model.
 * If hilCalibration is supplied from Recorded/Live HIL, also computes a
 * commanded-only baseline spike count so deltas are transparent.
 */
export function simulateBiophysics(
  opsinId: OpsinId,
  stimulus: StimulusParams,
  expressionFraction: number,
  hilCalibration?: HilCalibration,
  lifOverrides?: Partial<LifParams>,
  includeBaselineDelta = true
): BiophysicsResult {
  const spec = OPSIN_SPECS[opsinId];
  const lif: LifParams = { ...DEFAULT_LIF_PARAMS, ...lifOverrides };
  const hil = hilCalibration ?? DEFAULT_HIL_CALIBRATION;
  const dt = Math.max(0.1, stimulus.dt_ms);
  const expr = Math.max(0, Math.min(1, expressionFraction));

  const sensitivity = computeSpectralSensitivity(opsinId, stimulus.wavelength_nm);
  const inPbm = isWavelengthInPbmBand(stimulus.wavelength_nm);
  const pbmWarning = inPbm
    ? `PBM reference regime (${PBM_BAND_MIN_NM}–${PBM_BAND_MAX_NM} nm): associated with non-gating metabolic modulation (e.g., cytochrome c oxidase), NOT direct ChR2/ChrimsonR channel gating. Expected optogenetic spike drive is negligible.`
    : null;

  const { timeMs, commanded } = generatePulseTrain(stimulus, hil.jitterMs, 1337);
  const effectiveLight = applyOpticalHilFilter(commanded, dt, hil);

  // Two-state kinetic approximation: dO/dt = k_on * E_eff * (1 - O) - k_off * O
  // Note: I_photo is inward cation current (depolarizing, shown as negative in electrophysiology convention).
  const steps = timeMs.length;
  const openState: number[] = new Array(steps);
  const photocurrentPa: number[] = new Array(steps);
  const membraneVoltageMv: number[] = new Array(steps);
  const spikeTimesMs: number[] = [];

  let O = 0;
  let V = lif.vRestMv;
  let refractoryRemaining = 0;

  for (let i = 0; i < steps; i++) {
    const drive = effectiveLight[i] * sensitivity;
    const dO = (spec.kOnPerMs * drive * (1 - O) - spec.kOffPerMs * O) * dt;
    O = Math.max(0, Math.min(1, O + dO));

    // Inward depolarizing current magnitude (pA); plotted negative by convention
    const iMagPa = spec.gMaxPa * expr * O;
    openState[i] = Number(O.toFixed(4));
    photocurrentPa[i] = Number((-iMagPa).toFixed(2));

    if (refractoryRemaining > 0) {
      refractoryRemaining = Math.max(0, refractoryRemaining - dt);
      V = lif.vResetMv;
      membraneVoltageMv[i] = Number(V.toFixed(2));
      continue;
    }

    // LIF dynamics: tau_m * dV/dt = -(V - V_rest) + R_m * I_in (pA * MOhm => mV * 1e-3, scaled for realistic spike rate)
    const inputMv = (lif.rMemMohm * iMagPa) / 1000;
    const dV = (-(V - lif.vRestMv) + inputMv) * (dt / lif.tauMMs);
    V += dV;

    if (V >= lif.vThresholdMv) {
      spikeTimesMs.push(timeMs[i]);
      // Record visual spike peak
      membraneVoltageMv[i] = 20;
      V = lif.vResetMv;
      refractoryRemaining = lif.refractoryMs;
    } else {
      membraneVoltageMv[i] = Number(V.toFixed(2));
    }
  }

  const durationSec = Math.max(1e-6, stimulus.duration_ms / 1000);
  const firingRateHz = Number((spikeTimesMs.length / durationSec).toFixed(2));

  let commandedBaselineSpikeCount: number | undefined;
  let hilDeltaSpikes: number | undefined;

  if (includeBaselineDelta && hil.source !== 'simulated') {
    const ideal = simulateBiophysics(
      opsinId,
      stimulus,
      expressionFraction,
      DEFAULT_HIL_CALIBRATION,
      lifOverrides,
      false
    );
    commandedBaselineSpikeCount = ideal.spikeCount;
    hilDeltaSpikes = spikeTimesMs.length - ideal.spikeCount;
  }

  return {
    opsinId,
    wavelengthNm: stimulus.wavelength_nm,
    spectralSensitivity: sensitivity,
    isInPbmBand: inPbm,
    pbmWarning,
    timeMs,
    commandedLight: commanded,
    effectiveLight,
    openState,
    photocurrentPa,
    membraneVoltageMv,
    spikeTimesMs,
    spikeCount: spikeTimesMs.length,
    firingRateHz,
    commandedBaselineSpikeCount,
    hilDeltaSpikes,
  };
}

/**
 * Generates failure-mode sweeps:
 * 1. Off-peak wavelength degradation / flatlines
 * 2. High-frequency roll-off
 * 3. Low expression dropout
 * 4. Optogenetic vs PBM non-gating contrast
 */
export function runFailureModeSweeps(
  opsinId: OpsinId,
  baseStimulus: StimulusParams,
  expressionFraction: number,
  hilCalibration?: HilCalibration
): FailureSweeps {
  const spec = OPSIN_SPECS[opsinId];
  const sweepDuration = Math.min(400, baseStimulus.duration_ms);

  // 1. Wavelength sweep (400–850 nm)
  const wavelengths = [400, 440, 470, 500, 530, 560, 590, 620, 630, 660, 730, 810];
  const wavelengthSweep: SweepPoint[] = wavelengths.map((wl) => {
    const res = simulateBiophysics(
      opsinId,
      { ...baseStimulus, wavelength_nm: wl, duration_ms: sweepDuration },
      expressionFraction,
      hilCalibration,
      undefined,
      false
    );
    const peakO = res.openState.reduce((m, v) => (v > m ? v : m), 0);
    return {
      x: wl,
      label: `${wl} nm`,
      spectralSensitivity: res.spectralSensitivity,
      peakOpenState: Number(peakO.toFixed(3)),
      spikeCount: res.spikeCount,
      firingRateHz: res.firingRateHz,
      note: res.isInPbmBand ? 'PBM band (non-gating)' : undefined,
    };
  });

  // 2. Frequency sweep (5–80 Hz)
  const frequencies = [5, 10, 20, 30, 40, 60, 80];
  const frequencySweep: SweepPoint[] = frequencies.map((hz) => {
    const res = simulateBiophysics(
      opsinId,
      { ...baseStimulus, frequency_hz: hz, duration_ms: sweepDuration },
      expressionFraction,
      hilCalibration,
      undefined,
      false
    );
    const peakO = res.openState.reduce((m, v) => (v > m ? v : m), 0);
    return {
      x: hz,
      label: `${hz} Hz`,
      spectralSensitivity: res.spectralSensitivity,
      peakOpenState: Number(peakO.toFixed(3)),
      spikeCount: res.spikeCount,
      firingRateHz: res.firingRateHz,
    };
  });

  // 3. Expression dropout sweep (0% to 100%)
  const expressions = [0, 0.15, 0.3, 0.5, 0.75, 1.0];
  const expressionSweep: SweepPoint[] = expressions.map((expr) => {
    const res = simulateBiophysics(
      opsinId,
      { ...baseStimulus, duration_ms: sweepDuration },
      expr,
      hilCalibration,
      undefined,
      false
    );
    const peakO = res.openState.reduce((m, v) => (v > m ? v : m), 0);
    return {
      x: expr,
      label: `${Math.round(expr * 100)}%`,
      spectralSensitivity: res.spectralSensitivity,
      peakOpenState: Number(peakO.toFixed(3)),
      spikeCount: res.spikeCount,
      firingRateHz: res.firingRateHz,
      note: expr === 0 ? 'Wild-type RGC control' : undefined,
    };
  });

  // 4. PBM contrast
  const peakRes = simulateBiophysics(
    opsinId,
    { ...baseStimulus, wavelength_nm: spec.peakWavelengthNm, duration_ms: sweepDuration },
    expressionFraction,
    hilCalibration,
    undefined,
    false
  );
  const pbmRes = simulateBiophysics(
    opsinId,
    { ...baseStimulus, wavelength_nm: 630, duration_ms: sweepDuration },
    expressionFraction,
    hilCalibration,
    undefined,
    false
  );

  return {
    wavelengthSweep,
    frequencySweep,
    expressionSweep,
    pbmContrast: {
      optogeneticPeakWavelengthNm: spec.peakWavelengthNm,
      optogeneticSpikeCount: peakRes.spikeCount,
      pbmWavelengthNm: 630,
      pbmSpikeCount: pbmRes.spikeCount,
      explanation: `${spec.name} peaks at ${spec.peakWavelengthNm} nm (${peakRes.spikeCount} spikes). At 630 nm (PBM reference band, 630–1,100 nm), light is modeled as metabolic/non-gating in the channel model (${pbmRes.spikeCount} spikes).`,
    },
  };
}
