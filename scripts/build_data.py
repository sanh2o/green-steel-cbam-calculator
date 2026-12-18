#!/usr/bin/env python3
"""Parse ManufacturingAtlas steel.js routes, FY21-FY26 steel balance & EU CBAM parameters."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STEEL_JS = Path(os.environ.get("MFGATLAS_STEEL_JS", str(ROOT.parents[1] / "cf" / "public" / "data" / "steel.js")))
OUT = ROOT / "web" / "data" / "study.json"
OUT.parent.mkdir(parents=True, exist_ok=True)


def extract_js_literal(text: str, marker: str) -> str:
    idx = text.find(marker)
    if idx < 0:
        raise ValueError(f"Marker not found: {marker}")
    start = text.find("[", idx) if text.find("[", idx) < text.find("{", idx) or text.find("{", idx) < 0 else text.find("{", idx)
    # Use explicit bracket matching
    open_ch = text[start]
    close_ch = "]" if open_ch == "[" else "}"
    depth = 0
    in_str = None
    esc = False
    for i in range(start, len(text)):
        ch = text[i]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ('"', "'"):
            in_str = ch
        elif ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return text[start : i + 1]
    raise ValueError(f"Unbalanced literal for {marker}")


def js_to_json(src: str):
    # Strip // comments carefully outside strings
    out_lines = []
    for ln in src.splitlines():
        out_lines.append(re.sub(r"(?<!:)//.*$", "", ln))
    s = "\n".join(out_lines)
    # Quote unquoted JS object keys: { id: "x", ... }
    s = re.sub(r"([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', s)
    # Convert trailing commas before } or ]
    s = re.sub(r",\s*([}\]])", r"\1", s)
    return json.loads(s)


def main() -> None:
    txt = STEEL_JS.read_text(encoding="utf-8")
    routes = js_to_json(extract_js_literal(txt, "M.steelRoutes ="))
    years = js_to_json(extract_js_literal(txt, "M.steelYears ="))
    prices = js_to_json(extract_js_literal(txt, "M.STEEL_PRICES ="))
    m_grid = re.search(r"M\.STEEL_GRID_CO2\s*=\s*([\d.]+)", txt)
    grid_co2 = float(m_grid.group(1)) if m_grid else 0.71

    cbam_schedule = [
        {"year": 2026, "free_alloc_pct": 97.5},
        {"year": 2027, "free_alloc_pct": 95.0},
        {"year": 2028, "free_alloc_pct": 90.0},
        {"year": 2029, "free_alloc_pct": 77.5},
        {"year": 2030, "free_alloc_pct": 51.5},
        {"year": 2031, "free_alloc_pct": 39.0},
        {"year": 2032, "free_alloc_pct": 26.5},
        {"year": 2033, "free_alloc_pct": 14.0},
        {"year": 2034, "free_alloc_pct": 0.0},
    ]

    payload = {
        "study": "green-steel-cbam-calculator",
        "routes": routes,
        "india_steel_years": years,
        "base_prices_usd": prices,
        "india_grid_co2_t_mwh": grid_co2,
        "eu_bf_bof_benchmark_tco2": 1.328,
        "cbam_schedule": cbam_schedule,
        "sources": [
            {"label": "ManufacturingAtlas steel.js (Joint Plant Committee & IEA/Midrex)", "detail": "Five crude steelmaking routes, FY21–FY26 Indian crude steel output (170.15 Mt FY26 prov.), and Indian CEA 0.71 tCO₂/MWh grid intensity."},
            {"label": "EU CBAM Regulation (2023/956) Phase-Out Schedule", "detail": "Official free-allocation phase-out from 97.5% (2026) to 0% (2034) against the 1.328 tCO₂/t hot-metal/BF-BOF product benchmark."},
            {"label": "India-to-EU Landed Trade Benchmarks", "detail": "Bulk coil freight ($55/t) and USD/EUR conversion (1.16) plus domestic carbon-price credit deduction mechanism."},
        ],
    }
    OUT.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"wrote {len(routes)} steel routes and {len(years)} India FY rows (FY26={years[-1]['crude']} Mt) to {OUT}")


if __name__ == "__main__":
    main()
