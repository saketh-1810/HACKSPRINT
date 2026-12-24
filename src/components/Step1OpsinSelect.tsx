import { OPSIN_SPECS } from '../domain/schemas';
import type { OpsinId } from '../domain/types';

interface Step1OpsinSelectProps {
  selectedOpsin: OpsinId;
  onSelectOpsin: (opsinId: OpsinId) => void;
}

const FRIENDLY_COPY: Record<OpsinId, { title: string; summary: string; bullets: string[] }> = {
  chr2: {
    title: 'ChR2 — Blue Light Sensor',
    summary:
      'Responds best to bright blue light. Turns on and off quickly, making it good for fast blinking patterns.',
    bullets: [
      'Best light color: Blue (~470 nm)',
      'Response speed: Faster turn-off',
      'Trade-off: Blue light scatters more in eye tissue',
    ],
  },
  chrimsonr: {
    title: 'ChrimsonR — Amber / Red Light Sensor',
    summary:
      'Responds best to warm amber/orange-red light. Travels deeper through eye tissue and is gentler on the eyes.',
    bullets: [
      'Best light color: Amber / Orange-Red (~590 nm)',
      'Response speed: Slightly slower turn-off',
      'Trade-off: Better comfort and tissue penetration',
    ],
  },
};

export function Step1OpsinSelect({ selectedOpsin, onSelectOpsin }: Step1OpsinSelectProps) {
  const opsinIds: OpsinId[] = ['chr2', 'chrimsonr'];

  return (
    <section className="ov-panel" aria-label="Step 1 Choose Light Sensor">
      <h2>Step 1 — Choose a Light Sensor</h2>
      <p className="ov-muted">
        Pick which light-sensitive protein you want to simulate in the eye cells.
      </p>

      <div className="ov-grid-2">
        {opsinIds.map((id) => {
          const spec = OPSIN_SPECS[id];
          const copy = FRIENDLY_COPY[id];
          const isSelected = selectedOpsin === id;
          return (
            <div
              key={id}
              className="ov-card"
              style={{
                borderWidth: isSelected ? 2 : 1,
                borderColor: isSelected
                  ? id === 'chr2'
                    ? 'var(--ov-accent-chr2)'
                    : 'var(--ov-accent-chrimsonr)'
                  : 'var(--ov-border)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{copy.title}</strong>
                <span className="ov-badge">{spec.peakWavelengthNm} nm</span>
              </div>
              <p className="ov-muted" style={{ margin: '8px 0' }}>
                {copy.summary}
              </p>
              <ul style={{ margin: '0 0 12px 18px', padding: 0, fontSize: '0.88rem' }}>
                {copy.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <button
                type="button"
                className={isSelected ? 'ov-btn ov-btn--primary' : 'ov-btn'}
                onClick={() => onSelectOpsin(id)}
              >
                {isSelected ? 'Selected' : 'Choose'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
