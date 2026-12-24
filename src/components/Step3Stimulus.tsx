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
      <div className="ov-section-head">
        <h2>Step 3 — Light Color &amp; Flashing Controls</h2>
        <p>
          Choose the light color (wavelength), how fast it flashes, how long each flash stays on,
          and how bright it is. Watch both charts update live.
        </p>
      </div>

      <div className="ov-split-12 ov-split-light">
        <div className="ov-stack-lg">
          <div className="ov-field">
            <div className="ov-row-between">
              <label htmlFor="ov-wl">Light Color (Wavelength)</label>
              <span className="ov-mono ov-text-primary">
                {stimulus.wavelength_nm} nm · Match: {(spectralSensitivity * 100).toFixed(0)}%
              </span>
            </div>
            <input
              id="ov-wl"
              type="range"
              min={380}
              max={1100}
              step={5}
              value={stimulus.wavelength_nm}
              onChange={(e) => onChange({ ...stimulus, wavelength_nm: Number(e.target.value) })}
            />
            <div className="ov-row-inline" style={{ marginTop: 6 }}>
              <button
                type="button"
                className={stimulus.wavelength_nm === 470 ? 'ov-btn ov-btn--sm ov-btn--primary' : 'ov-btn ov-btn--sm'}
                onClick={() => onChange({ ...stimulus, wavelength_nm: 470 })}
              >
                Blue (470 nm)
              </button>
              <button
                type="button"
                className={stimulus.wavelength_nm === 590 ? 'ov-btn ov-btn--sm ov-btn--secondary-solid' : 'ov-btn ov-btn--sm ov-btn--amber'}
                onClick={() => onChange({ ...stimulus, wavelength_nm: 590 })}
              >
                Amber (590 nm)
              </button>
              <button
                type="button"
                className={stimulus.wavelength_nm === 630 ? 'ov-btn ov-btn--sm ov-btn--secondary-solid' : 'ov-btn ov-btn--sm ov-btn--amber'}
                onClick={() => onChange({ ...stimulus, wavelength_nm: 630 })}
              >
                Red / PBM (630 nm)
              </button>
              <button
                type="button"
                className={stimulus.wavelength_nm === 660 ? 'ov-btn ov-btn--sm ov-btn--secondary-solid' : 'ov-btn ov-btn--sm ov-btn--amber'}
                onClick={() => onChange({ ...stimulus, wavelength_nm: 660 })}
              >
                Deep Red (660 nm)
              </button>
            </div>
          </div>

          {inPbm && (
            <div className="ov-notice ov-notice--pbm" role="alert">
              <strong>Deep Red / Infrared Zone ({stimulus.wavelength_nm} nm):</strong> Wavelengths
              between {PBM_BAND_MIN_NM}–{PBM_BAND_MAX_NM} nm are treated as PBM (metabolic light,
              not for triggering these light sensors), so the sensor response drops off sharply.
            </div>
          )}

          {issues
            .filter(
              (i) => i.field.startsWith('stimulus.') && i.level === 'warning' && !i.message.includes('PBM')
            )
            .map((issue) => (
              <div key={issue.message} className="ov-notice">
                {issue.message}
              </div>
            ))}

          <div className="ov-field">
            <div className="ov-row-between">
              <label htmlFor="ov-freq">Flash Speed (Frequency)</label>
              <span className="ov-mono">{stimulus.frequency_hz} Hz</span>
            </div>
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
            <div className="ov-row-between">
              <label htmlFor="ov-duty">Flash On-Time (Duty Cycle)</label>
              <span className="ov-mono">{(stimulus.duty_cycle * 100).toFixed(0)}%</span>
            </div>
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
            <div className="ov-row-between">
              <label htmlFor="ov-intensity">Brightness (Intensity)</label>
              <span className="ov-mono">{Math.round(stimulus.intensity_norm * 100)}%</span>
            </div>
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

        <div className="ov-stack-lg">
          <div className="ov-stack-sm">
            <div className="ov-row-between">
              <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>
                Live Flash Pattern &amp; Sensor Response (first 150 ms)
              </span>
              <div className="ov-row-inline ov-mono" style={{ fontSize: '0.76rem' }}>
                <span className="ov-text-primary">― Light pulse</span>
                <span className="ov-text-secondary">― Sensor open</span>
              </div>
            </div>
            <WaveformPlot
              title="Flash Pattern"
              yUnit="0–1"
              timeMs={preview.timeMs}
              yMin={0}
              yMax={1.05}
              width={640}
              height={165}
              series={[
                { label: 'Light flash', values: preview.commandedLight, color: '#38BDF8' },
                { label: 'Sensor open', values: preview.openState, color: '#FFB95F' },
              ]}
            />
          </div>

          <div className="ov-stack-sm">
            <div className="ov-row-between">
              <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>
                Normalized Color Sensitivity &amp; PBM Band
              </span>
              <div className="ov-row-inline ov-mono" style={{ fontSize: '0.76rem' }}>
                <span className="ov-text-primary">― ChR2 (~470 nm)</span>
                <span className="ov-text-secondary">--- ChrimsonR (~590 nm)</span>
              </div>
            </div>
            <SpectralPlot
              selectedOpsin={opsinId}
              selectedWavelengthNm={stimulus.wavelength_nm}
              width={640}
              height={180}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
