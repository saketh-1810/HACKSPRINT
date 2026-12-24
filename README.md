# OptoVision

**OptoVision** is an interactive web simulator that shows how light-based vision restoration works—from choosing a light-sensitive protein all the way to previewing what a simulated eye sees on an 8×8 grid.

It runs completely offline in your browser with no hardware or backend required, and also includes an optional mode to compare against real LED light sensor data.

---

## What You Can Do (7 Simple Steps)

1. **Sensor** — Pick a light-sensitive protein: **ChR2** (blue light, ~470 nm) or **ChrimsonR** (amber/red light, ~590 nm).
2. **Setup** — Adjust delivery settings (carrier, cell coverage, signal boosters, and grid size) or toggle treatment off to compare against an untreated eye.
3. **Light** — Change light color, flash speed, on-time, and brightness, and watch the live flash chart update instantly.
4. **Response** — View 4 easy-to-read graphs showing how the sensor opens, builds current, changes voltage, and sends signals to the brain.
5. **5–6. Preview** — Test preset letters (**A**, **E**, **T**), upload your own image, or snap a webcam photo to see the rebuilt low-res view, similarity score, and 8-byte LED panel code.
6. **7. Hardware** — Switch between **Simulation Only**, **Saved Samples**, or **Live USB** to see how real LED delays and dimming compare to ideal flashes.

---

## How to Run It

### Option 1: Web App (recommended)
Make sure [Node.js](https://nodejs.org/) is installed, then open a terminal inside this folder:

```powershell
npm install
npm run dev
```

*(On Windows PowerShell, use `npm.cmd` instead of `npm` if scripts are blocked.)*

Open the link printed in the terminal (usually `http://localhost:5173`).

### Option 2: Optional Python Backend
If you also want to run the Python simulation mirror:

```powershell
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

---

## Project Structure

- `src/engine/` — Core simulation math (kept separate from the UI).
- `src/components/` — Each step screen and the interactive charts.
- `src/styles/tokens.css` — All colors, fonts, and button styles in one place so the look is easy to customize.
- `src/hardware/` — Saved light-sensor sample files and USB connection helper.
- `backend/` — Optional Python (FastAPI) version of the simulation.

---

## Key Scientific Notes (in plain English)

- **AAV2** is the delivery carrier (the package), not the light-sensor gene itself.
- **Deep red / infrared light (630–1,100 nm, PBM)** is shown separately as a metabolic light zone—it does **not** directly trigger ChR2 or ChrimsonR in this model.
- A light sensor in hardware testing measures **light timing and brightness only** (not biological brain signals), and the 8×8 LED matrix is just a **physical display** of the preview grid.
