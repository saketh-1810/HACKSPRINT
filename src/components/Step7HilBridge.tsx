import { useEffect, useRef, useState } from 'react';
import type { HardwareMode, HilDeltaReport, TelemetryPacket } from '../domain/types';
import {
  HIL_FIXTURES,
  buildHilDeltaReport,
  isWebSerialSupported,
  startSerialTelemetryStream,
  type SerialStreamHandle,
} from '../hardware/hilBridge';
import { WaveformPlot } from './plots/WaveformPlot';

interface Step7HilBridgeProps {
  hardwareMode: HardwareMode;
  selectedFixtureId: string;
  activePacket: TelemetryPacket | null;
  onChangeMode: (mode: HardwareMode) => void;
  onSelectFixture: (fixtureId: string) => void;
  onLivePacket: (packet: TelemetryPacket) => void;
}

export function Step7HilBridge({
  hardwareMode,
  selectedFixtureId,
  activePacket,
  onChangeMode,
  onSelectFixture,
  onLivePacket,
}: Step7HilBridgeProps) {
  const [serialStatus, setSerialStatus] = useState('Disconnected.');
  const [isStreaming, setIsStreaming] = useState(false);
  const handleRef = useRef<SerialStreamHandle | null>(null);

  useEffect(() => {
    return () => {
      void handleRef.current?.stop();
    };
  }, []);

  const handleConnect = async (forceMock = false) => {
    try {
      const handle = await startSerialTelemetryStream(
        (pkt) => onLivePacket(pkt),
        (status) => setSerialStatus(status),
        { forceMock, baseFixtureId: selectedFixtureId }
      );
      handleRef.current = handle;
      setIsStreaming(true);
    } catch (err) {
      setSerialStatus(`Connection failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDisconnect = async () => {
    await handleRef.current?.stop();
    handleRef.current = null;
    setIsStreaming(false);
  };

  const delta: HilDeltaReport | null = activePacket ? buildHilDeltaReport(activePacket) : null;
  const serialSupported = isWebSerialSupported();

  return (
    <section className="ov-panel" aria-label="Step 7 Hardware Test">
      <h2>Step 7 — Compare With Real Light</h2>
      <p className="ov-muted">
        See how real LED delays and dimming compare to ideal flashes. The light sensor only checks
        the <em>light itself</em> (timing and brightness).
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <button
          type="button"
          className={hardwareMode === 'simulated' ? 'ov-btn ov-btn--primary' : 'ov-btn'}
          onClick={() => onChangeMode('simulated')}
        >
          Simulation Only
        </button>
        <button
          type="button"
          className={hardwareMode === 'recorded_hil' ? 'ov-btn ov-btn--primary' : 'ov-btn'}
          onClick={() => onChangeMode('recorded_hil')}
        >
          Saved Samples
        </button>
        <button
          type="button"
          className={hardwareMode === 'live_serial' ? 'ov-btn ov-btn--primary' : 'ov-btn'}
          onClick={() => onChangeMode('live_serial')}
        >
          Live USB
        </button>
      </div>

      {hardwareMode === 'simulated' && (
        <div className="ov-card">
          <strong>Ideal Simulation Mode</strong>
          <p className="ov-muted" style={{ margin: '6px 0 0 0' }}>
            No hardware needed. Uses crisp, instant on/off light flashes.
          </p>
        </div>
      )}

      {hardwareMode === 'recorded_hil' && (
        <div className="ov-card" style={{ marginBottom: 14 }}>
          <div className="ov-field" style={{ marginBottom: 8 }}>
            <label htmlFor="ov-fixture">Pick a Saved Light Sample</label>
            <select
              id="ov-fixture"
              value={selectedFixtureId}
              onChange={(e) => onSelectFixture(e.target.value)}
            >
              {HIL_FIXTURES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title} ({f.packet.commanded_hz} flashes/sec)
                </option>
              ))}
            </select>
          </div>
          <div className="ov-muted">
            {HIL_FIXTURES.find((f) => f.id === selectedFixtureId)?.description}
          </div>
        </div>
      )}

      {hardwareMode === 'live_serial' && (
        <div className="ov-card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            {!isStreaming ? (
              <>
                <button
                  type="button"
                  className="ov-btn ov-btn--primary"
                  disabled={!serialSupported}
                  onClick={() => void handleConnect(false)}
                >
                  Plug In &amp; Connect
                </button>
                <button type="button" className="ov-btn" onClick={() => void handleConnect(true)}>
                  Try Demo Stream
                </button>
              </>
            ) : (
              <button type="button" className="ov-btn" onClick={() => void handleDisconnect()}>
                Disconnect
              </button>
            )}
          </div>
          <div className="ov-muted">
            USB supported here: <strong>{serialSupported ? 'Yes' : 'No (use Demo Stream)'}</strong> |{' '}
            <span className="ov-mono">{serialStatus}</span>
          </div>
        </div>
      )}

      {delta && activePacket && (
        <>
          <h3>Expected vs. Real Light (Sample #{delta.packetSeq})</h3>
          <div className="ov-grid-3" style={{ marginBottom: 12 }}>
            <div className="ov-card">
              <div className="ov-muted">Blink Speed Difference</div>
              <div className="ov-mono" style={{ fontWeight: 700 }}>
                {delta.measuredHz} vs {delta.commandedHz} /sec ({delta.frequencyErrorPct}%)
              </div>
            </div>
            <div className="ov-card">
              <div className="ov-muted">Delay &amp; Timing Wobble</div>
              <div className="ov-mono" style={{ fontWeight: 700 }}>
                on {delta.riseMs}ms · off {delta.fallMs}ms · ±{delta.jitterMs}ms
              </div>
            </div>
            <div className="ov-card">
              <div className="ov-muted">Brightness Lost</div>
              <div className="ov-mono" style={{ fontWeight: 700 }}>
                {delta.attenuationPct}% ({Math.round(delta.adcPeakNorm * 100)}% peak)
              </div>
            </div>
          </div>

          <WaveformPlot
            title={`Expected vs. Real Flash — ${delta.wavelengthNm} nm`}
            yUnit="0–1"
            timeMs={delta.timeMs}
            yMin={0}
            yMax={1.1}
            series={[
              { label: 'Expected', values: delta.commandedWave, color: '#666666', dashed: true },
              { label: 'Real Light', values: delta.measuredWave, color: '#cc5500' },
            ]}
          />

          <details style={{ marginTop: 12 }}>
            <summary style={{ cursor: 'pointer' }}>Show Raw Details</summary>
            <pre className="ov-card ov-mono" style={{ overflowX: 'auto', fontSize: '0.82rem' }}>
              {JSON.stringify(activePacket, null, 2)}
            </pre>
          </details>
        </>
      )}
    </section>
  );
}
