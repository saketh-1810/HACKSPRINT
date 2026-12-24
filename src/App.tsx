import { useMemo, useState } from 'react';
import { Step1OpsinSelect } from './components/Step1OpsinSelect';
import { Step2Construct } from './components/Step2Construct';
import { Step3Stimulus } from './components/Step3Stimulus';
import { Step4Traces } from './components/Step4Traces';
import { Step5And6Vision } from './components/Step5And6Vision';
import { Step7HilBridge } from './components/Step7HilBridge';
import { OPSIN_SPECS, createDefaultRunConfig, validateRunConfig } from './domain/schemas';
import type {
  ConstructConfig,
  HardwareMode,
  OpsinId,
  RunConfig,
  StimulusParams,
  TelemetryPacket,
} from './domain/types';
import { evaluateConstruct } from './engine/bioinformatics';
import { runFailureModeSweeps, simulateBiophysics } from './engine/biophysics';
import { getPresetGrid, resampleGrid, runEncoderDecoder } from './engine/encoderDecoder';
import {
  getDefaultSimulatedCalibration,
  getFixtureById,
  telemetryToCalibration,
} from './hardware/hilBridge';

const STEPS = [
  { id: 1, label: '1. Sensor' },
  { id: 2, label: '2. Setup' },
  { id: 3, label: '3. Light' },
  { id: 4, label: '4. Response' },
  { id: 5, label: '5–6. Preview' },
  { id: 7, label: '7. Hardware' },
] as const;

type StepId = (typeof STEPS)[number]['id'];

export default function App() {
  const [activeStep, setActiveStep] = useState<StepId>(1);
  const [config, setConfig] = useState<RunConfig>(() => createDefaultRunConfig());
  const [livePacket, setLivePacket] = useState<TelemetryPacket | null>(null);
  const [customGrid, setCustomGrid] = useState<number[][] | null>(null);
  const [inputSourceLabel, setInputSourceLabel] = useState<string>('Preset "A"');

  const validationIssues = useMemo(() => validateRunConfig(config), [config]);

  // Stage 1: Construct & Expression
  const constructSummary = useMemo(
    () => evaluateConstruct(config.construct),
    [config.construct]
  );

  // Active HIL Telemetry & Calibration Hook
  const activePacket = useMemo<TelemetryPacket | null>(() => {
    if (config.hardwareMode === 'recorded_hil') {
      return getFixtureById(config.selectedFixtureId ?? 'chr2_470nm').packet;
    }
    if (config.hardwareMode === 'live_serial') {
      return livePacket ?? getFixtureById(config.selectedFixtureId ?? 'chr2_470nm').packet;
    }
    return null;
  }, [config.hardwareMode, config.selectedFixtureId, livePacket]);

  const hilCalibration = useMemo(() => {
    if (config.hardwareMode === 'simulated' || !activePacket) {
      return getDefaultSimulatedCalibration();
    }
    return telemetryToCalibration(activePacket, config.hardwareMode);
  }, [config.hardwareMode, activePacket]);

  // Stage 2: Biophysics & Failure-Mode Sweeps
  const biophysics = useMemo(
    () =>
      simulateBiophysics(
        config.construct.opsinCds,
        config.stimulus,
        constructSummary.effectiveExpressionMean,
        hilCalibration
      ),
    [config.construct.opsinCds, config.stimulus, constructSummary.effectiveExpressionMean, hilCalibration]
  );

  const sweeps = useMemo(
    () =>
      runFailureModeSweeps(
        config.construct.opsinCds,
        config.stimulus,
        constructSummary.effectiveExpressionMean,
        hilCalibration
      ),
    [config.construct.opsinCds, config.stimulus, constructSummary.effectiveExpressionMean, hilCalibration]
  );

  // Stage 3: Image-to-Spike & 8x8 Reconstruction
  const activeInputGrid = useMemo(() => {
    if (customGrid) {
      return customGrid.length === config.construct.gridSize
        ? customGrid
        : resampleGrid(customGrid, config.construct.gridSize);
    }
    return getPresetGrid(config.presetPattern ?? 'A', config.construct.gridSize);
  }, [customGrid, config.presetPattern, config.construct.gridSize]);

  const encoderResult = useMemo(
    () =>
      runEncoderDecoder(
        activeInputGrid,
        constructSummary.expressionMap,
        config.construct.opsinCds,
        config.stimulus,
        hilCalibration
      ),
    [activeInputGrid, constructSummary.expressionMap, config.construct.opsinCds, config.stimulus, hilCalibration]
  );

  const handleSelectOpsin = (opsinId: OpsinId) => {
    setConfig((prev) => ({
      ...prev,
      construct: { ...prev.construct, opsinCds: opsinId },
      stimulus: {
        ...prev.stimulus,
        wavelength_nm: OPSIN_SPECS[opsinId].peakWavelengthNm,
      },
    }));
  };

  const handleConstructChange = (construct: ConstructConfig) => {
    setConfig((prev) => ({ ...prev, construct }));
  };

  const handleStimulusChange = (stimulus: StimulusParams) => {
    setConfig((prev) => ({ ...prev, stimulus }));
  };

  const handleChangeMode = (hardwareMode: HardwareMode) => {
    setConfig((prev) => ({ ...prev, hardwareMode }));
  };

  const handleSelectFixture = (fixtureId: string) => {
    setConfig((prev) => ({ ...prev, selectedFixtureId: fixtureId }));
  };

  const handleSelectPreset = (pattern: 'A' | 'E' | 'T') => {
    setCustomGrid(null);
    setInputSourceLabel(`Preset "${pattern}"`);
    setConfig((prev) => ({ ...prev, presetPattern: pattern }));
  };

  const handleCustomGrid = (grid: number[][], label: string) => {
    setCustomGrid(grid);
    setInputSourceLabel(label);
  };

  const stepIndex = STEPS.findIndex((s) => s.id === activeStep);

  return (
    <div className="ov-app">
      <header className="ov-header">
        <h1>OptoVision — Vision Restoration Simulator</h1>
        <div className="ov-muted">
          Light Sensor: <strong>{config.construct.opsinCds === 'chr2' ? 'ChR2 (Blue)' : 'ChrimsonR (Amber/Red)'}</strong> ·{' '}
          Light Color: <strong>{config.stimulus.wavelength_nm} nm</strong> ·{' '}
          Mode: <strong>
            {config.hardwareMode === 'simulated'
              ? 'Simulation Only'
              : config.hardwareMode === 'recorded_hil'
                ? 'Saved Samples'
                : 'Live USB'}
          </strong>
        </div>
      </header>

      <nav className="ov-step-nav" role="tablist" aria-label="OptoVision steps">
        {STEPS.map((step) => (
          <button
            key={step.id}
            type="button"
            role="tab"
            aria-selected={activeStep === step.id}
            className="ov-step-tab"
            onClick={() => setActiveStep(step.id)}
          >
            {step.label}
          </button>
        ))}
        <button
          type="button"
          className="ov-btn ov-btn--reset"
          style={{ marginLeft: 'auto' }}
          onClick={() => {
            setConfig(createDefaultRunConfig());
            setCustomGrid(null);
            setLivePacket(null);
            setInputSourceLabel('Preset "A"');
          }}
        >
          Reset
        </button>
      </nav>

      <main>
        {activeStep === 1 && (
          <Step1OpsinSelect
            selectedOpsin={config.construct.opsinCds}
            onSelectOpsin={handleSelectOpsin}
          />
        )}

        {activeStep === 2 && (
          <Step2Construct
            construct={config.construct}
            summary={constructSummary}
            onChange={handleConstructChange}
          />
        )}

        {activeStep === 3 && (
          <Step3Stimulus
            opsinId={config.construct.opsinCds}
            stimulus={config.stimulus}
            spectralSensitivity={biophysics.spectralSensitivity}
            issues={validationIssues}
            onChange={handleStimulusChange}
          />
        )}

        {activeStep === 4 && <Step4Traces biophysics={biophysics} sweeps={sweeps} />}

        {activeStep === 5 && (
          <Step5And6Vision
            gridSize={config.construct.gridSize}
            presetPattern={config.presetPattern ?? 'A'}
            result={encoderResult}
            onSelectPreset={handleSelectPreset}
            onCustomGrid={handleCustomGrid}
            inputSourceLabel={inputSourceLabel}
          />
        )}

        {activeStep === 7 && (
          <Step7HilBridge
            hardwareMode={config.hardwareMode}
            selectedFixtureId={config.selectedFixtureId ?? 'chr2_470nm'}
            activePacket={activePacket}
            onChangeMode={handleChangeMode}
            onSelectFixture={handleSelectFixture}
            onLivePacket={(pkt) => setLivePacket(pkt)}
          />
        )}

        <div className="ov-step-actions">
          <button
            type="button"
            className="ov-btn"
            disabled={stepIndex <= 0}
            onClick={() => setActiveStep(STEPS[stepIndex - 1].id)}
          >
            ← Previous Step
          </button>
          <button
            type="button"
            className="ov-btn ov-btn--primary"
            disabled={stepIndex >= STEPS.length - 1}
            onClick={() => setActiveStep(STEPS[stepIndex + 1].id)}
          >
            Next Step →
          </button>
        </div>
      </main>
    </div>
  );
}
