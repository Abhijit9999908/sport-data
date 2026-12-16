# EdgePulse Quant — Cricket & Futures Intelligence Platform

Quantitative cricket analytics, independent fair-probability modeling, live WebSocket odds/steam tracking, fast futures prediction, and a Chrome Extension Click-to-Analyze Copilot.

## Quick Start

1. **Start the server** (serves both the FastAPI backend + compiled Dark Obsidian UI on `http://127.0.0.1:8000`):
   ```powershell
   .\start_edgepulse.ps1
   ```
2. **Open the Dashboard:** Visit [http://127.0.0.1:8000](http://127.0.0.1:8000).
3. **Load Chrome Extension Copilot (`extension/`):**
   - Open `chrome://extensions` in Chrome, enable **Developer mode**, click **Load unpacked**, and select the `extension/` folder.
   - Visit `stake.jp` or `stake.com` and click any odds button to see an instant Shadow DOM overlay with Fair Probability, Weibull Survival stats, Weather, and Stealth Kelly Stake.

## Structure
- `backend/` — FastAPI, SQLite WAL persistence, Monte Carlo & Weibull Survival engines, Cricsheet/Open-Meteo/Polymarket/Kalshi/News connectors.
- `frontend/` — React + TypeScript Dark Obsidian Quant Analytics UI.
- `extension/` — Manifest V3 Chrome Extension Copilot for read-only click-to-analyze overlays.
- `research/` — Deep research documentation covering all markets, APIs, GitHub repositories, and quantitative math.
- `tests/` — Automated unit & end-to-end API tests (`pytest`).
