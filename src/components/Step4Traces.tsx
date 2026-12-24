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
      <h2>Step 4 — How the Eye Cell Responds</h2>

      <div className="ov-grid-3" style={{ marginBottom: 12 }}>
        <div className="ov-card">
          <div className="ov-muted">Color Match</div>
          <div className="ov-mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            {(biophysics.spectralSensitivity * 100).toFixed(0)}%
          </div>
        </div>
        <div className="ov-card">
          <div className="ov-muted">Total Signals Sent</div>
          <div className="ov-mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            {biophysics.spikeCount} ({biophysics.firingRateHz} Hz)
          </div>
        </div>
        <div className="ov-card">
          <div className="ov-muted">Hardware Difference</div>
          <div className="ov-mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            {biophysics.hilDeltaSpikes !== undefined
              ? `${biophysics.hilDeltaSpikes >= 0 ? '+' : ''}${biophysics.hilDeltaSpikes} signals`
              : 'None (simulation only)'}
          </div>
        </div>
      </div>

      {biophysics.pbmWarning && (
        <div className="ov-notice ov-notice--pbm">{biophysics.pbmWarning}</div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <div className="ov-muted" style={{ marginBottom: 4 }}>
            <strong>1. Light vs. Sensor Open:</strong> Shows when the light flashes on/off (blue)
            and how wide the light-sensor pore opens in response (orange).
          </div>
          <WaveformPlot
            title="Light Flash & Sensor Opening"
            yUnit="0–1"
            timeMs={biophysics.timeMs}
            yMin={0}
            yMax={1.05}
            series={[
              { label: 'Cmd light', values: biophysics.commandedLight, color: '#888888', dashed: true },
              { label: 'Eff light', values: biophysics.effectiveLight, color: '#0066cc' },
              { label: 'Open O(t)', values: biophysics.openState, color: '#cc5500' },
            ]}
          />
        </div>

        <div>
          <div className="ov-muted" style={{ marginBottom: 4 }}>
            <strong>2. Electrical Current:</strong> The tiny flow of electricity entering the eye
            cell while the sensor is open (dips lower = stronger push).
          </div>
          <WaveformPlot
            title="Incoming Cell Current"
            yUnit="pA"
            timeMs={biophysics.timeMs}
            series={[{ label: 'I_photo', values: biophysics.photocurrentPa, color: '#0088aa' }]}
          />
        </div>

        <div>
          <div className="ov-muted" style={{ marginBottom: 4 }}>
            <strong>3. Cell Voltage:</strong> How the cell charges up until it hits its firing
            threshold, sends a tall signal spike, and resets.
          </div>
          <WaveformPlot
            title="Cell Voltage"
            yUnit="mV"
            timeMs={biophysics.timeMs}
            yMin={-78}
            yMax={25}
            series={[{ label: 'V_m(t)', values: biophysics.membraneVoltageMv, color: '#111111' }]}
          />
        </div>

        <div>
          <div className="ov-muted" style={{ marginBottom: 4 }}>
            <strong>4. Signal Timeline (Raster):</strong> Each black vertical tick marks one signal
            sent toward the brain.
          </div>
          <RasterPlot spikeTimesMs={biophysics.spikeTimesMs} durationMs={durationMs} />
        </div>
      </div>

      <h3>Quick Comparison Tests</h3>
      <div className="ov-grid-3">
        <div>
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
                  <td className="ov-mono">
                    {pt.label} {pt.note ? '*' : ''}
                  </td>
                  <td className="ov-mono">{(pt.spectralSensitivity * 100).toFixed(0)}%</td>
                  <td className="ov-mono">{pt.spikeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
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
                  <td className="ov-mono">{pt.label}</td>
                  <td className="ov-mono">{pt.peakOpenState.toFixed(2)}</td>
                  <td className="ov-mono">{pt.spikeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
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
                  <td className="ov-mono">
                    {pt.label} {pt.note ? '(none)' : ''}
                  </td>
                  <td className="ov-mono">{pt.peakOpenState.toFixed(2)}</td>
                  <td className="ov-mono">{pt.spikeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
