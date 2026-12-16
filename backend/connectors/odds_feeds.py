"""Real sportsbook & live cricket API connectors (The Odds API, Odds-API.io, OddsPapi, Sportmonks, Roanuz, EntitySport)."""

from __future__ import annotations

from typing import Any, Dict, List

import httpx

from backend.connectors.espn_live import fetch_live_cricket_scores
from backend.connectors.polymarket import fetch_polymarket_markets
from backend.engine.betting_math import calculate_arbitrage, devig_all


async def fetch_the_odds_api_cricket(api_key: str) -> Dict[str, Any]:
    """Fetch real cricket odds from The Odds API when key is configured."""
    if not api_key:
        return {"status": "key_required", "provider": "The Odds API", "events": []}
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            sports_resp = await client.get(
                "https://api.the-odds-api.com/v4/sports",
                params={"apiKey": api_key},
            )
            sports_resp.raise_for_status()
            cricket_keys = [
                s["key"]
                for s in sports_resp.json()
                if "cricket" in s.get("group", "").lower() or "cricket" in s.get("key", "").lower()
            ][:4]
            events: List[Dict[str, Any]] = []
            for sk in cricket_keys:
                ev_resp = await client.get(
                    f"https://api.the-odds-api.com/v4/sports/{sk}/odds",
                    params={"apiKey": api_key, "regions": "uk,au,eu", "markets": "h2h"},
                )
                if ev_resp.status_code == 200:
                    events.extend(ev_resp.json()[:8])
            return {"status": "live", "provider": "The Odds API", "events": events}
    except Exception as exc:
        return {"status": "error", "provider": "The Odds API", "error": str(exc), "events": []}


async def fetch_odds_api_io_cricket(api_key: str) -> Dict[str, Any]:
    """Fetch real cricket events & Stake/multi-book odds from Odds-API.io when key is configured."""
    if not api_key:
        return {"status": "key_required", "provider": "Odds-API.io", "events": []}
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                "https://api.odds-api.io/v3/events",
                params={"apiKey": api_key, "sport": "cricket", "limit": 10},
            )
            resp.raise_for_status()
            data = resp.json()
            events = data if isinstance(data, list) else data.get("data", [])
            return {"status": "live", "provider": "Odds-API.io", "events": events[:10]}
    except Exception as exc:
        return {"status": "error", "provider": "Odds-API.io", "error": str(exc), "events": []}


async def fetch_sportmonks_live_cricket(api_token: str) -> Dict[str, Any]:
    """Fetch real live cricket scores & ball-by-ball from Sportmonks Cricket v2.0 when key is configured."""
    if not api_token:
        return {"status": "key_required", "provider": "Sportmonks Cricket", "matches": []}
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                "https://cricket.sportmonks.com/api/v2.0/livescores",
                params={"api_token": api_token, "include": "localteam,visitorteam,runs"},
            )
            resp.raise_for_status()
            return {"status": "live", "provider": "Sportmonks Cricket", "matches": resp.json().get("data", [])[:12]}
    except Exception as exc:
        return {"status": "error", "provider": "Sportmonks Cricket", "error": str(exc), "matches": []}


async def fetch_all_real_odds_and_scores(api_keys: Dict[str, str]) -> Dict[str, Any]:
    """
    Aggregate ONLY real live data across:
    1. Free ESPNcricinfo Live Scores RSS (zero key)
    2. Free Polymarket Live Cricket Order Books (zero key)
    3. Optional paid odds/cricket keys (The Odds API, Odds-API.io, Sportmonks)
    """
    espn_scores = await fetch_live_cricket_scores(limit=20)
    pm_cricket = await fetch_polymarket_markets(query="", tag_slug="cricket", limit=10)
    the_odds = await fetch_the_odds_api_cricket(api_keys.get("the_odds_api_key", ""))
    odds_io = await fetch_odds_api_io_cricket(api_keys.get("odds_api_io_key", ""))
    sportmonks = await fetch_sportmonks_live_cricket(api_keys.get("sportmonks_api_key", ""))

    # Build real cross-book rows from any live The Odds API events
    real_comparisons: List[Dict[str, Any]] = []
    for ev in the_odds.get("events", []):
        books_out = []
        for bm in ev.get("bookmakers", []):
            h2h = next((m for m in bm.get("markets", []) if m.get("key") == "h2h"), None)
            if not h2h or len(h2h.get("outcomes", [])) < 2:
                continue
            o0, o1 = h2h["outcomes"][0], h2h["outcomes"][1]
            books_out.append(
                {
                    "bookmaker": bm.get("title", bm.get("key", "Book")),
                    "home_name": o0.get("name"),
                    "away_name": o1.get("name"),
                    "home_odds": float(o0["price"]),
                    "away_odds": float(o1["price"]),
                    "commission": 0.02 if "betfair" in bm.get("key", "").lower() else 0.0,
                    "type": "EXCHANGE" if "betfair" in bm.get("key", "").lower() else "BOOK",
                }
            )
        if books_out:
            best_home = max(books_out, key=lambda b: b["home_odds"])
            best_away = max(books_out, key=lambda b: b["away_odds"])
            devigged = devig_all([books_out[0]["home_odds"], books_out[0]["away_odds"]])
            arb = calculate_arbitrage(
                [
                    {"selection": best_home["home_name"], "bookmaker": best_home["bookmaker"], "odds": best_home["home_odds"], "commission": best_home["commission"]},
                    {"selection": best_away["away_name"], "bookmaker": best_away["bookmaker"], "odds": best_away["away_odds"], "commission": best_away["commission"]},
                ],
                total_stake=1000.0,
            )
            real_comparisons.append(
                {
                    "match_id": ev.get("id", ""),
                    "match_title": f"{ev.get('home_team')} vs {ev.get('away_team')}",
                    "market": "Match Winner (Live The Odds API)",
                    "books": books_out,
                    "sharp_fair_probs": {"power": [round(x, 4) for x in devigged["power"]]},
                    "best_arb_scan": arb,
                }
            )

    return {
        "live_scores": espn_scores,
        "polymarket_cricket": pm_cricket,
        "sportsbook_comparisons": real_comparisons,
        "provider_status": [
            {"name": "ESPNcricinfo Live RSS", "status": "LIVE (Free)" if espn_scores["count"] > 0 else "UNAVAILABLE", "items": espn_scores["count"]},
            {"name": "Polymarket Cricket CLOB", "status": "LIVE (Free)" if pm_cricket["available"] else "UNAVAILABLE", "items": pm_cricket["count"]},
            {"name": "The Odds API (Multi-Book)", "status": the_odds["status"].upper(), "items": len(the_odds["events"])},
            {"name": "Odds-API.io (Stake / 500+ Books)", "status": odds_io["status"].upper(), "items": len(odds_io["events"])},
            {"name": "Sportmonks Cricket (Ball-by-Ball)", "status": sportmonks["status"].upper(), "items": len(sportmonks["matches"])},
        ],
    }
