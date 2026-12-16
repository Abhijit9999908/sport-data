"""Real Cricsheet open ball-by-ball JSON archive downloader, parser, and replay reader."""

from __future__ import annotations

import hashlib
import io
import json
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx

from backend.core.config import CRICSHEET_DIR, DB_PATH
from backend.core.database import get_conn, utc_now_iso


CRICSHEET_FEEDS: Dict[str, Dict[str, str]] = {
    "central_stags": {
        "label": "Central Stags (Plunket Shield / Super Smash / Ford Trophy)",
        "url": "https://cricsheet.org/downloads/central_stags_json.zip",
        "format": "FC",
    },
    "auckland_aces": {
        "label": "Auckland Aces (Plunket Shield / Super Smash / Ford Trophy)",
        "url": "https://cricsheet.org/downloads/auckland_aces_json.zip",
        "format": "FC",
    },
    "ipl": {
        "label": "Indian Premier League (T20)",
        "url": "https://cricsheet.org/downloads/ipl_json.zip",
        "format": "T20",
    },
    "t20s": {
        "label": "T20 Internationals",
        "url": "https://cricsheet.org/downloads/t20s_json.zip",
        "format": "T20",
    },
    "tests": {
        "label": "Test Matches",
        "url": "https://cricsheet.org/downloads/tests_json.zip",
        "format": "FC",
    },
    "odis": {
        "label": "One-Day Internationals",
        "url": "https://cricsheet.org/downloads/odis_json.zip",
        "format": "ODI",
    },
    "bbl": {
        "label": "Big Bash League (T20)",
        "url": "https://cricsheet.org/downloads/bbl_json.zip",
        "format": "T20",
    },
    "ssm": {
        "label": "NZ Super Smash (T20)",
        "url": "https://cricsheet.org/downloads/ssm_json.zip",
        "format": "T20",
    },
}


def _detect_format(match: Dict[str, Any], default_fmt: str) -> str:
    mtype = str(match.get("info", {}).get("match_type", "")).upper()
    if mtype in ("TEST", "MDM", "FC"):
        return "FC"
    if mtype in ("ODI", "ODM"):
        return "ODI"
    if mtype in ("T20", "IT20"):
        return "T20"
    return default_fmt


def ingest_cricsheet_zip_bytes(
    zip_bytes: bytes,
    feed_key: str,
    max_matches: int = 80,
    db_path: Path = DB_PATH,
    matches_dir_override: Optional[Path] = None,
) -> Dict[str, Any]:
    """
    Parse real Cricsheet JSON match files from a zip archive and upsert:
    - Real players (career innings, runs, not-outs, batting avg, strike rate, recent scores)
    - Real historical matches (teams, event, dates, venue, final scorelines, replay link)
    - Real venue scoring averages
    """
    default_fmt = CRICSHEET_FEEDS.get(feed_key, {}).get("format", "T20")
    fc_stats: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"runs": [], "balls": 0, "not_outs": 0, "team": "Unknown", "pos": [], "history": []}
    )
    t20_stats: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"runs": [], "balls": 0, "not_outs": 0, "team": "Unknown", "pos": [], "history": []}
    )
    venue_totals: Dict[str, List[int]] = defaultdict(list)
    parsed_matches: List[Dict[str, Any]] = []
    deliveries_parsed = 0

    matches_dir = matches_dir_override or (CRICSHEET_DIR / "matches")
    matches_dir.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        # Sort by match date inside JSON so we always ingest the NEWEST matches
        all_names = [n for n in zf.namelist() if n.endswith(".json")]
        dated_files: List[tuple[str, str, bytes]] = []
        for name in all_names[-max(max_matches * 2, 120):]:
            try:
                raw_bytes = zf.read(name)
                m_peek = json.loads(raw_bytes.decode("utf-8"))
                dt = (m_peek.get("info", {}).get("dates") or [""])[0]
                dated_files.append((dt, name, raw_bytes))
            except Exception:
                continue
        dated_files.sort(key=lambda x: x[0])
        selected = dated_files[-max_matches:]

        for match_date, name, raw_bytes in selected:
            try:
                match = json.loads(raw_bytes.decode("utf-8"))
            except Exception:
                continue

            info = match.get("info", {})
            fmt = _detect_format(match, default_fmt)
            match_slug = Path(name).stem
            (matches_dir / f"{match_slug}.json").write_bytes(raw_bytes)

            teams = info.get("teams", ["Team A", "Team B"])
            dates = info.get("dates", [""])
            venue_name = info.get("venue", "Unknown Venue")
            city = info.get("city", "")
            event_name = (info.get("event", {}) or {}).get("name") or info.get("match_type", fmt)
            toss = info.get("toss", {}) or {}
            outcome = info.get("outcome", {}) or {}
            winner = outcome.get("winner")

            innings_summary: List[str] = []
            for idx, inn in enumerate(match.get("innings", [])):
                team = inn.get("team", "Unknown")
                opponent = teams[1] if teams[0] == team and len(teams) > 1 else teams[0]
                inn_runs_total = 0
                inn_wkts_total = 0
                inn_balls = 0
                batter_runs: Dict[str, int] = defaultdict(int)
                batter_balls: Dict[str, int] = defaultdict(int)
                batter_out: Dict[str, bool] = defaultdict(bool)
                batter_how: Dict[str, str] = {}
                batting_order: List[str] = []

                for ov in inn.get("overs", []):
                    for d in ov.get("deliveries", []):
                        deliveries_parsed += 1
                        inn_balls += 1
                        runs_obj = d.get("runs", {})
                        inn_runs_total += int(runs_obj.get("total", 0))
                        batter = d.get("batter")
                        if batter:
                            if batter not in batting_order:
                                batting_order.append(batter)
                            batter_runs[batter] += int(runs_obj.get("batter", 0))
                            if not d.get("extras", {}).get("wides"):
                                batter_balls[batter] += 1
                        for w in d.get("wickets", []):
                            inn_wkts_total += 1
                            p_out = w.get("player_out")
                            if p_out:
                                batter_out[p_out] = True
                                batter_how[p_out] = w.get("kind", "out")

                innings_summary.append(f"{team} {inn_runs_total}/{inn_wkts_total}")
                if idx == 0 and inn_runs_total > 0:
                    venue_totals[venue_name].append(inn_runs_total)

                bucket = fc_stats if fmt == "FC" else t20_stats
                for batter in batting_order:
                    b = bucket[batter]
                    b["team"] = team
                    b["runs"].append(batter_runs[batter])
                    b["balls"] += batter_balls[batter]
                    b["pos"].append(batting_order.index(batter) + 1)
                    is_out = batter_out.get(batter, False)
                    if not is_out:
                        b["not_outs"] += 1
                    b["history"].append(
                        {
                            "date": dates[0] if dates else "",
                            "opponent": opponent,
                            "venue": venue_name,
                            "format": fmt,
                            "runs": batter_runs[batter],
                            "balls": batter_balls[batter],
                            "out": is_out,
                            "dismissal": batter_how.get(batter, "not out"),
                        }
                    )

            parsed_matches.append(
                {
                    "match_id": f"cs_{match_slug}",
                    "title": f"{teams[0]} vs {teams[1]}",
                    "competition": str(event_name),
                    "format": fmt,
                    "team_a": teams[0],
                    "team_b": teams[1],
                    "venue_name": venue_name,
                    "city": city,
                    "date": dates[0] if dates else "",
                    "toss_winner": toss.get("winner"),
                    "toss_decision": toss.get("decision"),
                    "winner": winner,
                    "summary": " | ".join(innings_summary[:2]),
                    "file_slug": match_slug,
                }
            )

    all_batters = set(fc_stats.keys()) | set(t20_stats.keys())
    now = utc_now_iso()
    with get_conn(db_path) as conn:
        for m in parsed_matches:
            v_hash = hashlib.md5(m["venue_name"].strip().lower().encode("utf-8")).hexdigest()[:10]
            v_id = f"venue_{v_hash}"
            conn.execute(
                """
                INSERT OR IGNORE INTO venues
                (venue_id, name, city, country, latitude, longitude, avg_first_innings_fc,
                 avg_first_innings_t20, seam_wicket_pct, spin_wicket_pct, toss_bat_first_win_pct,
                 day1_seam_boost, day4_spin_boost, dew_factor_night, aliases_json)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                (
                    v_id,
                    m["venue_name"],
                    m["city"] or m["venue_name"].split(",")[-1].strip(),
                    "New Zealand" if any(k in m["venue_name"] for k in ["Napier", "Auckland", "Wellington", "Nelson", "Mount Maunganui", "Dunedin", "Christchurch", "Hamilton"]) else "International",
                    -39.5 if "Napier" in m["venue_name"] else (-36.87 if "Auckland" in m["venue_name"] else 19.07),
                    176.91 if "Napier" in m["venue_name"] else (174.74 if "Auckland" in m["venue_name"] else 72.87),
                    round(sum(venue_totals[m["venue_name"]]) / max(len(venue_totals[m["venue_name"]]), 1), 1) if venue_totals[m["venue_name"]] else 295.0,
                    172.0,
                    0.65,
                    0.35,
                    0.50,
                    1.14,
                    1.12,
                    0.15,
                    json.dumps([m["venue_name"], m["city"]]),
                ),
            )
            conn.execute(
                """
                INSERT INTO matches (match_id, title, competition, format, team_a, team_b, venue_id, status, start_time, toss_winner, toss_decision, state_json, updated_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON CONFLICT(match_id) DO UPDATE SET
                    state_json=excluded.state_json,
                    updated_at=excluded.updated_at
                """,
                (
                    m["match_id"],
                    m["title"],
                    m["competition"],
                    m["format"],
                    m["team_a"],
                    m["team_b"],
                    v_id,
                    "ARCHIVE_REAL",
                    m["date"] or now,
                    m["toss_winner"],
                    m["toss_decision"],
                    json.dumps(
                        {
                            "date": m["date"],
                            "winner": m["winner"],
                            "summary": m["summary"],
                            "file_slug": m["file_slug"],
                            "venue_name": m["venue_name"],
                        }
                    ),
                    now,
                ),
            )

        for batter in all_batters:
            fc = fc_stats.get(batter)
            t20 = t20_stats.get(batter)
            team = (fc or t20)["team"]
            pos_list = (fc or t20)["pos"]
            avg_pos = int(round(sum(pos_list) / len(pos_list))) if pos_list else 4

            fc_inn = len(fc["runs"]) if fc else 0
            fc_runs = sum(fc["runs"]) if fc else 0
            fc_no = fc["not_outs"] if fc else 0
            fc_avg = round(fc_runs / max(fc_inn - fc_no, 1), 2) if fc_inn else 0.0
            fc_sr = round((fc_runs / max(fc["balls"], 1)) * 100.0, 1) if (fc and fc["balls"]) else 0.0

            t20_inn = len(t20["runs"]) if t20 else 0
            t20_runs = sum(t20["runs"]) if t20 else 0
            t20_no = t20["not_outs"] if t20 else 0
            t20_avg = round(t20_runs / max(t20_inn - t20_no, 1), 2) if t20_inn else 0.0
            t20_sr = round((t20_runs / max(t20["balls"], 1)) * 100.0, 1) if (t20 and t20["balls"]) else 0.0

            combined_history = ((fc["history"] if fc else []) + (t20["history"] if t20 else []))
            combined_history.sort(key=lambda h: h.get("date", ""))
            last_date = combined_history[-1]["date"] if combined_history else ""
            recent = (fc["runs"] if fc else t20["runs"])[-10:]
            pid = f"cs_{batter.lower().replace(' ', '_').replace(',', '').replace(chr(39), '')}"
            conn.execute(
                """
                INSERT INTO players (
                    player_id, name, team, role, batting_hand, bowling_style, batting_pos,
                    fc_innings, fc_runs, fc_not_outs, fc_avg, fc_sr,
                    t20_innings, t20_avg, t20_sr, recent_scores_json,
                    innings_history_json, last_match_date,
                    pace_dismissal_rate, spin_dismissal_rate, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON CONFLICT(player_id) DO UPDATE SET
                    team=excluded.team,
                    batting_pos=excluded.batting_pos,
                    fc_innings=CASE WHEN excluded.fc_innings > 0 THEN excluded.fc_innings ELSE players.fc_innings END,
                    fc_runs=CASE WHEN excluded.fc_runs > 0 THEN excluded.fc_runs ELSE players.fc_runs END,
                    fc_not_outs=CASE WHEN excluded.fc_innings > 0 THEN excluded.fc_not_outs ELSE players.fc_not_outs END,
                    fc_avg=CASE WHEN excluded.fc_innings > 0 THEN excluded.fc_avg ELSE players.fc_avg END,
                    fc_sr=CASE WHEN excluded.fc_innings > 0 THEN excluded.fc_sr ELSE players.fc_sr END,
                    t20_innings=CASE WHEN excluded.t20_innings > 0 THEN excluded.t20_innings ELSE players.t20_innings END,
                    t20_avg=CASE WHEN excluded.t20_innings > 0 THEN excluded.t20_avg ELSE players.t20_avg END,
                    t20_sr=CASE WHEN excluded.t20_innings > 0 THEN excluded.t20_sr ELSE players.t20_sr END,
                    recent_scores_json=excluded.recent_scores_json,
                    innings_history_json=excluded.innings_history_json,
                    last_match_date=CASE WHEN excluded.last_match_date >= players.last_match_date THEN excluded.last_match_date ELSE players.last_match_date END,
                    updated_at=excluded.updated_at
                """,
                (
                    pid,
                    batter,
                    team,
                    "Top-Order" if avg_pos <= 3 else ("Middle-Order" if avg_pos <= 6 else "Lower-Order"),
                    "Unknown",
                    "Real Cricsheet Record",
                    avg_pos,
                    fc_inn,
                    fc_runs,
                    fc_no,
                    fc_avg,
                    fc_sr,
                    t20_inn,
                    t20_avg,
                    t20_sr,
                    json.dumps(recent),
                    json.dumps(combined_history[-15:]),
                    last_date,
                    0.62,
                    0.38,
                    now,
                ),
            )

    return {
        "feed": feed_key,
        "matches_parsed": len(parsed_matches),
        "deliveries_parsed": deliveries_parsed,
        "players_upserted": len(all_batters),
    }


async def sync_cricsheet_feed(feed_key: str = "central_stags", max_matches: int = 80) -> Dict[str, Any]:
    """Download or load cached real Cricsheet JSON zip archive and index it into SQLite."""
    meta = CRICSHEET_FEEDS.get(feed_key)
    if not meta:
        raise ValueError(f"Unknown Cricsheet feed: {feed_key}")
    cache_file = CRICSHEET_DIR / f"{feed_key}_json.zip"
    if cache_file.exists() and cache_file.stat().st_size > 1000:
        stats = ingest_cricsheet_zip_bytes(cache_file.read_bytes(), feed_key, max_matches=max_matches)
        return {"status": "synced-from-local-cricsheet-zip", **stats}
    try:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
            resp = await client.get(meta["url"])
            resp.raise_for_status()
            zip_bytes = resp.content
        cache_file.write_bytes(zip_bytes)
        stats = ingest_cricsheet_zip_bytes(zip_bytes, feed_key, max_matches=max_matches)
        return {"status": "synced-live-from-cricsheet", **stats}
    except Exception as exc:
        return {
            "status": "error",
            "feed": feed_key,
            "matches_parsed": 0,
            "deliveries_parsed": 0,
            "players_upserted": 0,
            "error": str(exc),
        }


def load_real_match_replay(file_slug: Optional[str] = None) -> Dict[str, Any]:
    """Read an actual Cricsheet JSON match file from disk for real ball-by-ball replay."""
    matches_dir = CRICSHEET_DIR / "matches"
    files = sorted(matches_dir.glob("*.json"))
    if not files:
        return {"error": "No real Cricsheet match files synced yet. Click Sync Cricsheet first.", "steps": []}

    if file_slug and (matches_dir / f"{file_slug}.json").exists():
        target_file = matches_dir / f"{file_slug}.json"
    else:
        # Pick the NEWEST real match by actual match date (e.g., 2026-12 Plunket Shield, not 2016 IPL)
        best_file = files[-1]
        best_date = ""
        for cand in files:
            try:
                cand_json = json.loads(cand.read_text(encoding="utf-8"))
                inns = cand_json.get("innings", [])
                dt = (cand_json.get("info", {}).get("dates") or [""])[0]
                if inns and len((inns[1] if len(inns) > 1 else inns[0]).get("overs", [])) >= 10:
                    if dt >= best_date:
                        best_date = dt
                        best_file = cand
            except Exception:
                continue
        target_file = best_file

    match = json.loads(target_file.read_text(encoding="utf-8"))
    info = match.get("info", {})
    innings = match.get("innings", [])
    if not innings:
        return {"error": "Match has no innings data", "steps": []}

    # Replay 2nd innings (chase) if available, else 1st innings
    inn = innings[1] if len(innings) > 1 else innings[0]
    target: Optional[int] = None
    if len(innings) > 1:
        inn1_runs = sum(
            int(d.get("runs", {}).get("total", 0))
            for ov in innings[0].get("overs", [])
            for d in ov.get("deliveries", [])
        )
        target = inn1_runs + 1

    fmt = _detect_format(match, "T20")
    max_ov = 20 if fmt == "T20" else (50 if fmt == "ODI" else 90)
    steps: List[Dict[str, Any]] = []
    cum_runs = 0
    cum_wkts = 0

    for ov in inn.get("overs", []):
        ov_num = int(ov.get("over", 0)) + 1
        ov_runs = 0
        ov_wkts: List[str] = []
        batters_seen: List[str] = []
        bowler_name = ""
        for d in ov.get("deliveries", []):
            cum_runs += int(d.get("runs", {}).get("total", 0))
            ov_runs += int(d.get("runs", {}).get("total", 0))
            if d.get("batter") and d["batter"] not in batters_seen:
                batters_seen.append(d["batter"])
            if d.get("bowler"):
                bowler_name = d["bowler"]
            for w in d.get("wickets", []):
                cum_wkts += 1
                ov_wkts.append(f"{w.get('player_out', 'Batter')} ({w.get('kind', 'out')})")

        steps.append(
            {
                "over": ov_num,
                "score": f"{cum_runs}/{cum_wkts}",
                "cum_runs": cum_runs,
                "cum_wkts": cum_wkts,
                "over_runs": ov_runs,
                "wickets_in_over": ov_wkts,
                "batters": batters_seen,
                "bowler": bowler_name,
                "max_overs": max_ov,
                "target": target,
                "format": fmt,
            }
        )

    return {
        "file_slug": target_file.stem,
        "title": " vs ".join(info.get("teams", ["Team A", "Team B"])),
        "competition": (info.get("event", {}) or {}).get("name") or fmt,
        "date": (info.get("dates") or [""])[0],
        "venue": info.get("venue", ""),
        "batting_team": inn.get("team", ""),
        "target": target,
        "format": fmt,
        "steps": steps,
    }
