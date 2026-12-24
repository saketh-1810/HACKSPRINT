# OptoVision

Modular, full-stack hackathon prototype for optogenetic vision restoration (Round 1 software-first MVP + clean Round 2 Hardware-in-the-Loop USB Serial bridge).

## Scientific & Engineering Guardrails
1. **AAV2 vs. Construct:** AAV2 is the viral delivery capsid, NOT the opsin gene. The transgene cassette is explicitly modeled as `ITR -> Promoter -> Opsin CDS -> Regulatory Elements (WPRE/PolyA) -> ITR`.
2. **Opsins & Spectral Tuning:** Supports **ChR2** (~470 nm, cyan-blue) and **ChrimsonR** (~590 nm, amber/red-shifted) with distinct kinetics and normalized spectral curves.
3. **Optogenetics vs. PBM Contrast:** Explicitly separates microbial opsin ion-channel gating from **photobiomodulation (PBM, 630–1,100 nm)** metabolic modulation (non-gating in the channel model).
4. **Honest HIL Scope:** An amplified photodiode in a sealed chamber measures *optical pulse timing, rise/fall distortion, jitter, and relative intensity* — NOT biological action potentials. A MAX7219 8×8 LED matrix is strictly a *physical display of the decoded 8×8 perceptual buffer* — NOT a neural decoder.

## Architecture
- `src/domain/` — Strongly typed configs (`types.ts`) and validation/JSON import-export (`schemas.ts`).
- `src/engine/` — Pure TypeScript simulation engine (zero UI or backend dependencies):
  - `bioinformatics.ts` — Stage 1 AAV2 construct summary & N×N simulated expression overlay.
  - `biophysics.ts` — Stage 2 spectral curves, PBM band, `O(t)`, `I_photo(t)`, LIF RGC model, failure-mode sweeps, and HIL calibration hook.
  - `encoderDecoder.ts` — Stage 3 image/webcam/preset (`A`/`E`/`T`) preprocessing, RGC spike encoding, reconstruction, MSE/SSIM, and 8-byte hex export (`18 3C 66 66 7E 66 66 66`).
- `src/hardware/` — HIL transport bridge (`hilBridge.ts`) + 5 realistic recorded JSON fixtures under `src/hardware/fixtures/`.
- `src/components/` — Bare, functional 7-step UI & lightweight SVG plotters (`src/components/plots/`).
- `src/styles/tokens.css` — Swappable CSS custom properties (`--ov-*`) for later visual restyling without touching logic.
- `backend/` — Optional Python (FastAPI/NumPy-compatible) mirror service using the exact same JSON contracts.

## Running Locally
### Frontend (React + TypeScript + Vite)
```bash
npm install
npm run dev
```
> Runs 100% offline with zero backend required.

### Optional Python Backend Mirror
```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
