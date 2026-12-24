import type {
  ConstructConfig,
  HilCalibration,
  OpsinId,
  OpsinSpec,
  RunConfig,
  StimulusParams,
  TelemetryPacket,
  ValidationIssue,
} from './types';

export const SCHEMA_VERSION = '1.0.0';

/** AAV2 single-stranded genome packaging limit (bp, including ITRs). */
export const AAV2_MAX_CAPACITY_BP = 4700;

/** Photobiomodulation (PBM) reference band (non-gating in opsin channel model). */
export const PBM_BAND_MIN_NM = 630;
export const PBM_BAND_MAX_NM = 1100;

/**
 * Curated biophysical reference specs for ChR2 and ChrimsonR.
 * Normalized values are designed for fast educational/prototype simulation
 * while preserving the qualitative spectral and kinetic differences:
 * - ChR2: cyan-blue (~470 nm), faster closing than slow mutants, higher scatter/phototoxicity risk in vivo.
 * - ChrimsonR: amber/red-shifted (~590 nm), slower closing/lower high-Hz ceiling, better tissue penetration.
 */
export const OPSIN_SPECS: Record<OpsinId, OpsinSpec> = {
  chr2: {
    id: 'chr2',
    name: 'ChR2 (Channelrhodopsin-2)',
    peakWavelengthNm: 470,
    spectralBandLabel: 'Cyan-blue (~470 nm)',
    sigmaBlueNm: 42,
    sigmaRedNm: 38,
    kOnPerMs: 0.42,
    kOffPerMs: 0.085,
    gMaxPa: 260,
    cdsLengthBp: 945,
    description:
      'Prototypical blue-light-gated microbial cation channel. Faster turn-off kinetics than many red-shifted variants, but peak excitation (~470 nm) carries higher scattering and phototoxicity considerations.',
  },
  chrimsonr: {
    id: 'chrimsonr',
    name: 'ChrimsonR',
    peakWavelengthNm: 590,
    spectralBandLabel: 'Amber / Red-shifted (~590 nm)',
    sigmaBlueNm: 55,
    sigmaRedNm: 36,
    kOnPerMs: 0.36,
    kOffPerMs: 0.055,
    gMaxPa: 240,
    cdsLengthBp: 1050,
    description:
      'Red-shifted channelrhodopsin engineered for faster kinetics than Chrimson. Peak excitation (~590 nm) improves tissue penetration and lowers blue-light hazard, though its deactivation tail limits very high-frequency tracking.',
  },
};

export const PROMOTER_LENGTH_BP: Record<ConstructConfig['promoter'], number> = {
  CAG: 1730,
  hSyn: 470,
  SNCG: 1450,
  mGluR6: 1200,
};

export const DEFAULT_CONSTRUCT: ConstructConfig = {
  vectorCapsid: 'AAV2',
  promoter: 'hSyn',
  opsinCds: 'chr2',
  regulatory: {
    wpreEnabled: true,
    polyA: 'bGH-PolyA',
    kozakOptimized: true,
    notes: 'AAV2 is the capsid delivery vehicle; expression cassette = Promoter + Opsin CDS + Regulatory Elements.',
  },
  transductionEfficiency: 0.78,
  expressionEnabled: true,
  gridSize: 8,
};

export const DEFAULT_STIMULUS: StimulusParams = {
  wavelength_nm: 470,
  frequency_hz: 20,
  duty_cycle: 0.5,
  intensity_norm: 0.85,
  duration_ms: 400,
  dt_ms: 0.5,
};

export const DEFAULT_HIL_CALIBRATION: HilCalibration = {
  source: 'simulated',
  attenuationFactor: 1.0,
  riseMs: 0.15,
  fallMs: 0.15,
  jitterMs: 0.0,
  measurementScope:
    'Simulated optical pulse (₹0 software mode). In HIL mode, an amplified photodiode measures optical timing/intensity only — NOT biological action potentials.',
};

export const DEFAULT_SAFETY_BOUNDS: RunConfig['safetyBounds'] = {
  maxDutyCycle: 0.85,
  maxFrequencyHz: 100,
  maxIntensityNorm: 1.0,
  minWavelengthNm: 380,
  maxWavelengthNm: 1100,
};

export function createDefaultRunConfig(overrides?: Partial<RunConfig>): RunConfig {
  return {
    schemaVersion: SCHEMA_VERSION,
    app: 'OptoVision',
    createdAtIso: new Date().toISOString(),
    notes: 'Software-first Round 1 MVP configuration export.',
    construct: { ...DEFAULT_CONSTRUCT, regulatory: { ...DEFAULT_CONSTRUCT.regulatory } },
    stimulus: { ...DEFAULT_STIMULUS },
    hardwareMode: 'simulated',
    selectedFixtureId: 'chr2_470nm',
    presetPattern: 'A',
    safetyBounds: { ...DEFAULT_SAFETY_BOUNDS },
    ...overrides,
  };
}

export function validateRunConfig(config: RunConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { stimulus, construct, safetyBounds } = config;

  if (stimulus.wavelength_nm < safetyBounds.minWavelengthNm || stimulus.wavelength_nm > safetyBounds.maxWavelengthNm) {
    issues.push({
      level: 'error',
      field: 'stimulus.wavelength_nm',
      message: `Wavelength ${stimulus.wavelength_nm} nm is outside bounds [${safetyBounds.minWavelengthNm}, ${safetyBounds.maxWavelengthNm}] nm.`,
    });
  }

  if (stimulus.wavelength_nm >= PBM_BAND_MIN_NM && stimulus.wavelength_nm <= PBM_BAND_MAX_NM) {
    issues.push({
      level: 'warning',
      field: 'stimulus.wavelength_nm',
      message: `Wavelength ${stimulus.wavelength_nm} nm is in the PBM reference band (${PBM_BAND_MIN_NM}-${PBM_BAND_MAX_NM} nm): metabolic modulation regime, NOT direct optogenetic channel gating.`,
    });
  }

  if (stimulus.duty_cycle < 0 || stimulus.duty_cycle > 1) {
    issues.push({
      level: 'error',
      field: 'stimulus.duty_cycle',
      message: `Duty cycle ${stimulus.duty_cycle} must be within [0, 1].`,
    });
  } else if (stimulus.duty_cycle > safetyBounds.maxDutyCycle) {
    issues.push({
      level: 'warning',
      field: 'stimulus.duty_cycle',
      message: `Duty cycle ${(stimulus.duty_cycle * 100).toFixed(0)}% exceeds safety guideline (${(safetyBounds.maxDutyCycle * 100).toFixed(0)}%).`,
    });
  }

  if (stimulus.frequency_hz <= 0 || stimulus.frequency_hz > safetyBounds.maxFrequencyHz) {
    issues.push({
      level: 'error',
      field: 'stimulus.frequency_hz',
      message: `Frequency ${stimulus.frequency_hz} Hz must be in (0, ${safetyBounds.maxFrequencyHz}] Hz.`,
    });
  }

  if (stimulus.intensity_norm < 0 || stimulus.intensity_norm > safetyBounds.maxIntensityNorm) {
    issues.push({
      level: 'error',
      field: 'stimulus.intensity_norm',
      message: `Normalized intensity ${stimulus.intensity_norm} must be within [0, ${safetyBounds.maxIntensityNorm}].`,
    });
  }

  if (construct.transductionEfficiency < 0 || construct.transductionEfficiency > 1) {
    issues.push({
      level: 'error',
      field: 'construct.transductionEfficiency',
      message: `Transduction efficiency must be within [0, 1].`,
    });
  }

  if (construct.gridSize < 4 || construct.gridSize > 32) {
    issues.push({
      level: 'warning',
      field: 'construct.gridSize',
      message: `Grid size ${construct.gridSize} is unusual; recommended range is 4-32 (8x8 default for MAX7219 export).`,
    });
  }

  return issues;
}

export function exportRunConfigJson(config: RunConfig): string {
  const payload: RunConfig = {
    ...config,
    schemaVersion: SCHEMA_VERSION,
    app: 'OptoVision',
    createdAtIso: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseRunConfigJson(raw: string): {
  config: RunConfig | null;
  issues: ValidationIssue[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      config: null,
      issues: [
        {
          level: 'error',
          field: 'json',
          message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
        },
      ],
    };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return {
      config: null,
      issues: [{ level: 'error', field: 'root', message: 'Run Config must be a JSON object.' }],
    };
  }

  const obj = parsed as Partial<RunConfig>;
  if (!obj.construct || !obj.stimulus) {
    return {
      config: null,
      issues: [
        {
          level: 'error',
          field: 'schema',
          message: 'Run Config JSON must contain "construct" and "stimulus" objects.',
        },
      ],
    };
  }

  const merged: RunConfig = {
    ...createDefaultRunConfig(),
    ...obj,
    construct: {
      ...DEFAULT_CONSTRUCT,
      ...obj.construct,
      regulatory: {
        ...DEFAULT_CONSTRUCT.regulatory,
        ...(obj.construct.regulatory ?? {}),
      },
    },
    stimulus: {
      ...DEFAULT_STIMULUS,
      ...obj.stimulus,
    },
    safetyBounds: {
      ...DEFAULT_SAFETY_BOUNDS,
      ...(obj.safetyBounds ?? {}),
    },
  };

  if (merged.construct.opsinCds !== 'chr2' && merged.construct.opsinCds !== 'chrimsonr') {
    return {
      config: null,
      issues: [
        {
          level: 'error',
          field: 'construct.opsinCds',
          message: `Unsupported opsinCds "${String(merged.construct.opsinCds)}". Expected "chr2" or "chrimsonr".`,
        },
      ],
    };
  }

  return { config: merged, issues: validateRunConfig(merged) };
}

export function isValidTelemetryPacket(value: unknown): value is TelemetryPacket {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.seq === 'number' &&
    typeof p.wavelength_nm === 'number' &&
    typeof p.commanded_hz === 'number' &&
    typeof p.commanded_duty === 'number' &&
    typeof p.measured_hz === 'number' &&
    typeof p.rise_ms === 'number' &&
    typeof p.fall_ms === 'number' &&
    typeof p.jitter_ms === 'number' &&
    typeof p.adc_peak_norm === 'number' &&
    Array.isArray(p.matrix_hex_8x8) &&
    p.matrix_hex_8x8.length === 8 &&
    p.matrix_hex_8x8.every((h) => typeof h === 'string')
  );
}
