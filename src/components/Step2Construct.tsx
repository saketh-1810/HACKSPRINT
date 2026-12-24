import type { ConstructConfig, ConstructSummary } from '../domain/types';
import { GridHeatmap } from './plots/GridHeatmap';

interface Step2ConstructProps {
  construct: ConstructConfig;
  summary: ConstructSummary;
  onChange: (next: ConstructConfig) => void;
}

export function Step2Construct({ construct, summary, onChange }: Step2ConstructProps) {
  return (
    <section className="ov-panel" aria-label="Step 2 Delivery Setup">
      <div className="ov-section-head">
        <h2>Step 2 — Delivery &amp; Coverage Setup</h2>
        <p>Configure the delivery carrier, target switch, boosters, and grid size.</p>
      </div>

      <div className="ov-split-12">
        <div className="ov-stack-lg">
          <label className="ov-check-label">
            <input
              type="checkbox"
              checked={construct.expressionEnabled}
              onChange={(e) => onChange({ ...construct, expressionEnabled: e.target.checked })}
            />
            <span>Turn on light-sensor treatment (uncheck to compare an untreated eye)</span>
          </label>

          <div className="ov-form-grid-2">
            <div className="ov-field">
              <label htmlFor="ov-capsid">Delivery Carrier (Capsid)</label>
              <select
                id="ov-capsid"
                value={construct.vectorCapsid}
                onChange={(e) =>
                  onChange({
                    ...construct,
                    vectorCapsid: e.target.value as ConstructConfig['vectorCapsid'],
                  })
                }
              >
                <option value="AAV2">AAV2 (standard)</option>
                <option value="AAV2-7m8">AAV2-7m8 (improved eye reach)</option>
              </select>
            </div>

            <div className="ov-field">
              <label htmlFor="ov-promoter">Cell Target Switch (Promoter)</label>
              <select
                id="ov-promoter"
                value={construct.promoter}
                onChange={(e) =>
                  onChange({
                    ...construct,
                    promoter: e.target.value as ConstructConfig['promoter'],
                  })
                }
              >
                <option value="hSyn">hSyn (nerve cells, compact)</option>
                <option value="SNCG">SNCG (retinal output cells)</option>
                <option value="mGluR6">mGluR6 (ON-bipolar cells)</option>
                <option value="CAG">CAG (strong general switch)</option>
              </select>
            </div>

            <div className="ov-field">
              <label htmlFor="ov-polya">Stop / Stability Tag (PolyA)</label>
              <select
                id="ov-polya"
                value={construct.regulatory.polyA}
                onChange={(e) =>
                  onChange({
                    ...construct,
                    regulatory: {
                      ...construct.regulatory,
                      polyA: e.target.value as ConstructConfig['regulatory']['polyA'],
                    },
                  })
                }
              >
                <option value="bGH-PolyA">bGH-PolyA</option>
                <option value="SV40-PolyA">SV40-PolyA</option>
                <option value="hGH-PolyA">hGH-PolyA</option>
              </select>
            </div>

            <div className="ov-field">
              <label htmlFor="ov-grid-size">Simulation Grid Size</label>
              <select
                id="ov-grid-size"
                value={construct.gridSize}
                onChange={(e) => onChange({ ...construct, gridSize: Number(e.target.value) })}
              >
                <option value={8}>8×8 (matches LED panel)</option>
                <option value={12}>12×12 (medium)</option>
                <option value={16}>16×16 (finer detail)</option>
              </select>
            </div>
          </div>

          <div className="ov-row-inline" style={{ gap: 24 }}>
            <label className="ov-check-label">
              <input
                type="checkbox"
                checked={construct.regulatory.wpreEnabled}
                onChange={(e) =>
                  onChange({
                    ...construct,
                    regulatory: { ...construct.regulatory, wpreEnabled: e.target.checked },
                  })
                }
              />
              <span>Add signal booster (WPRE)</span>
            </label>
            <label className="ov-check-label">
              <input
                type="checkbox"
                checked={construct.regulatory.kozakOptimized}
                onChange={(e) =>
                  onChange({
                    ...construct,
                    regulatory: { ...construct.regulatory, kozakOptimized: e.target.checked },
                  })
                }
              />
              <span>Optimize start signal (Kozak)</span>
            </label>
          </div>

          <div className="ov-field">
            <div className="ov-row-between">
              <label htmlFor="ov-transduction">Delivery Strength</label>
              <span className="ov-mono ov-text-primary">
                {Math.round(construct.transductionEfficiency * 100)}%
              </span>
            </div>
            <input
              id="ov-transduction"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={construct.transductionEfficiency}
              onChange={(e) =>
                onChange({ ...construct, transductionEfficiency: Number(e.target.value) })
              }
            />
          </div>

          <div className="ov-stack-sm">
            <div className="ov-readout-row">
              <span className="ov-kpi-label">Package Size</span>
              <span className="ov-mono">
                {summary.estimatedTotalBp} / {summary.aav2CapacityBp} bp (
                {summary.fitsAav2Capacity ? 'fits' : 'too large'})
              </span>
            </div>
            <div className="ov-readout-row">
              <span className="ov-kpi-label">Average Cell Coverage</span>
              <span className="ov-mono ov-text-primary">
                {(summary.effectiveExpressionMean * 100).toFixed(1)}%{' '}
                {summary.isWildType ? '(untreated)' : ''}
              </span>
            </div>
          </div>
        </div>

        <div className="ov-stack-md">
          <GridHeatmap
            title={`Estimated Cell Coverage (${construct.gridSize}×${construct.gridSize})`}
            subtitle="Simulated map (brighter = stronger coverage)"
            grid={summary.expressionMap}
            maxValue={1}
            cellSize={construct.gridSize <= 8 ? 36 : 22}
            accentColor={construct.opsinCds === 'chr2' ? 'cyan' : 'amber'}
            showValues={construct.gridSize <= 8}
          />
        </div>
      </div>
    </section>
  );
}
