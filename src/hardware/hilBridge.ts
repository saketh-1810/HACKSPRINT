/**
 * Hardware-in-the-Loop (HIL) Bridge — Round 1 Recorded Toggle + Round 2 USB Serial
 *
 * HONEST HIL SCOPE:
 * - An amplified photodiode in a sealed chamber measures OPTICAL pulse timing,
 *   rise/fall distortion, jitter, and relative intensity — NEVER biological action potentials.
 * - A MAX7219 8x8 LED matrix is strictly a PHYSICAL DISPLAY of the decoded 8x8
 *   perceptual buffer — NOT a neural decoder.
 */

import { DEFAULT_HIL_CALIBRATION, isValidTelemetryPacket } from '../domain/schemas';
import type {
  HardwareMode,
  HilCalibration,
  HilDeltaReport,
  TelemetryPacket,
} from '../domain/types';
import { applyOpticalHilFilter, generatePulseTrain } from '../engine/biophysics';
import { HIL_FIXTURES, getFixtureById } from './fixtures';

export { HIL_FIXTURES, getFixtureById };

export const HIL_SCOPE_DISCLAIMER =
  'Photodiode telemetry reports OPTICAL pulse timing, rise/fall lag, jitter, and relative intensity in a sealed chamber — NOT biological action potentials. The MAX7219 8x8 LED matrix is strictly a physical display of the decoded 8x8 perceptual buffer — NOT a neural decoder.';

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Converts a TelemetryPacket into a HilCalibration struct for Stage 2 biophysics.
 */
export function telemetryToCalibration(
  packet: TelemetryPacket,
  mode: HardwareMode
): HilCalibration {
  return {
    source: mode,
    attenuationFactor: Math.max(0, Math.min(1.2, packet.adc_peak_norm)),
    riseMs: Math.max(0.05, packet.rise_ms),
    fallMs: Math.max(0.05, packet.fall_ms),
    jitterMs: Math.max(0, packet.jitter_ms),
    measuredHz: packet.measured_hz,
    measurementScope: HIL_SCOPE_DISCLAIMER,
  };
}

/**
 * Computes the Commanded vs. Measured Delta report + waveform overlay
 * for a given HIL telemetry packet.
 */
export function buildHilDeltaReport(packet: TelemetryPacket): HilDeltaReport {
  const freqErrHz = Number((packet.measured_hz - packet.commanded_hz).toFixed(2));
  const freqErrPct =
    packet.commanded_hz > 0
      ? Number(((freqErrHz / packet.commanded_hz) * 100).toFixed(2))
      : 0;
  const attenuationPct = Number(((1 - packet.adc_peak_norm) * 100).toFixed(1));

  // Generate a 2-to-4 cycle window for crisp commanded vs measured overlay
  const durationMs = Math.max(40, Math.min(200, (1000 / Math.max(1, packet.commanded_hz)) * 3));
  const dtMs = Math.max(0.1, durationMs / 250);

  const { timeMs, commanded: commandedWave } = generatePulseTrain(
    {
      wavelength_nm: packet.wavelength_nm,
      frequency_hz: packet.commanded_hz,
      duty_cycle: packet.commanded_duty,
      intensity_norm: 1.0,
      duration_ms: durationMs,
      dt_ms: dtMs,
    },
    0,
    42
  );

  const measuredBase = generatePulseTrain(
    {
      wavelength_nm: packet.wavelength_nm,
      frequency_hz: packet.measured_hz,
      duty_cycle: packet.commanded_duty,
      intensity_norm: 1.0,
      duration_ms: durationMs,
      dt_ms: dtMs,
    },
    packet.jitter_ms,
    104
  );

  const measuredWave = applyOpticalHilFilter(
    measuredBase.commanded,
    dtMs,
    telemetryToCalibration(packet, 'recorded_hil')
  );

  return {
    packetSeq: packet.seq,
    wavelengthNm: packet.wavelength_nm,
    commandedHz: packet.commanded_hz,
    measuredHz: packet.measured_hz,
    frequencyErrorHz: freqErrHz,
    frequencyErrorPct: freqErrPct,
    commandedDuty: packet.commanded_duty,
    riseMs: packet.rise_ms,
    fallMs: packet.fall_ms,
    jitterMs: packet.jitter_ms,
    adcPeakNorm: packet.adc_peak_norm,
    attenuationPct,
    timeMs,
    commandedWave,
    measuredWave,
    scopeDisclaimer: HIL_SCOPE_DISCLAIMER,
  };
}

export function getDefaultSimulatedCalibration(): HilCalibration {
  return { ...DEFAULT_HIL_CALIBRATION };
}

/**
 * Parses a single newline-delimited JSON line from an ESP32 USB Serial stream.
 */
export function parseSerialLine(line: string): TelemetryPacket | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return isValidTelemetryPacket(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export interface SerialStreamHandle {
  stop: () => Promise<void>;
  isMock: boolean;
}

/**
 * Minimal structural typing for Web Serial API so TypeScript compiles cleanly
 * without requiring non-standard @types/w3c-web-serial.
 */
interface SerialPortLike {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}

interface NavigatorSerialLike {
  serial?: {
    requestPort: () => Promise<SerialPortLike>;
  };
}

/**
 * Connects to an ESP32 via Web Serial API and streams newline-delimited JSON
 * TelemetryPackets. Gracefully falls back to a deterministic mock stream when
 * Web Serial is unsupported (e.g., Firefox/Safari/insecure context) or requested.
 */
export async function startSerialTelemetryStream(
  onPacket: (packet: TelemetryPacket) => void,
  onStatus: (status: string) => void,
  options?: { baudRate?: number; forceMock?: boolean; baseFixtureId?: string }
): Promise<SerialStreamHandle> {
  const baudRate = options?.baudRate ?? 115200;
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as NavigatorSerialLike;

  if (options?.forceMock || !nav.serial) {
    const base = getFixtureById(options?.baseFixtureId ?? 'chr2_470nm').packet;
    let seq = base.seq;
    const reason = options?.forceMock
      ? 'Mock live serial stream active (user-selected fallback).'
      : 'Web Serial API unsupported in this browser — using mock ESP32 JSON stream.';
    onStatus(reason);

    const timer = window.setInterval(() => {
      seq += 1;
      const drift = Math.sin(seq * 0.4) * 0.25;
      const peakDrift = Math.cos(seq * 0.3) * 0.03;
      const pkt: TelemetryPacket = {
        ...base,
        seq,
        measured_hz: Number(Math.max(1, base.measured_hz + drift).toFixed(2)),
        adc_peak_norm: Number(Math.max(0.2, Math.min(1, base.adc_peak_norm + peakDrift)).toFixed(3)),
        jitter_ms: Number(Math.max(0.05, base.jitter_ms + Math.sin(seq * 0.7) * 0.08).toFixed(2)),
        label: 'Mock ESP32 Live Stream packet',
      };
      onPacket(pkt);
    }, 1000);

    return {
      isMock: true,
      stop: async () => {
        window.clearInterval(timer);
        onStatus('Mock serial stream stopped.');
      },
    };
  }

  onStatus('Requesting USB Serial port...');
  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  onStatus(`Connected at ${baudRate} baud. Listening for newline-delimited JSON...`);

  let cancelled = false;
  const decoder = new TextDecoder();
  let buffer = '';
  const reader = port.readable?.getReader();

  const readLoop = (async () => {
    if (!reader) return;
    try {
      while (!cancelled) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const pkt = parseSerialLine(line);
            if (pkt) onPacket(pkt);
          }
        }
      }
    } catch (err) {
      if (!cancelled) {
        onStatus(`Serial read error: ${err instanceof Error ? err.message : String(err)}`);
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // ignore release error
      }
    }
  })();

  return {
    isMock: false,
    stop: async () => {
      cancelled = true;
      try {
        await reader?.cancel();
        await readLoop;
        await port.close();
      } catch {
        // ignore close errors
      }
      onStatus('USB Serial disconnected.');
    },
  };
}
