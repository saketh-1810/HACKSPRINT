import { useState } from 'react';

interface LayoutThemeDrawerProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_START = '#070b1e';
const DEFAULT_MID = '#10163b';
const DEFAULT_END = '#211145';
const DEFAULT_ANGLE = 145;

export function LayoutThemeDrawer({ open, onClose }: LayoutThemeDrawerProps) {
  const [start, setStart] = useState(DEFAULT_START);
  const [mid, setMid] = useState(DEFAULT_MID);
  const [end, setEnd] = useState(DEFAULT_END);
  const [angle, setAngle] = useState(DEFAULT_ANGLE);

  if (!open) return null;

  const applyVars = (s: string, m: string, e: string, a: number) => {
    const root = document.documentElement.style;
    root.setProperty('--ov-grad-start', s);
    root.setProperty('--ov-grad-mid', m);
    root.setProperty('--ov-grad-end', e);
    root.setProperty('--ov-grad-angle', `${a}deg`);
  };

  const handleReset = () => {
    setStart(DEFAULT_START);
    setMid(DEFAULT_MID);
    setEnd(DEFAULT_END);
    setAngle(DEFAULT_ANGLE);
    applyVars(DEFAULT_START, DEFAULT_MID, DEFAULT_END, DEFAULT_ANGLE);
  };

  return (
    <aside className="ov-drawer" aria-label="Layout and theme settings">
      <div className="ov-row-between" style={{ alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontFamily: 'var(--ov-font-display)' }}>Layout &amp; Theme</h3>
        <button type="button" className="ov-btn ov-btn--sm" onClick={onClose} aria-label="Close">
          Close
        </button>
      </div>

      <div className="ov-stack-sm">
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ov-primary)' }}>
          Background Gradient
        </span>
        <div className="ov-color-grid">
          <label className="ov-color-label">
            Start
            <input
              type="color"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                applyVars(e.target.value, mid, end, angle);
              }}
            />
          </label>
          <label className="ov-color-label">
            Mid
            <input
              type="color"
              value={mid}
              onChange={(e) => {
                setMid(e.target.value);
                applyVars(start, e.target.value, end, angle);
              }}
            />
          </label>
          <label className="ov-color-label">
            End
            <input
              type="color"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                applyVars(start, mid, e.target.value, angle);
              }}
            />
          </label>
        </div>

        <label className="ov-field" style={{ marginTop: 8 }}>
          <span>
            Angle: <strong className="ov-mono">{angle}deg</strong>
          </span>
          <input
            type="range"
            min={0}
            max={360}
            value={angle}
            onChange={(e) => {
              const next = Number(e.target.value);
              setAngle(next);
              applyVars(start, mid, end, next);
            }}
          />
        </label>
      </div>

      <button type="button" className="ov-btn ov-btn--sm" onClick={handleReset}>
        Reset Theme
      </button>
    </aside>
  );
}
