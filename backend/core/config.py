"""Core configuration and API key management for Sport Data."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Dict

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"
CRICSHEET_DIR = DATA_DIR / "cricsheet"
DB_PATH = DATA_DIR / "edgepulse.db"

DATA_DIR.mkdir(parents=True, exist_ok=True)
CRICSHEET_DIR.mkdir(parents=True, exist_ok=True)

SUPPORTED_API_KEYS: Dict[str, Dict[str, str]] = {
    "stake_api_key": {
        "label": "Stake Sportsbook API Key",
        "tier": "Official Stake X-API-Key (1,000 req/hr all matches & props)",
        "docs": "https://sportsbook-api.stake.com/",
    },
    "sportmonks_api_key": {
        "label": "Sportmonks Cricket API",
        "tier": "Live Ball-by-Ball & Domestic Multi-Day",
        "docs": "https://www.sportmonks.com/cricket-api/",
    },
    "roanuz_api_key": {
        "label": "Roanuz Cricket API",
        "tier": "Live Line & NZ Domestic",
        "docs": "https://www.cricketapi.com/",
    },
    "entitysport_token": {
        "label": "EntitySport Cricket Token",
        "tier": "First-Class / List A / International",
        "docs": "https://www.entitysport.com/",
    },
    "odds_api_io_key": {
        "label": "Odds-API.io Key",
        "tier": "Multi-Bookmaker & Stake WebSockets",
        "docs": "https://odds-api.io/",
    },
    "oddspapi_key": {
        "label": "OddsPapi Key",
        "tier": "Sharp + Stake + Prediction Markets",
        "docs": "https://oddspapi.io/",
    },
    "the_odds_api_key": {
        "label": "The Odds API Key",
        "tier": "40+ Global Bookmakers (REST)",
        "docs": "https://the-odds-api.com/",
    },
    "betfair_app_key": {
        "label": "Betfair Exchange App Key",
        "tier": "Exchange Stream API & Order Books",
        "docs": "https://developer.betfair.com/",
    },
    "groq_api_key": {
        "label": "Groq LPU API Key",
        "tier": "Sub-second News & Lineup Extraction",
        "docs": "https://console.groq.com/",
    },
    "cerebras_api_key": {
        "label": "Cerebras API Key",
        "tier": "2,000+ tok/s Fast Research",
        "docs": "https://cloud.cerebras.ai/",
    },
    "serper_api_key": {
        "label": "Serper Google Search Key",
        "tier": "0.2-0.5s Real-Time Web Search",
        "docs": "https://serper.dev/",
    },
    "exa_api_key": {
        "label": "Exa Neural Search Key",
        "tier": "0.47s Fast Semantic Retrieval",
        "docs": "https://exa.ai/",
    },
}

DEFAULT_ENV_MAP = {k: os.environ.get(k.upper(), "") for k in SUPPORTED_API_KEYS}
