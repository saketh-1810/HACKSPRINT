import type { BiophysicsResult, FailureSweeps } from '../domain/types';
import { RasterPlot } from './plots/RasterPlot';
import { WaveformPlot } from './plots/WaveformPlot';

interface Step4TracesProps {
  biophysics: BiophysicsResult;
  sweeps: FailureSweeps;
}

export function Step4Traces({ biophysics, sweeps }: Step4TracesProps) {
  const durationMs = biophysics.timeMs[biophysics.timeMs.length - 1] ?? 400;

  return (
    <section className="ov-panel" aria-label="Step 4 Eye Response Graphs">
      <div className="ov-section-head">
        <h2>Step 4 — How the Eye Cell Responds</h2>
      </div>

      <div className="ov-grid-3">
        <div className="ov-kpi">
          <span className="ov-kpi-label">Color Match</span>
          <span className="ov-kpi-value ov-text-primary">
            {(biophysics.spectralSensitivity * 100).toFixed(0)}%
          </span>
        </div>
        <div className="ov-kpi">
          <span className="ov-kpi-label">Total Signals Sent</span>
          <span className="ov-kpi-value">
            {biophysics.spikeCount} ({biophysics.firingRateHz} Hz)
          </span>
        </div>
        <div className="ov-kpi">
          <span className="ov-kpi-label">Hardware Difference</span>
          <span className="ov-kpi-value ov-muted">
            {biophysics.hilDeltaSpikes !== undefined
              ? `${biophysics.hilDeltaSpikes >= 0 ? '+' : ''}${biophysics.hilDeltaSpikes} signals`
              : 'None (simulation only)'}
          </span>
        </div>
      </div>

      {biophysics.pbmWarning && (
        <div className="ov-notice ov-notice--pbm">{biophysics.pbmWarning}</div>
      )}

      <div className="ov-stack-lg">
        <div className="ov-stack-sm">
          <div className="ov-muted" style={{ fontSize: '0.84rem' }}>
            <strong style={{ color: 'var(--ov-text)' }}>1. Light vs. Sensor Open:</strong> Shows
            when the light flashes on/off (blue) and how wide the light-sensor pore opens in
            response (amber).
          </div>
          <WaveformPlot
            title="Light Flash & Sensor Opening"
            yUnit="0–1"
            timeMs={biophysics.timeMs}
            yMin={0}
            yMax={1.05}
            series={[
              { label: 'Cmd light', values: biophysics.commandedLight, color: '#87929A', dashed: true },
              { label: 'Eff light', values: biophysics.effectiveLight, color: '#38BDF8' },
              { label: 'Open O(t)', values: biophysics.openState, color: '#FFB95F' },
            ]}
          />
        </div>

        <div className="ov-stack-sm">
          <div className="ov-muted" style={{ fontSize: '0.84rem' }}>
            <strong style={{ color: 'var(--ov-text)' }}>2. Electrical Current:</strong> The tiny
            flow of electricity entering the eye cell while the sensor is open (dips lower =
            stronger push).
          </div>
          <WaveformPlot
            title="Incoming Cell Current"
            yUnit="pA"
            timeMs={biophysics.timeMs}
            series={[{ label: 'I_photo', values: biophysics.photocurrentPa, color: '#38BDF8' }]}
          />
        </div>

        <div className="ov-stack-sm">
          <div className="ov-muted" style={{ fontSize: '0.84rem' }}>
            <strong style={{ color: 'var(--ov-text)' }}>3. Cell Voltage:</strong> How the cell
            charges up until it hits its firing threshold, sends a tall signal spike, and resets.
          </div>
          <WaveformPlot
            title="Cell Voltage"
            yUnit="mV"
            timeMs={biophysics.timeMs}
            yMin={-78}
            yMax={25}
            series={[{ label: 'V_m(t)', values: biophysics.membraneVoltageMv, color: '#E1E2E8' }]}
          />
        </div>

        <div className="ov-stack-sm">
          <div className="ov-muted" style={{ fontSize: '0.84rem' }}>
            <strong style={{ color: 'var(--ov-text)' }}>4. Signal Timeline (Raster):</strong> Each
            blue vertical tick marks one signal sent toward the brain.
          </div>
          <RasterPlot spikeTimesMs={biophysics.spikeTimesMs} durationMs={durationMs} />
        </div>
      </div>

      <div className="ov-stack-md">
        <h3>Quick Comparison Tests</h3>
        <div className="ov-grid-3">
          <table className="ov-table">
            <thead>
              <tr>
                <th>Color</th>
                <th>Match</th>
                <th>Signals</th>
              </tr>
            </thead>
            <tbody>
              {sweeps.wavelengthSweep.map((pt) => (
                <tr key={pt.x}>
                  <td className={pt.note ? 'ov-text-secondary' : undefined}>
                    {pt.label} {pt.note ? '*' : ''}
                  </td>
                  <td>{(pt.spectralSensitivity * 100).toFixed(0)}%</td>
                  <td>{pt.spikeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="ov-table">
            <thead>
              <tr>
                <th>Flash Speed</th>
                <th>Peak Open</th>
                <th>Signals</th>
              </tr>
            </thead>
            <tbody>
              {sweeps.frequencySweep.map((pt) => (
                <tr key={pt.x}>
                  <td>{pt.label}</td>
                  <td>{pt.peakOpenState.toFixed(2)}</td>
                  <td>{pt.spikeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="ov-table">
            <thead>
              <tr>
                <th>Coverage</th>
                <th>Peak Open</th>
                <th>Signals</th>
              </tr>
            </thead>
            <tbody>
              {sweeps.expressionSweep.map((pt) => (
                <tr key={pt.x}>
                  <td className={pt.note ? 'ov-text-error' : undefined}>
                    {pt.label} {pt.note ? '(none)' : ''}
                  </td>
                  <td>{pt.peakOpenState.toFixed(2)}</td>
                  <td>{pt.spikeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
