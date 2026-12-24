import { useRef } from 'react';
import { exportRunConfigJson, parseRunConfigJson } from '../domain/schemas';
import type { RunConfig, ValidationIssue } from '../domain/types';

interface RunConfigToolbarProps {
  config: RunConfig;
  onImportConfig: (next: RunConfig, importIssues: ValidationIssue[]) => void;
  onResetDefaults: () => void;
}

export function RunConfigToolbar({
  config,
  onImportConfig,
  onResetDefaults,
}: RunConfigToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const json = exportRunConfigJson(config);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optovision-settings-${config.construct.opsinCds}-${config.stimulus.wavelength_nm}nm.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { config: parsed, issues: parsedIssues } = parseRunConfigJson(text);
    if (parsed) {
      onImportConfig(parsed, parsedIssues);
    } else {
      alert(`Could not load settings file:\n${parsedIssues.map((i) => `- ${i.message}`).join('\n')}`);
    }
    e.target.value = '';
  };

  return (
    <div className="ov-toolbar" role="region" aria-label="Settings controls">
      <button type="button" className="ov-btn" onClick={handleExport}>
        Save Settings (.json)
      </button>
      <button type="button" className="ov-btn" onClick={() => fileInputRef.current?.click()}>
        Load Settings (.json)
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
      <button type="button" className="ov-btn" onClick={onResetDefaults}>
        Reset
      </button>
    </div>
  );
}
