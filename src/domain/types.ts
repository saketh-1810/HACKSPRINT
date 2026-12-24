/**
 * OptoVision Domain Types
 *
 * SCIENTIFIC & ENGINEERING GUARDRAILS:
 * 1. AAV2 is strictly the viral vector / capsid delivery vehicle, NOT the opsin gene.
 *    The transgene payload is modeled as: Promoter + Opsin CDS + Regulatory Elements.
 * 2. Optogenetic ion-channel gating (ChR2 ~470 nm, ChrimsonR ~590 nm) is strictly
 *    distinct from photobiomodulation (PBM, ~630-1100 nm) metabolic modulation.
 *    PBM does NOT directly gate microbial opsin channels in this model.
 * 3. HIL photodiode measurements report optical pulse timing, rise/fall distortion,
 *    jitter, and relative intensity — NEVER biological action potentials.
 *    A MAX7219 8x8 LED matrix is strictly a physical display of the decoded 8x8
 *    perceptual buffer — NOT a neural decoder.
 */

export type OpsinId = 'chr2' | 'chrimsonr';

export type HardwareMode = 'simulated' | 'recorded_hil' | 'live_serial';

export interface OpsinSpec {
  id: OpsinId;
  name: string;
  peakWavelengthNm: number;
  spectralBandLabel: string;
  /** Approximate half-maximum spectral bandwidth (nm) for Gaussian-like approximation. */
  sigmaBlueNm: number;
  sigmaRedNm: number;
  /** Opening rate constant scaled at unit normalized irradiance (ms^-1). */
  kOnPerMs: number;
  /** Closing / deactivation rate constant (ms^-1). */
  kOffPerMs: number;
  /** Peak inward cation conductance proxy (pA equivalent at O=1, full expression). */
  gMaxPa: number;
  /** Representative wild-type-to-engineered coding sequence length (bp). */
  cdsLengthBp: number;
  description: string;
}

export interface RegulatoryElements {
  wpreEnabled: boolean;
  polyA: 'bGH-PolyA' | 'SV40-PolyA' | 'hGH-PolyA';
  kozakOptimized: boolean;
  notes?: string;
}

export interface ConstructConfig {
  /** Capsid / viral delivery vehicle. Always distinct from the opsin payload. */
  vectorCapsid: 'AAV2' | 'AAV2-7m8';
  /** Promoter driving expression in retinal ganglion cells (RGCs). */
  promoter: 'CAG' | 'hSyn' | 'SNCG' | 'mGluR6';
  /** Microbial opsin coding sequence (CDS) carried inside the AAV2 cassette. */
  opsinCds: OpsinId;
  /** Post-transcriptional regulatory elements (e.g., WPRE + PolyA). */
  regulatory: RegulatoryElements;
  /** Modeled transduction efficiency in [0, 1]. */
  transductionEfficiency: number;
  /** Toggle to compare engineered AAV2 construct vs. wild-type RGC (0% opsin). */
  expressionEnabled: boolean;
  /** Grid size N for the NxN simulated expression/receptive-field map. */
  gridSize: number;
}

export interface StimulusParams {
  wavelength_nm: number;
  frequency_hz: number;
  duty_cycle: number; // [0, 1]
  intensity_norm: number; // [0, 1]
  duration_ms: number;
  dt_ms: number;
}

export interface HilCalibration {
  /** Source of the optical calibration parameters. */
  source: HardwareMode;
  /** Relative optical attenuation factor applied to commanded irradiance [0, 1.2]. */
  attenuationFactor: number;
  /** Measured 10-90% LED optical rise time (ms). */
  riseMs: number;
  /** Measured 90-10% LED optical fall time (ms). */
  fallMs: number;
  /** Measured pulse-to-pulse timing jitter standard deviation (ms). */
  jitterMs: number;
  /** Optional measured pulse frequency (Hz) from photodiode telemetry. */
  measuredHz?: number;
  /** Optional note reminding users what the photodiode actually measures. */
  measurementScope: string;
}

export interface TelemetryPacket {
  seq: number;
  wavelength_nm: number;
  commanded_hz: number;
  commanded_duty: number;
  measured_hz: number;
  rise_ms: number;
  fall_ms: number;
  jitter_ms: number;
  adc_peak_norm: number;
  matrix_hex_8x8: string[];
  label?: string;
}

export interface ConstructSummary {
  isWildType: boolean;
  effectiveExpressionMean: number;
  cassetteArchitecture: string;
  estimatedTotalBp: number;
  aav2CapacityBp: number;
  fitsAav2Capacity: boolean;
  /** Explicit disclaimer: simulated map, not microscopy. */
  mapDisclaimer: string;
  /** Row-major NxN normalized opsin membrane expression density in [0, 1]. */
  expressionMap: number[][];
}

export interface LifParams {
  vRestMv: number;
  vThresholdMv: number;
  vResetMv: number;
  tauMMs: number;
  rMemMohm: number;
  refractoryMs: number;
}

export interface BiophysicsResult {
  opsinId: OpsinId;
  wavelengthNm: number;
  spectralSensitivity: number;
  isInPbmBand: boolean;
  pbmWarning: string | null;
  timeMs: number[];
  commandedLight: number[];
  effectiveLight: number[];
  openState: number[];
  photocurrentPa: number[];
  membraneVoltageMv: number[];
  spikeTimesMs: number[];
  spikeCount: number;
  firingRateHz: number;
  /** Optional baseline (un-calibrated commanded) spike count for HIL delta comparison. */
  commandedBaselineSpikeCount?: number;
  hilDeltaSpikes?: number;
}

export interface SweepPoint {
  x: number;
  label: string;
  spectralSensitivity: number;
  peakOpenState: number;
  spikeCount: number;
  firingRateHz: number;
  note?: string;
}

export interface FailureSweeps {
  wavelengthSweep: SweepPoint[];
  frequencySweep: SweepPoint[];
  expressionSweep: SweepPoint[];
  pbmContrast: {
    optogeneticPeakWavelengthNm: number;
    optogeneticSpikeCount: number;
    pbmWavelengthNm: number;
    pbmSpikeCount: number;
    explanation: string;
  };
}

export interface EncoderDecoderResult {
  gridSize: number;
  /** Normalized 8x8 (or NxN) input grayscale grid [0, 1]. */
  inputGrid: number[][];
  /** Per-pixel spike counts produced by the RGC grid. */
  spikeCountGrid: number[][];
  /** Reconstructed low-resolution perceptual buffer [0, 1]. */
  reconstructedGrid: number[][];
  /** Thresholded binary 8x8 frame [0 or 1]. */
  binaryGrid: number[][];
  /** 8 bytes formatted as uppercase 2-char hex strings (e.g. ["18","3C",...]). */
  matrixHex8x8: string[];
  /** Space-separated single-line hex string. */
  matrixHexString: string;
  mse: number;
  ssim: number;
  meanSpikesPerCell: number;
}

export interface SimulationResult {
  schemaVersion: string;
  timestampIso: string;
  construct: ConstructSummary;
  stimulus: StimulusParams;
  hilCalibration: HilCalibration;
  biophysics: BiophysicsResult;
  encoderDecoder?: EncoderDecoderResult;
}

export interface RunConfig {
  schemaVersion: string;
  app: 'OptoVision';
  createdAtIso: string;
  notes?: string;
  construct: ConstructConfig;
  stimulus: StimulusParams;
  hardwareMode: HardwareMode;
  selectedFixtureId?: string;
  presetPattern?: 'A' | 'E' | 'T';
  safetyBounds: {
    maxDutyCycle: number;
    maxFrequencyHz: number;
    maxIntensityNorm: number;
    minWavelengthNm: number;
    maxWavelengthNm: number;
  };
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  field: string;
  message: string;
}

export interface HilDeltaReport {
  packetSeq: number;
  wavelengthNm: number;
  commandedHz: number;
  measuredHz: number;
  frequencyErrorHz: number;
  frequencyErrorPct: number;
  commandedDuty: number;
  riseMs: number;
  fallMs: number;
  jitterMs: number;
  adcPeakNorm: number;
  attenuationPct: number;
  /** Time-aligned overlay for plotting commanded vs measured optical pulse. */
  timeMs: number[];
  commandedWave: number[];
  measuredWave: number[];
  scopeDisclaimer: string;
}

export interface SimulationInput {
  construct: ConstructConfig;
  stimulus: StimulusParams;
  hilCalibration?: HilCalibration;
  lifParams?: Partial<LifParams>;
}
