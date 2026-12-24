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
      <div className="ov-section-head">
        <h2>Step 1 — Choose a Light Sensor</h2>
        <p>Pick which light-sensitive protein you want to simulate in the eye cells.</p>
      </div>

      <div className="ov-grid-2">
        {opsinIds.map((id) => {
          const spec = OPSIN_SPECS[id];
          const copy = FRIENDLY_COPY[id];
          const isSelected = selectedOpsin === id;
          const isChrim = id === 'chrimsonr';

          return (
            <div key={id} className="ov-open-col">
              <div className="ov-stack-md">
                <div className="ov-row-between">
                  <h3>{copy.title}</h3>
                  <span className={isChrim ? 'ov-badge ov-badge--secondary' : 'ov-badge'}>
                    {spec.peakWavelengthNm} nm
                  </span>
                </div>
                <p className="ov-muted" style={{ margin: 0, maxWidth: '52ch' }}>
                  {copy.summary}
                </p>
                <ul className="ov-list">
                  {copy.bullets.map((b) => (
                    <li key={b}>
                      <span className={isChrim ? 'ov-text-secondary ov-mono' : 'ov-text-primary ov-mono'}>
                        •
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <button
                  type="button"
                  className={
                    isSelected
                      ? isChrim
                        ? 'ov-btn ov-btn--secondary-solid'
                        : 'ov-btn ov-btn--primary'
                      : isChrim
                        ? 'ov-btn ov-btn--amber'
                        : 'ov-btn'
                  }
                  onClick={() => onSelectOpsin(id)}
                >
                  {isSelected ? '✓ Selected' : 'Choose'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
