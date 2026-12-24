import { useMemo } from 'react';
import { PBM_BAND_MAX_NM, PBM_BAND_MIN_NM } from '../domain/schemas';
import type { OpsinId, StimulusParams, ValidationIssue } from '../domain/types';
import { isWavelengthInPbmBand, simulateBiophysics } from '../engine/biophysics';
import { SpectralPlot } from './plots/SpectralPlot';
import { WaveformPlot } from './plots/WaveformPlot';

interface Step3StimulusProps {
  opsinId: OpsinId;
  stimulus: StimulusParams;
  spectralSensitivity: number;
  issues: ValidationIssue[];
  onChange: (next: StimulusParams) => void;
}

export function Step3Stimulus({
  opsinId,
  stimulus,
  spectralSensitivity,
  issues,
  onChange,
}: Step3StimulusProps) {
  const inPbm = isWavelengthInPbmBand(stimulus.wavelength_nm);

  // Live preview of the pulse train & sensor opening response so every slider visibly updates the graph.
  const preview = useMemo(
    () =>
      simulateBiophysics(
        opsinId,
        { ...stimulus, duration_ms: 150, dt_ms: 0.5 },
        0.85,
        undefined,
        undefined,
        false
      ),
    [opsinId, stimulus]
  );

  return (
    <section className="ov-panel" aria-label="Step 3 Light Controls">
      <h2>Step 3 — Light Color &amp; Flashing Controls</h2>
      <p className="ov-muted">
        Choose the light color (wavelength), how fast it flashes, how long each flash stays on, and
        how bright it is. Watch both charts update live.
      </p>

      {inPbm && (
        <div className="ov-notice ov-notice--pbm" role="alert">
          <strong>Deep Red / Infrared Zone ({stimulus.wavelength_nm} nm):</strong> Wavelengths
          between {PBM_BAND_MIN_NM}–{PBM_BAND_MAX_NM} nm are treated as PBM (metabolic light, not
          for triggering these light sensors), so the sensor response drops off sharply.
        </div>
      )}

      {issues
        .filter((i) => i.field.startsWith('stimulus.') && i.level === 'warning' && !i.message.includes('PBM'))
        .map((issue) => (
          <div key={issue.message} className="ov-notice">
            {issue.message}
          </div>
        ))}

      <div className="ov-grid-2">
        <div>
          <div className="ov-field">
            <label htmlFor="ov-wl">
              Light Color (Wavelength): <span className="ov-mono">{stimulus.wavelength_nm} nm</span>{' '}
              — Sensor match: <span className="ov-mono">{(spectralSensitivity * 100).toFixed(0)}%</span>
            </label>
            <input
              id="ov-wl"
              type="range"
              min={380}
              max={1100}
              step={5}
              value={stimulus.wavelength_nm}
              onChange={(e) => onChange({ ...stimulus, wavelength_nm: Number(e.target.value) })}
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              <button type="button" className="ov-btn" onClick={() => onChange({ ...stimulus, wavelength_nm: 470 })}>
                Blue (470 nm)
              </button>
              <button type="button" className="ov-btn" onClick={() => onChange({ ...stimulus, wavelength_nm: 590 })}>
                Amber (590 nm)
              </button>
              <button type="button" className="ov-btn" onClick={() => onChange({ ...stimulus, wavelength_nm: 630 })}>
                Red / PBM (630 nm)
              </button>
              <button type="button" className="ov-btn" onClick={() => onChange({ ...stimulus, wavelength_nm: 660 })}>
                Deep Red (660 nm)
              </button>
            </div>
          </div>

          <div className="ov-field">
            <label htmlFor="ov-freq">
              Flash Speed (Frequency): <span className="ov-mono">{stimulus.frequency_hz} Hz</span>
            </label>
            <input
              id="ov-freq"
              type="range"
              min={1}
              max={100}
              step={1}
              value={stimulus.frequency_hz}
              onChange={(e) => onChange({ ...stimulus, frequency_hz: Number(e.target.value) })}
            />
          </div>

          <div className="ov-field">
            <label htmlFor="ov-duty">
              Flash On-Time (Duty Cycle): <span className="ov-mono">{(stimulus.duty_cycle * 100).toFixed(0)}%</span>
            </label>
            <input
              id="ov-duty"
              type="range"
              min={0.05}
              max={0.95}
              step={0.05}
              value={stimulus.duty_cycle}
              onChange={(e) => onChange({ ...stimulus, duty_cycle: Number(e.target.value) })}
            />
          </div>

          <div className="ov-field">
            <label htmlFor="ov-intensity">
              Brightness (Intensity): <span className="ov-mono">{Math.round(stimulus.intensity_norm * 100)}%</span>
            </label>
            <input
              id="ov-intensity"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={stimulus.intensity_norm}
              onChange={(e) => onChange({ ...stimulus, intensity_norm: Number(e.target.value) })}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <WaveformPlot
            title="Live Flash Pattern & Sensor Response (first 150 ms)"
            yUnit="level"
            timeMs={preview.timeMs}
            yMin={0}
            yMax={1.05}
            width={520}
            height={155}
            series={[
              { label: 'Light flash', values: preview.commandedLight, color: '#0066cc' },
              { label: 'Sensor open', values: preview.openState, color: '#cc5500' },
            ]}
          />
          <SpectralPlot
            selectedOpsin={opsinId}
            selectedWavelengthNm={stimulus.wavelength_nm}
            width={520}
            height={180}
          />
        </div>
      </div>
    </section>
  );
}
