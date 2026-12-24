import { useRef, useState } from 'react';
import type { EncoderDecoderResult } from '../domain/types';
import { preprocessImageData } from '../engine/encoderDecoder';
import { GridHeatmap } from './plots/GridHeatmap';

interface Step5And6VisionProps {
  gridSize: number;
  presetPattern: 'A' | 'E' | 'T';
  result: EncoderDecoderResult;
  onSelectPreset: (pattern: 'A' | 'E' | 'T') => void;
  onCustomGrid: (grid: number[][], label: string) => void;
  inputSourceLabel: string;
}

export function Step5And6Vision({
  gridSize,
  presetPattern,
  result,
  onSelectPreset,
  onCustomGrid,
  inputSourceLabel,
}: Step5And6VisionProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 128, 128);
        const imageData = ctx.getImageData(0, 0, 128, 128);
        const grid = preprocessImageData(imageData, gridSize);
        onCustomGrid(grid, `Uploaded: ${file.name}`);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  const startWebcam = async () => {
    setWebcamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Webcam is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setWebcamActive(true);
    } catch (err) {
      setWebcamError(`Webcam error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const stopWebcam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setWebcamActive(false);
  };

  const captureWebcamFrame = () => {
    const video = videoRef.current;
    if (!video || !webcamActive) return;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, 128, 128);
      const imageData = ctx.getImageData(0, 0, 128, 128);
      const grid = preprocessImageData(imageData, gridSize);
      onCustomGrid(grid, 'Webcam snapshot');
    }
  };

  return (
    <section className="ov-panel" aria-label="Steps 5 and 6 Vision Preview">
      <div className="ov-section-head">
        <h2>Steps 5 &amp; 6 — What the Simulated Eye Sees</h2>
        <p>
          Current input: <strong style={{ color: 'var(--ov-text)' }}>{inputSourceLabel}</strong>.
          Try a preset letter, upload an image, or snap a webcam frame to see how it looks after
          being converted into cell signals.
        </p>
      </div>

      <div className="ov-row-inline">
        {(['A', 'E', 'T'] as const).map((letter) => (
          <button
            key={letter}
            type="button"
            className={
              presetPattern === letter && inputSourceLabel.startsWith('Preset')
                ? 'ov-btn ov-btn--primary'
                : 'ov-btn'
            }
            onClick={() => onSelectPreset(letter)}
          >
            Letter &ldquo;{letter}&rdquo;
          </button>
        ))}

        <button type="button" className="ov-btn" onClick={() => fileRef.current?.click()}>
          Upload Image
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleImageUpload}
        />

        {!webcamActive ? (
          <button type="button" className="ov-btn" onClick={startWebcam}>
            Open Webcam
          </button>
        ) : (
          <>
            <button type="button" className="ov-btn ov-btn--primary" onClick={captureWebcamFrame}>
              Take Snapshot
            </button>
            <button type="button" className="ov-btn" onClick={stopWebcam}>
              Close Webcam
            </button>
          </>
        )}
      </div>

      {webcamError && <div className="ov-notice ov-notice--error">{webcamError}</div>}
      <video
        ref={videoRef}
        muted
        playsInline
        style={{
          display: webcamActive ? 'block' : 'none',
          width: 220,
          borderRadius: 4,
          border: '1px solid var(--ov-border)',
        }}
      />

      <div className="ov-grid-3">
        <div className="ov-kpi">
          <span className="ov-kpi-label">Error (lower = closer match)</span>
          <span className="ov-kpi-value">{result.mse.toFixed(4)}</span>
        </div>
        <div className="ov-kpi">
          <span className="ov-kpi-label">Similarity (1.0 = exact match)</span>
          <span className="ov-kpi-value ov-text-primary">{result.ssim.toFixed(4)}</span>
        </div>
        <div className="ov-kpi">
          <span className="ov-kpi-label">Avg Signals per Pixel</span>
          <span className="ov-kpi-value">{result.meanSpikesPerCell}</span>
        </div>
      </div>

      <div className="ov-grid-4">
        <GridHeatmap
          title={`1. Input (${result.gridSize}×${result.gridSize})`}
          subtitle="Black & white copy"
          grid={result.inputGrid}
          maxValue={1}
          cellSize={result.gridSize <= 8 ? 28 : 16}
        />
        <GridHeatmap
          title="2. Cell Signals"
          subtitle="Signals fired per dot"
          grid={result.spikeCountGrid}
          cellSize={result.gridSize <= 8 ? 28 : 16}
          accentColor="cyan"
          showValues={result.gridSize <= 8}
        />
        <GridHeatmap
          title="3. Rebuilt Image"
          subtitle="Estimated perceived view"
          grid={result.reconstructedGrid}
          maxValue={1}
          cellSize={result.gridSize <= 8 ? 28 : 16}
        />
        <GridHeatmap
          title="4. LED Panel Preview"
          subtitle="On/off dot pattern"
          grid={result.binaryGrid}
          maxValue={1}
          cellSize={result.gridSize <= 8 ? 28 : 16}
          accentColor="led"
        />
      </div>

      <div className="ov-row-between" style={{ padding: '6px 0' }}>
        <span className="ov-muted">LED Panel Code (8 bytes, one per row):</span>
        <code className="ov-mono ov-text-primary" style={{ fontSize: '0.95rem', fontWeight: 500 }}>
          {result.matrixHexString}
        </code>
      </div>
    </section>
  );
}
