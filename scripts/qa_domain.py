#!/usr/bin/env python3
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "web" / "data" / "study.json").read_text(encoding="utf-8"))
assert len(DATA["routes"]) == 5
assert DATA["india_steel_years"][-1]["crude"] == 170.15
assert len(DATA["cbam_schedule"]) == 9
print("OK: 5 crude steel routes, India FY21-FY26 & EU CBAM phase-out verified")
