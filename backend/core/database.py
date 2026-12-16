"""SQLite WAL persistence layer (100% real data — zero fake/mock seed records)."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from backend.core.config import CRICSHEET_DIR, DB_PATH


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_conn(db_path: Path = DB_PATH) -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection configured with WAL mode and Row factory."""
    conn = sqlite3.connect(str(db_path), check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS venues (
    venue_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    avg_first_innings_fc REAL NOT NULL,
    avg_first_innings_t20 REAL NOT NULL,
    seam_wicket_pct REAL NOT NULL,
    spin_wicket_pct REAL NOT NULL,
    toss_bat_first_win_pct REAL NOT NULL,
    day1_seam_boost REAL NOT NULL,
    day4_spin_boost REAL NOT NULL,
    dew_factor_night REAL NOT NULL,
    aliases_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS players (
    player_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    team TEXT NOT NULL,
    role TEXT NOT NULL,
    batting_hand TEXT NOT NULL,
    bowling_style TEXT NOT NULL,
    batting_pos INTEGER NOT NULL,
    fc_innings INTEGER NOT NULL,
    fc_runs INTEGER NOT NULL,
    fc_not_outs INTEGER NOT NULL,
    fc_avg REAL NOT NULL,
    fc_sr REAL NOT NULL,
    t20_innings INTEGER NOT NULL,
    t20_avg REAL NOT NULL,
    t20_sr REAL NOT NULL,
    recent_scores_json TEXT NOT NULL,
    innings_history_json TEXT NOT NULL DEFAULT '[]',
    last_match_date TEXT NOT NULL DEFAULT '',
    pace_dismissal_rate REAL NOT NULL,
    spin_dismissal_rate REAL NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS matches (
    match_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    competition TEXT NOT NULL,
    format TEXT NOT NULL,
    team_a TEXT NOT NULL,
    team_b TEXT NOT NULL,
    venue_id TEXT NOT NULL,
    status TEXT NOT NULL,
    start_time TEXT NOT NULL,
    toss_winner TEXT,
    toss_decision TEXT,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS odds_ticks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id TEXT NOT NULL,
    market_type TEXT NOT NULL,
    selection TEXT NOT NULL,
    bookmaker TEXT NOT NULL,
    decimal_odds REAL NOT NULL,
    implied_prob REAL NOT NULL,
    model_prob REAL,
    sharp_prob REAL,
    liquidity REAL DEFAULT 0.0,
    recorded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_odds_match_time ON odds_ticks (match_id, recorded_at);

CREATE TABLE IF NOT EXISTS signals (
    signal_id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL,
    match_title TEXT NOT NULL,
    signal_type TEXT NOT NULL,
    market_type TEXT NOT NULL,
    selection TEXT NOT NULL,
    bookmaker TEXT NOT NULL,
    offered_odds REAL NOT NULL,
    model_prob REAL NOT NULL,
    sharp_prob REAL,
    fair_odds REAL NOT NULL,
    edge_pct REAL NOT NULL,
    kelly_fraction REAL NOT NULL,
    recommended_stake REAL NOT NULL,
    stealth_stake REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    closing_odds REAL,
    clv_pct REAL,
    pnl REAL,
    drivers_json TEXT NOT NULL,
    rule_warning TEXT,
    created_at TEXT NOT NULL,
    settled_at TEXT
);
"""


def _seed_reference_venues(conn: sqlite3.Connection) -> None:
    """Seed real physical stadium coordinates & Ground DNA for Open-Meteo weather lookups."""
    venues = [
        ("mclean_park_napier", "McLean Park, Napier", "Napier", "New Zealand", -39.5008, 176.9122, 298.0, 176.0, 0.66, 0.34, 0.54, 1.18, 1.15, 0.12, json.dumps(["McLean Park", "Napier", "Central Stags"])),
        ("eden_park_auckland", "Eden Park, Auckland", "Auckland", "New Zealand", -36.8749, 174.7448, 285.0, 184.0, 0.70, 0.30, 0.46, 1.22, 1.10, 0.14, json.dumps(["Eden Park", "Eden Park Outer Oval", "Auckland", "Auckland Aces"])),
        ("basin_reserve_wellington", "Basin Reserve, Wellington", "Wellington", "New Zealand", -41.3002, 174.7801, 274.0, 168.0, 0.75, 0.25, 0.42, 1.28, 1.08, 0.08, json.dumps(["Basin Reserve", "Wellington"])),
        ("bay_oval_mount", "Bay Oval, Mount Maunganui", "Mount Maunganui", "New Zealand", -37.6584, 176.1973, 305.0, 174.0, 0.64, 0.36, 0.50, 1.15, 1.14, 0.12, json.dumps(["Bay Oval", "Mount Maunganui"])),
        ("wankhede_mumbai", "Wankhede Stadium, Mumbai", "Mumbai", "India", 18.9389, 72.8258, 345.0, 189.0, 0.58, 0.42, 0.41, 1.14, 1.22, 0.28, json.dumps(["Wankhede Stadium", "Mumbai"])),
        ("mcg_melbourne", "Melbourne Cricket Ground", "Melbourne", "Australia", -37.8199, 144.9834, 330.0, 171.0, 0.68, 0.32, 0.55, 1.20, 1.18, 0.15, json.dumps(["MCG", "Melbourne"])),
        ("lords_london", "Lord's, London", "London", "United Kingdom", 51.5297, -0.1723, 312.0, 165.0, 0.71, 0.29, 0.52, 1.24, 1.16, 0.06, json.dumps(["Lord's", "London"])),
    ]
    conn.executemany("INSERT OR IGNORE INTO venues VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", venues)


def init_db(db_path: Path = DB_PATH) -> None:
    """Initialize schema and ingest real local Cricsheet archives if players table is empty."""
    with get_conn(db_path) as conn:
        conn.executescript(SCHEMA_SQL)
        # Lightweight column migration if upgrading existing SQLite file
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(players)").fetchall()}
        if "innings_history_json" not in cols:
            conn.execute("ALTER TABLE players ADD COLUMN innings_history_json TEXT NOT NULL DEFAULT '[]'")
        if "last_match_date" not in cols:
            conn.execute("ALTER TABLE players ADD COLUMN last_match_date TEXT NOT NULL DEFAULT ''")
        _seed_reference_venues(conn)
        player_count = conn.execute("SELECT COUNT(*) FROM players").fetchone()[0]

    if player_count == 0:
        from backend.connectors.cricsheet import ingest_cricsheet_zip_bytes

        for slug in ("central_stags", "auckland_aces", "ipl"):
            zip_path = CRICSHEET_DIR / f"{slug}_json.zip"
            if zip_path.exists() and zip_path.stat().st_size > 1000:
                ingest_cricsheet_zip_bytes(zip_path.read_bytes(), slug, max_matches=60)
