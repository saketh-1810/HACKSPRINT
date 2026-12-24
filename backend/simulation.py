"""
OptoVision Python Simulation Mirror (NumPy-compatible / pure stdlib fallback)

Mirrors the exact TypeScript engine contracts under /src/engine/:
- Stage 1: bioinformatics (AAV2 construct + NxN expression overlay)
- Stage 2: biophysics (spectral curves, PBM band, O(t), I_photo(t), LIF RGC, sweeps)
- Stage 3: encoder/decoder (8x8 presets, MSE, SSIM, 8-byte hex export)
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

SCHEMA_VERSION = "1.0.0"
AAV2_MAX_CAPACITY_BP = 4700
PBM_BAND_MIN_NM = 630
PBM_BAND_MAX_NM = 1100

OPSIN_SPECS: Dict[str, Dict[str, Any]] = {
    "chr2": {
        "id": "chr2",
        "name": "ChR2 (Channelrhodopsin-2)",
        "peakWavelengthNm": 470,
        "sigmaBlueNm": 42,
        "sigmaRedNm": 38,
        "kOnPerMs": 0.42,
        "kOffPerMs": 0.085,
        "gMaxPa": 260,
        "cdsLengthBp": 945,
    },
    "chrimsonr": {
        "id": "chrimsonr",
        "name": "ChrimsonR",
        "peakWavelengthNm": 590,
        "sigmaBlueNm": 55,
        "sigmaRedNm": 36,
        "kOnPerMs": 0.36,
        "kOffPerMs": 0.055,
        "gMaxPa": 240,
        "cdsLengthBp": 1050,
    },
}

PROMOTER_LENGTH_BP = {"CAG": 1730, "hSyn": 470, "SNCG": 1450, "mGluR6": 1200}
POLY_A_BP = {"bGH-PolyA": 225, "SV40-PolyA": 240, "hGH-PolyA": 480}

DEFAULT_LIF = {
    "vRestMv": -70.0,
    "vThresholdMv": -50.0,
    "vResetMv": -72.0,
    "tauMMs": 12.0,
    "rMemMohm": 220.0,
    "refractoryMs": 3.0,
}

PRESET_PATTERNS_8X8: Dict[str, List[List[int]]] = {
    "A": [
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
    ],
    "E": [
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 0, 0, 0, 0, 0],
        [0, 1, 1, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 0, 0, 0, 0, 0],
        [0, 1, 1, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ],
    "T": [
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
    ],
}


def compute_spectral_sensitivity(opsin_id: str, wavelength_nm: float) -> float:
    spec = OPSIN_SPECS[opsin_id]
    delta = wavelength_nm - spec["peakWavelengthNm"]
    sigma = spec["sigmaBlueNm"] if delta < 0 else spec["sigmaRedNm"]
    raw = math.exp(-0.5 * (delta / sigma) ** 2)
    if wavelength_nm >= PBM_BAND_MIN_NM:
        pbm_rolloff = math.exp(-((wavelength_nm - PBM_BAND_MIN_NM) / 28.0) ** 2)
        return round(raw * pbm_rolloff * 0.25, 4)
    return round(max(0.0, min(1.0, raw)), 4)


def _seeded_noise(row: int, col: int, seed: int) -> float:
    x = math.sin((row + 1) * 12.9898 + (col + 1) * 78.233 + seed * 37.719) * 43758.5453
    return x - math.floor(x)


def evaluate_construct(construct: Dict[str, Any]) -> Dict[str, Any]:
    opsin = OPSIN_SPECS[construct["opsinCds"]]
    reg = construct["regulatory"]
    promoter_bp = PROMOTER_LENGTH_BP[construct["promoter"]]
    wpre_bp = 590 if reg.get("wpreEnabled", True) else 0
    poly_a_bp = POLY_A_BP[reg.get("polyA", "bGH-PolyA")]
    total_bp = 290 + promoter_bp + 60 + opsin["cdsLengthBp"] + wpre_bp + poly_a_bp
    n = max(4, min(32, int(round(construct.get("gridSize", 8)))))

    expr_enabled = bool(construct.get("expressionEnabled", True))
    eff = float(construct.get("transductionEfficiency", 0.78))

    expr_map: List[List[float]] = []
    if not expr_enabled or eff <= 0:
        expr_map = [[0.0] * n for _ in range(n)]
    else:
        boost = (1.08 if reg.get("wpreEnabled", True) else 0.92) * (
            1.04 if reg.get("kozakOptimized", True) else 0.96
        )
        seed = 11 if opsin["id"] == "chr2" else 29
        center = (n - 1) / 2.0
        for r in range(n):
            row = []
            for c in range(n):
                dist_norm = math.hypot(r - center, c - center) / max(1.0, center * math.sqrt(2))
                radial = 1.0 - 0.18 * dist_norm
                variability = 0.78 + 0.36 * _seeded_noise(r, c, seed)
                val = max(0.0, min(1.0, eff * boost * radial * variability))
                row.append(round(val, 3))
            expr_map.append(row)

    mean_expr = sum(sum(r) for r in expr_map) / (n * n)
    return {
        "isWildType": not expr_enabled,
        "effectiveExpressionMean": round(mean_expr, 3),
        "cassetteArchitecture": (
            f"{construct['vectorCapsid']} capsid carrying [ITR - {construct['promoter']} - "
            f"{opsin['id'].upper()} CDS - {reg.get('polyA', 'bGH-PolyA')} - ITR]"
            if expr_enabled
            else "Wild-type RGC (untransduced control — 0% exogenous opsin expression)"
        ),
        "estimatedTotalBp": total_bp,
        "aav2CapacityBp": AAV2_MAX_CAPACITY_BP,
        "fitsAav2Capacity": total_bp <= AAV2_MAX_CAPACITY_BP,
        "mapDisclaimer": "Simulated membrane expression overlay (NOT real microscopy).",
        "expressionMap": expr_map,
    }


def simulate_biophysics(
    opsin_id: str,
    stimulus: Dict[str, Any],
    expression_fraction: float,
    hil_calibration: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    spec = OPSIN_SPECS[opsin_id]
    hil = hil_calibration or {
        "source": "simulated",
        "attenuationFactor": 1.0,
        "riseMs": 0.15,
        "fallMs": 0.15,
        "jitterMs": 0.0,
    }

    dt = max(0.1, float(stimulus.get("dt_ms", 0.5)))
    dur = float(stimulus.get("duration_ms", 400.0))
    freq = max(0.5, float(stimulus["frequency_hz"]))
    duty = max(0.0, min(1.0, float(stimulus["duty_cycle"])))
    intensity = max(0.0, min(1.0, float(stimulus["intensity_norm"])))
    wl = float(stimulus["wavelength_nm"])

    steps = max(10, int(dur / dt))
    period_ms = 1000.0 / freq
    sensitivity = compute_spectral_sensitivity(opsin_id, wl)
    in_pbm = PBM_BAND_MIN_NM <= wl <= PBM_BAND_MAX_NM

    att = max(0.0, min(1.2, float(hil["attenuationFactor"])))
    tau_rise = max(0.05, float(hil["riseMs"]) / 2.197)
    tau_fall = max(0.05, float(hil["fallMs"]) / 2.197)

    time_ms: List[float] = []
    cmd_light: List[float] = []
    eff_light: List[float] = []
    open_state: List[float] = []
    photocurrent_pa: List[float] = []
    voltage_mv: List[float] = []
    spike_times_ms: List[float] = []

    y = 0.0
    o = 0.0
    v = DEFAULT_LIF["vRestMv"]
    refrac = 0.0

    for i in range(steps):
        t = i * dt
        phase = t % period_ms
        cmd = intensity if phase < period_ms * duty else 0.0
        target = cmd * att
        tau = tau_rise if target >= y else tau_fall
        y += min(1.0, dt / tau) * (target - y)

        drive = y * sensitivity
        o = max(0.0, min(1.0, o + (spec["kOnPerMs"] * drive * (1.0 - o) - spec["kOffPerMs"] * o) * dt))
        i_mag = spec["gMaxPa"] * max(0.0, min(1.0, expression_fraction)) * o

        time_ms.append(round(t, 2))
        cmd_light.append(round(cmd, 4))
        eff_light.append(round(y, 4))
        open_state.append(round(o, 4))
        photocurrent_pa.append(round(-i_mag, 2))

        if refrac > 0:
            refrac = max(0.0, refrac - dt)
            v = DEFAULT_LIF["vResetMv"]
            voltage_mv.append(round(v, 2))
            continue

        input_mv = (DEFAULT_LIF["rMemMohm"] * i_mag) / 1000.0
        v += (-(v - DEFAULT_LIF["vRestMv"]) + input_mv) * (dt / DEFAULT_LIF["tauMMs"])
        if v >= DEFAULT_LIF["vThresholdMv"]:
            spike_times_ms.append(round(t, 2))
            voltage_mv.append(20.0)
            v = DEFAULT_LIF["vResetMv"]
            refrac = DEFAULT_LIF["refractoryMs"]
        else:
            voltage_mv.append(round(v, 2))

    rate_hz = round(len(spike_times_ms) / max(1e-6, dur / 1000.0), 2)
    return {
        "opsinId": opsin_id,
        "wavelengthNm": wl,
        "spectralSensitivity": sensitivity,
        "isInPbmBand": in_pbm,
        "pbmWarning": (
            f"PBM reference regime ({PBM_BAND_MIN_NM}-{PBM_BAND_MAX_NM} nm): non-gating metabolic modulation."
            if in_pbm
            else None
        ),
        "timeMs": time_ms,
        "commandedLight": cmd_light,
        "effectiveLight": eff_light,
        "openState": open_state,
        "photocurrentPa": photocurrent_pa,
        "membraneVoltageMv": voltage_mv,
        "spikeTimesMs": spike_times_ms,
        "spikeCount": len(spike_times_ms),
        "firingRateHz": rate_hz,
    }


def serialize_hex_8x8(binary_grid: List[List[int]]) -> List[str]:
    out = []
    for row in binary_grid[:8]:
        byte = 0
        for c in range(8):
            byte = (byte << 1) | (1 if row[c] else 0)
        out.append(f"{byte:02X}")
    return out
