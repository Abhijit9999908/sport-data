"""Official Stake Sportsbook API v2 connector + Browser Extension live page bridge (100% real data)."""

from __future__ import annotations

import json
import re
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx

from backend.core.config import DATA_DIR


STAKE_BASE_URL = "https://sportsbook-api.stake.com"
STAKE_WEB_BASE = "https://stake.jp"
STAKE_CACHE_DIR = DATA_DIR / "stake_cache"
STAKE_CACHE_DIR.mkdir(parents=True, exist_ok=True)
EXT_LIVE_STORE = STAKE_CACHE_DIR / "extension_captured_matches.json"
RATE_COOLDOWN_FILE = STAKE_CACHE_DIR / "_rate_cooldown.json"


def _get_unauth_cooldown_remaining() -> int:
    if not RATE_COOLDOWN_FILE.exists():
        return 0
    try:
        until = float(json.loads(RATE_COOLDOWN_FILE.read_text(encoding="utf-8")).get("until", 0))
        rem = int(until - time.time())
        return max(0, rem)
    except Exception:
        return 0


def _set_unauth_cooldown(seconds: int = 900) -> None:
    try:
        RATE_COOLDOWN_FILE.write_text(json.dumps({"until": time.time() + seconds}), encoding="utf-8")
    except Exception:
        pass


def build_stake_match_url(match_obj: Dict[str, Any], tournament_id: str = "") -> str:
    """Build exact Stake web page URL for a match (`https://stake.jp/sports/...`)."""
    raw_path = str(match_obj.get("path") or "").strip()
    if raw_path.startswith("/"):
        return f"{STAKE_WEB_BASE}{raw_path}"
    mid = str(match_obj.get("id") or "").strip()
    if mid and tournament_id:
        tournaments = (_read_stale_cache("cricket_tournaments") or {}).get("data", [])
        t_match = next((t for t in tournaments if t.get("id") == tournament_id), None)
        t_path = str((t_match or {}).get("path") or "").strip()
        if t_path.startswith("/"):
            return f"{STAKE_WEB_BASE}{t_path}/{mid}"
        return f"{STAKE_WEB_BASE}/sports/cricket/international/{tournament_id}/{mid}"
    name = str(match_obj.get("name") or match_obj.get("match_title") or "").strip()
    if name:
        return f"{STAKE_WEB_BASE}/sports/search?query={urllib.parse.quote(name)}"
    return f"{STAKE_WEB_BASE}/sports/cricket"


def build_stake_bet_url(match_url: str, market_name: str = "", outcome_label: str = "") -> str:
    """Build a direct link to the exact bet location on Stake using Chromium Text Fragments."""
    base = (match_url or f"{STAKE_WEB_BASE}/sports/cricket").split("#")[0]
    anchor = (market_name or outcome_label).strip()
    if not anchor:
        return base
    return f"{base}#:~:text={urllib.parse.quote(anchor)}"


def _read_cache(name: str, ttl_seconds: int = 300) -> Optional[Any]:
    path = STAKE_CACHE_DIR / f"{name}.json"
    if not path.exists():
        return None
    age = time.time() - path.stat().st_mtime
    if age > ttl_seconds:
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def _read_stale_cache(name: str) -> Optional[Any]:
    path = STAKE_CACHE_DIR / f"{name}.json"
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def _write_cache(name: str, payload: Any) -> None:
    path = STAKE_CACHE_DIR / f"{name}.json"
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


async def _stake_get(path: str, api_key: str = "") -> Dict[str, Any]:
    headers = {"Accept": "application/json"}
    if api_key:
        headers["X-API-Key"] = api_key
    else:
        rem = _get_unauth_cooldown_remaining()
        if rem > 0:
            mins = max(1, (rem + 59) // 60)
            return {
                "ok": False,
                "rate_limited": True,
                "status_code": 429,
                "error": f"Cached mode active (public limit resets in ~{mins}m). Sync real-time anytime with the Chrome Extension on stake.jp or add Stake X-API-Key.",
            }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.get(f"{STAKE_BASE_URL}{path}", headers=headers)
            if resp.status_code == 429:
                if not api_key:
                    retry_after = resp.headers.get("Retry-After")
                    cooldown_s = int(retry_after) if (retry_after and retry_after.isdigit()) else 900
                    _set_unauth_cooldown(min(max(cooldown_s, 180), 3600))
                return {
                    "ok": False,
                    "rate_limited": True,
                    "status_code": 429,
                    "error": "Using cached Stake markets (public limit hit). Open stake.jp with the Chrome Extension or add X-API-Key for instant live refreshes.",
                }
            if resp.status_code == 401:
                return {"ok": False, "rate_limited": False, "status_code": 401, "error": "Invalid or expired Stake X-API-Key."}
            resp.raise_for_status()
            return {"ok": True, "data": resp.json()}
    except Exception as exc:
        return {"ok": False, "rate_limited": False, "error": str(exc)}


def _filter_real_tournaments(tournaments: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Exclude Stake's virtual/simulated SRL leagues so only real cricket appears."""
    return [
        t
        for t in tournaments
        if "srl" not in t.get("id", "").lower() and "simulated" not in t.get("category", "").lower()
    ]


async def fetch_stake_tournaments(api_key: str = "", force: bool = False) -> Dict[str, Any]:
    """Fetch all real Stake cricket tournaments (excluding SRL/simulated)."""
    ttl = 1800 if api_key else 86400
    if not force:
        cached = _read_cache("cricket_tournaments", ttl_seconds=ttl)
        if cached:
            return {"source": "Stake Sportsbook API (Cached)", "available": True, "tournaments": _filter_real_tournaments(cached.get("data", []))}

    res = await _stake_get("/en/sports/cricket/tournaments", api_key=api_key)
    if res.get("ok"):
        _write_cache("cricket_tournaments", res["data"])
        return {"source": "Stake Sportsbook API (Live)", "available": True, "tournaments": _filter_real_tournaments(res["data"].get("data", []))}

    stale = _read_stale_cache("cricket_tournaments")
    if stale:
        return {
            "source": "Stake Sportsbook API (Cached)",
            "available": True,
            "warning": res.get("error"),
            "tournaments": _filter_real_tournaments(stale.get("data", [])),
        }
    return {"source": "Stake Unavailable", "available": False, "error": res.get("error"), "tournaments": []}


async def fetch_stake_matches(tournament_id: str, api_key: str = "", live: bool = False) -> Dict[str, Any]:
    """Fetch real live & upcoming matches + start times for a Stake cricket tournament."""
    cache_name = f"matches_{tournament_id}"
    stale = _read_stale_cache(cache_name)
    has_live_match = live or any(m.get("status") == "live" for m in (stale or {}).get("data", []))
    ttl = (8 if has_live_match else 30) if api_key else (15 if has_live_match else 300)
    cached = _read_cache(cache_name, ttl_seconds=ttl)
    if cached:
        matches = [{**m, "stake_url": build_stake_match_url(m, tournament_id)} for m in cached.get("data", [])]
        return {
            "source": "Stake Sportsbook API (Live)" if has_live_match else "Stake Sportsbook API (Cached)",
            "available": True,
            "tournament_id": tournament_id,
            "matches": matches,
        }

    res = await _stake_get(f"/en/sports/cricket/tournaments/{tournament_id}/matches", api_key=api_key)
    if res.get("ok"):
        _write_cache(cache_name, res["data"])
        matches = [{**m, "stake_url": build_stake_match_url(m, tournament_id)} for m in res["data"].get("data", [])]
        return {
            "source": "Stake Sportsbook API (Live)",
            "available": True,
            "tournament_id": tournament_id,
            "matches": matches,
        }

    stale = _read_stale_cache(cache_name)
    matches = [{**m, "stake_url": build_stake_match_url(m, tournament_id)} for m in (stale.get("data", []) if stale else [])]
    return {
        "source": "Stake Sportsbook Cache" if matches else ("Stake Rate-Limited" if res.get("rate_limited") else "Stake Unavailable"),
        "available": bool(matches),
        "rate_limited": bool(res.get("rate_limited")),
        "error": None if matches else res.get("error"),
        "warning": res.get("error") if matches else None,
        "tournament_id": tournament_id,
        "matches": matches,
    }


def _find_match_in_tournament_cache(tournament_id: str, match_id: str) -> Optional[Dict[str, Any]]:
    """Locate a match (and any embedded `offers`) inside `matches_{tournament_id}.json`."""
    candidates = [STAKE_CACHE_DIR / f"matches_{tournament_id}.json"] if tournament_id else []
    candidates.extend(STAKE_CACHE_DIR.glob("matches_*.json"))
    for p in candidates:
        if not p.exists():
            continue
        try:
            for item in json.loads(p.read_text(encoding="utf-8")).get("data", []):
                if item.get("id") == match_id and item.get("offers"):
                    return item
        except Exception:
            continue
    return None


async def fetch_stake_match_all_bets(
    tournament_id: str, match_id: str, api_key: str = "", live: bool = False, force: bool = False
) -> Dict[str, Any]:
    """Fetch EVERY real market & player prop for a specific Stake match with low-latency live polling."""
    cache_name = f"match_detail_{match_id}"
    props_cache_name = f"match_props_{match_id}"

    stale_detail = _read_stale_cache(cache_name)
    stale_status = ((stale_detail or {}).get("data") or {}).get("status")
    is_live_match = live or (stale_status == "live")
    ttl = (3 if is_live_match else 15) if api_key else (12 if is_live_match else 180)

    detail_data = None if force else _read_cache(cache_name, ttl_seconds=ttl)
    props_data = None if force else _read_cache(props_cache_name, ttl_seconds=max(ttl, 30))
    rate_err = None
    fetched_live = False

    if not detail_data:
        res = await _stake_get(
            f"/en/sports/cricket/tournaments/{tournament_id}/matches/{match_id}",
            api_key=api_key,
        )
        if res.get("ok"):
            detail_data = res["data"]
            _write_cache(cache_name, detail_data)
            fetched_live = True
        else:
            rate_err = res.get("error")
            detail_data = stale_detail
            if not detail_data:
                embedded = _find_match_in_tournament_cache(tournament_id, match_id)
                if embedded:
                    detail_data = {"data": embedded}

    match_obj = (detail_data or {}).get("data")
    has_props_flag = (match_obj or {}).get("props")
    # If Stake explicitly reports `props: false` (e.g. pre-match props closed once live), clear stale pre-match props
    if has_props_flag is False:
        props_data = {"data": []}
    elif not props_data and not rate_err and (api_key or has_props_flag is True or not (match_obj or {}).get("offers")):
        p_res = await _stake_get(
            f"/en/sports/cricket/tournaments/{tournament_id}/matches/{match_id}/props",
            api_key=api_key,
        )
        if p_res.get("ok"):
            props_data = p_res["data"]
            _write_cache(props_cache_name, props_data)
        else:
            props_data = _read_stale_cache(props_cache_name)

    stake_url = build_stake_match_url(match_obj or {"id": match_id}, tournament_id) if match_obj else ""
    actual_status = (match_obj or {}).get("status") or stale_status or ""
    cache_path = STAKE_CACHE_DIR / f"{cache_name}.json"
    cached_age_s = int(max(0.0, time.time() - cache_path.stat().st_mtime)) if cache_path.exists() else None
    return {
        "source": (
            "Stake Sportsbook API (Live)"
            if fetched_live
            else ("Stake Cached (Rate-Limited)" if (rate_err and detail_data) else ("Stake Sportsbook API" if detail_data else "Stake Rate-Limited"))
        ),
        "available": bool(detail_data),
        "is_live": actual_status == "live",
        "match_status": actual_status,
        "cached_age_seconds": cached_age_s,
        "warning": rate_err if (rate_err and match_obj) else None,
        "error": None if match_obj else rate_err,
        "stake_url": stake_url,
        "match": match_obj,
        "props": (props_data or {}).get("data", []),
    }


def save_extension_captured_match(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Store real matches & all visible Stake markets captured directly from user's Chrome tab."""
    store: Dict[str, Any] = {}
    if EXT_LIVE_STORE.exists():
        try:
            store = json.loads(EXT_LIVE_STORE.read_text(encoding="utf-8"))
        except Exception:
            store = {}

    match_key = payload.get("match_url") or payload.get("match_title") or "stake_live_tab"
    store[match_key] = {
        **payload,
        "captured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    EXT_LIVE_STORE.write_text(json.dumps(store, indent=2), encoding="utf-8")
    return {"status": "saved", "total_captured_matches": len(store)}


def load_all_cached_stake_matches() -> List[Dict[str, Any]]:
    """Return all cached official Stake API matches + deep URLs without burning 4/hr quota."""
    out: List[Dict[str, Any]] = []
    seen = set()
    for path in STAKE_CACHE_DIR.glob("matches_*.json"):
        tid = path.stem.removeprefix("matches_")
        try:
            items = json.loads(path.read_text(encoding="utf-8")).get("data", [])
        except Exception:
            items = []
        for sm in items:
            mid = sm.get("id", "")
            if mid and mid not in seen:
                seen.add(mid)
                has_detail = (STAKE_CACHE_DIR / f"match_detail_{mid}.json").exists() or bool(sm.get("offers"))
                out.append(
                    {
                        **sm,
                        "tournament_id": tid,
                        "has_cached_offers": has_detail,
                        "stake_url": build_stake_match_url(sm, tid),
                    }
                )
    return out


def parse_stake_offers_to_cards(
    match_obj: Dict[str, Any],
    props_list: List[Dict[str, Any]],
    match_url: str = "",
) -> List[Dict[str, Any]]:
    """Convert Stake's official `offers` + `selections` + `decimalOdds` schema into typed market cards."""
    resolved_match_url = match_url or build_stake_match_url(match_obj)
    match_name = str(match_obj.get("name") or "")
    team_tokens = [
        t.strip().lower()
        for t in re.split(r"\bvs\.?\b|\bv\b", match_name, flags=re.I)
        if len(t.strip()) >= 3
    ]

    cards: List[Dict[str, Any]] = []
    for offer in match_obj.get("offers", []):
        if offer.get("status") not in (None, "open"):
            continue
        name = offer.get("name", "Market")
        n_low = name.lower()

        raw_sels = [
            s for s in offer.get("selections", [])
            if s.get("available", True) and (s.get("decimalOdds") or s.get("odds"))
        ]
        if not raw_sels:
            continue

        is_single_over = bool(re.search(r"\bover\s+\d+\b", n_low))
        is_dnb = "draw no bet" in n_low
        is_winner = "winner" in n_low or "moneyline" in n_low or "toss" in n_low
        is_top_batter = "top batter" in n_low or "top batsman" in n_low
        has_team_name = any(tok in n_low for tok in team_tokens)
        sel_labels_low = " ".join(str(s.get("name") or s.get("outcome") or "").lower() for s in raw_sels)
        is_ou_market = ("over" in sel_labels_low and "under" in sel_labels_low) or ("total" in n_low and not is_dnb)

        player_name: Optional[str] = None
        if is_dnb or is_winner:
            cat = "Popular"
            mtype = "DRAW_NO_BET" if is_dnb else "MATCH_WINNER"
        elif is_top_batter:
            cat = "Specials"
            mtype = "TEAM_TOP_BATTER"
        elif is_single_over and ("total" in n_low or "runs" in n_low or is_ou_market):
            cat = "Overs"
            mtype = "SINGLE_OVER_RUNS"
        elif ("innings" in n_low or "player" in n_low) and ("total" in n_low or is_ou_market) and not has_team_name:
            cat = "Players"
            mtype = "PLAYER_RUNS"
            cleaned = re.sub(r"^(1st|2nd)\s+innings\s*-\s*", "", name, flags=re.I)
            cleaned = re.sub(r"\s*\b(total\s*runs|total|runs)\b.*$", "", cleaned, flags=re.I).strip()
            comma_m = re.search(r"([A-Z][a-zA-Z'\-]+,\s*[A-Z][a-zA-Z\s'\-]+)", cleaned)
            player_name = comma_m.group(1).strip() if comma_m else (cleaned or None)
        elif "innings" in n_low and ("total" in n_low or "runs" in n_low):
            cat = "Innings"
            mtype = "INNINGS_TOTAL"
        else:
            cat = "Specials"
            mtype = "PLAYER_RUNS" if is_ou_market and "," in name else "MATCH_WINNER"

        outcomes = []
        for idx, sel in enumerate(raw_sels):
            d_odds = float(sel.get("decimalOdds") or sel.get("odds"))
            lbl = str(sel.get("name") or sel.get("outcome") or "Pick")
            l_low = lbl.lower()
            opp_odds = None
            if len(raw_sels) == 2:
                other = raw_sels[1 - idx]
                opp_val = other.get("decimalOdds") or other.get("odds")
                opp_odds = float(opp_val) if opp_val else None

            if "over" in l_low:
                side = "OVER"
            elif "under" in l_low:
                side = "UNDER"
            elif "draw" in l_low or "tie" in l_low:
                side = "DRAW"
            else:
                side = "HOME" if idx == 0 else "AWAY"

            outcomes.append(
                {
                    "label": lbl,
                    "odds": d_odds,
                    "opposing_odds": opp_odds,
                    "line": sel.get("line"),
                    "side": side,
                }
            )
        if outcomes:
            cards.append(
                {
                    "market_name": name,
                    "category": cat,
                    "market_type": mtype,
                    "player_name": player_name,
                    "source_label": "Official Stake Sportsbook API",
                    "stake_bet_url": build_stake_bet_url(resolved_match_url, name),
                    "outcomes": outcomes,
                }
            )

    for pr in props_list:
        comp = pr.get("competitor") or pr.get("team") or "Player"
        pr_outcomes = []
        for ln in pr.get("lines", []):
            o_val = ln.get("overOdds") or ln.get("odds")
            u_val = ln.get("underOdds") or ln.get("odds")
            line_num = float(ln.get("line")) if ln.get("line") is not None else None
            if o_val:
                pr_outcomes.append({"label": f"Over {ln.get('line')}", "odds": float(o_val), "opposing_odds": float(u_val) if u_val else None, "line": line_num, "side": "OVER"})
            if u_val:
                pr_outcomes.append({"label": f"Under {ln.get('line')}", "odds": float(u_val), "opposing_odds": float(o_val) if o_val else None, "line": line_num, "side": "UNDER"})
        if pr_outcomes:
            mkt_lbl = f"{comp} — {pr.get('market') or 'Total'}"
            cards.append(
                {
                    "market_name": mkt_lbl,
                    "category": "Players" if pr.get("type") == "player" else "Specials",
                    "market_type": "PLAYER_RUNS" if pr.get("type") == "player" else "SPECIALS",
                    "player_name": comp if pr.get("type") == "player" else None,
                    "source_label": "Official Stake Props API",
                    "stake_bet_url": build_stake_bet_url(resolved_match_url, comp),
                    "outcomes": pr_outcomes,
                }
            )
    return cards


def load_extension_captured_matches() -> List[Dict[str, Any]]:
    """Return all real Stake matches & bets captured from the Chrome Extension."""
    if not EXT_LIVE_STORE.exists():
        return []
    try:
        store = json.loads(EXT_LIVE_STORE.read_text(encoding="utf-8"))
        return list(store.values())
    except Exception:
        return []


async def search_stake_realtime(query: str, api_key: str = "") -> Dict[str, Any]:
    """
    Real-time search across:
    1. Live Chrome-Extension captured Stake matches & bets (0 rate limit)
    2. Official Stake Cricket Tournaments + cached tournament matches
    3. Live Stake API fetch for matching tournament (when quota / X-API-Key allows)
    """
    q = query.strip().lower()
    captured = load_extension_captured_matches()
    matched_captured = [
        m
        for m in captured
        if not q
        or q in (m.get("match_title") or "").lower()
        or q in (m.get("competition") or "").lower()
        or any(q in (mk.get("market_name") or "").lower() for mk in m.get("markets", []))
    ]

    t_res = await fetch_stake_tournaments(api_key=api_key)
    all_tournaments = t_res.get("tournaments", [])
    matched_tournaments = [
        t
        for t in all_tournaments
        if not q
        or q in (t.get("name") or "").lower()
        or q in (t.get("id") or "").lower()
        or q in (t.get("category") or "").lower()
    ]

    # Collect matches across all cached Stake tournament files
    matched_api_matches: List[Dict[str, Any]] = []
    seen_ids = set()

    for path in STAKE_CACHE_DIR.glob("matches_*.json"):
        tid = path.stem.removeprefix("matches_")
        try:
            items = json.loads(path.read_text(encoding="utf-8")).get("data", [])
        except Exception:
            items = []
        for sm in items:
            mid = sm.get("id", "")
            name = (sm.get("name") or mid).lower()
            if (not q or q in name or q in tid.lower()) and mid not in seen_ids:
                seen_ids.add(mid)
                matched_api_matches.append({**sm, "tournament_id": tid})

    # Only call live Stake API during search if user configured an X-API-Key (so typing never triggers 429 spam)
    rate_limit_msg = None
    if q and api_key and matched_tournaments:
        top_tid = matched_tournaments[0]["id"]
        if not (STAKE_CACHE_DIR / f"matches_{top_tid}.json").exists():
            live_m = await fetch_stake_matches(top_tid, api_key=api_key)
            if live_m.get("error"):
                rate_limit_msg = live_m["error"]
            for sm in live_m.get("matches", []):
                mid = sm.get("id", "")
                if mid not in seen_ids:
                    seen_ids.add(mid)
                    matched_api_matches.append({**sm, "tournament_id": top_tid})

    return {
        "query": query,
        "captured_matches": matched_captured,
        "stake_tournaments": matched_tournaments[:12],
        "stake_matches": matched_api_matches[:20],
        "stake_has_key": bool(api_key),
        "rate_limit_warning": rate_limit_msg,
    }
