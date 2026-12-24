"""
OptoVision Optional Python FastAPI Mirror Service

Provides REST endpoints mirroring the TypeScript client engine contracts
for heavier parameter sweeps or offline scientific verification.
Run with: uvicorn backend.main:app --reload --port 8000
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field

from .simulation import (
    SCHEMA_VERSION,
    evaluate_construct,
    simulate_biophysics,
)

app = FastAPI(title="OptoVision Simulation Mirror", version=SCHEMA_VERSION)


class SimulationRequest(BaseModel):
    construct: Dict[str, Any]
    stimulus: Dict[str, Any]
    hilCalibration: Optional[Dict[str, Any]] = Field(default=None)


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "schemaVersion": SCHEMA_VERSION}


@app.post("/api/simulate")
def simulate(req: SimulationRequest) -> Dict[str, Any]:
    construct_summary = evaluate_construct(req.construct)
    biophysics = simulate_biophysics(
        opsin_id=req.construct["opsinCds"],
        stimulus=req.stimulus,
        expression_fraction=construct_summary["effectiveExpressionMean"],
        hil_calibration=req.hilCalibration,
    )
    return {
        "schemaVersion": SCHEMA_VERSION,
        "timestampIso": datetime.now(timezone.utc).isoformat(),
        "construct": construct_summary,
        "stimulus": req.stimulus,
        "hilCalibration": req.hilCalibration
        or {
            "source": "simulated",
            "attenuationFactor": 1.0,
            "riseMs": 0.15,
            "fallMs": 0.15,
            "jitterMs": 0.0,
            "measurementScope": "Simulated optical pulse (Python mirror).",
        },
        "biophysics": biophysics,
    }
