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
      <div className="ov-section-head">
        <h2>Step 7 — Compare With Real Light</h2>
        <p>
          See how real LED delays and dimming compare to ideal flashes. The light sensor only checks
          the <em>light itself</em> (timing and brightness).
        </p>
      </div>

      <div className="ov-stack-md">
        <div className="ov-row-inline">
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
          <div className="ov-notice">
            <strong style={{ color: 'var(--ov-text)' }}>Ideal Simulation Mode:</strong> No hardware
            needed. Uses crisp, instant on/off light flashes.
          </div>
        )}

        {hardwareMode === 'recorded_hil' && (
          <div className="ov-stack-sm" style={{ maxWidth: 460 }}>
            <div className="ov-field">
              <label htmlFor="ov-fixture">Pick a Saved Light Sample</label>
              <select
                id="ov-fixture"
                value={selectedFixtureId}
                onChange={(e) => onSelectFixture(e.target.value)}
              >
                {HIL_FIXTURES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title.includes('Hz') ? f.title : `${f.title} (${f.packet.commanded_hz} flashes/sec)`}
                  </option>
                ))}
              </select>
            </div>
            <div className="ov-muted" style={{ fontSize: '0.84rem' }}>
              {HIL_FIXTURES.find((f) => f.id === selectedFixtureId)?.description}
            </div>
          </div>
        )}

        {hardwareMode === 'live_serial' && (
          <div className="ov-row-between" style={{ padding: '6px 0' }}>
            <div className="ov-row-inline">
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
            <span className="ov-mono ov-muted" style={{ fontSize: '0.78rem' }}>
              USB supported here: {serialSupported ? 'Yes' : 'No (use Demo Stream)'} | {serialStatus}
            </span>
          </div>
        )}
      </div>

      {delta && activePacket && (
        <div className="ov-stack-md">
          <h3>Expected vs. Real Light (Sample #{delta.packetSeq})</h3>
          <div className="ov-grid-3">
            <div className="ov-kpi">
              <span className="ov-kpi-label">Blink Speed Difference</span>
              <span className="ov-kpi-value">
                {delta.measuredHz} vs {delta.commandedHz} /sec ({delta.frequencyErrorPct}%)
              </span>
            </div>
            <div className="ov-kpi">
              <span className="ov-kpi-label">Delay &amp; Timing Wobble</span>
              <span className="ov-kpi-value ov-text-secondary">
                on {delta.riseMs}ms · off {delta.fallMs}ms · ±{delta.jitterMs}ms
              </span>
            </div>
            <div className="ov-kpi">
              <span className="ov-kpi-label">Brightness Lost</span>
              <span className="ov-kpi-value ov-text-primary">
                {delta.attenuationPct}% ({Math.round(delta.adcPeakNorm * 100)}% peak)
              </span>
            </div>
          </div>

          <div className="ov-stack-sm">
            <div className="ov-row-between">
              <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>
                Expected vs. Real Flash — {delta.wavelengthNm} nm (0–1)
              </span>
              <div className="ov-row-inline ov-mono" style={{ fontSize: '0.76rem' }}>
                <span className="ov-muted">--- Expected</span>
                <span className="ov-text-secondary">― Real Light</span>
              </div>
            </div>
            <WaveformPlot
              title={`Expected vs. Real Flash — ${delta.wavelengthNm} nm`}
              yUnit="0–1"
              timeMs={delta.timeMs}
              yMin={0}
              yMax={1.1}
              series={[
                { label: 'Expected', values: delta.commandedWave, color: '#87929A', dashed: true },
                { label: 'Real Light', values: delta.measuredWave, color: '#FFB95F' },
              ]}
            />
          </div>

          <details>
            <summary
              style={{
                cursor: 'pointer',
                fontSize: '0.82rem',
                color: 'var(--ov-primary)',
                userSelect: 'none',
              }}
            >
              Show Raw Details
            </summary>
            <pre className="ov-pre">{JSON.stringify(activePacket, null, 2)}</pre>
          </details>
        </div>
      )}
    </section>
  );
}
