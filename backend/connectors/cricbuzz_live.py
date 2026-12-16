"""Real-time Cricbuzz live & upcoming matches connector (zero API key, zero simulated data)."""

from __future__ import annotations

import re
from typing import Any, Dict, List

import httpx


CRICBUZZ_LIVE_URL = "https://www.cricbuzz.com/cricket-match/live-scores"
CRICBUZZ_UPCOMING_URL = "https://www.cricbuzz.com/cricket-match/live-scores/upcoming-matches"

NZ_TEAM_ALIASES = {
    "Central Districts": "Central Stags",
    "Auckland": "Auckland Aces",
    "Wellington": "Wellington Firebirds",
    "Otago": "Otago Volts",
    "Northern Districts": "Northern Knights",
}


def _enrich_aliases(title: str) -> str:
    out = title
    for official, brand in NZ_TEAM_ALIASES.items():
        if official in out and brand not in out:
            out = out.replace(official, f"{official} ({brand})")
    return out


async def fetch_cricbuzz_live_and_upcoming(limit: int = 30, timeout_s: float = 6.0) -> Dict[str, Any]:
    """Fetch real active & upcoming cricket matches from Cricbuzz public pages."""
    seen_ids = set()
    matches: List[Dict[str, Any]] = []

    try:
        async with httpx.AsyncClient(timeout=timeout_s, follow_redirects=True) as client:
            resp_live = await client.get(CRICBUZZ_LIVE_URL, headers={"User-Agent": "Mozilla/5.0"})
            resp_up = await client.get(CRICBUZZ_UPCOMING_URL, headers={"User-Agent": "Mozilla/5.0"})
            html_combined = (resp_live.text if resp_live.status_code == 200 else "") + "\n" + (resp_up.text if resp_up.status_code == 200 else "")

        pattern = re.compile(r'href="(/live-cricket-scores/(\d+)/([^"]+))"[^>]*title="([^"]+)"')
        for path, mid, slug, raw_title in pattern.findall(html_combined):
            if mid in seen_ids:
                continue
            seen_ids.add(mid)
            title_clean = raw_title.strip()
            lower_t = title_clean.lower()
            # Filter out already-finished matches ("- Complete", " Won", "Drawn", "Tied")
            if any(marker in lower_t for marker in [" - complete", " won", " match drawn", " match tied", " abandoned"]):
                continue

            is_upcoming = "- preview" in lower_t or "starts" in lower_t
            status = "UPCOMING" if is_upcoming else "LIVE"
            display_title = _enrich_aliases(title_clean.split(" - ")[0].strip())

            matches.append(
                {
                    "match_id": f"cb_{mid}",
                    "numeric_id": mid,
                    "title": display_title,
                    "raw_title": title_clean,
                    "slug": slug,
                    "status": status,
                    "url": f"https://www.cricbuzz.com{path}",
                    "source": "Cricbuzz Live",
                }
            )
            if len(matches) >= limit:
                break

        return {"source": "Cricbuzz Live", "available": True, "count": len(matches), "matches": matches}
    except Exception as exc:
        return {"source": "Cricbuzz Unavailable", "available": False, "error": str(exc), "count": 0, "matches": []}


async def fetch_cricbuzz_match_details(
    match_url: str, timeout_s: float = 6.0, include_squads: bool = True
) -> Dict[str, Any]:
    """Fetch real venue, start time, live inningsScoreList, toss, and optional Playing Squads from Cricbuzz."""
    try:
        squads_url = match_url.replace("/live-cricket-scores/", "/cricket-match-squads/")
        async with httpx.AsyncClient(timeout=timeout_s, follow_redirects=True) as client:
            if include_squads:
                resp_main, resp_sq = await client.get(match_url, headers={"User-Agent": "Mozilla/5.0"}), await client.get(
                    squads_url, headers={"User-Agent": "Mozilla/5.0"}
                )
            else:
                resp_main = await client.get(match_url, headers={"User-Agent": "Mozilla/5.0"})
                resp_sq = None
        html = resp_main.text
        desc_m = re.search(r'name="description"\s+content="([^"]+)"', html, re.I)
        title_m = re.search(r"<title>(.*?)</title>", html, re.I | re.S)

        # Extract embedded Cricbuzz match status, state, format, venue, and live score
        custom_status_m = re.search(r'\\"customStatus\\":\\"([^"\\]+)\\"', html)
        state_m = re.search(r'\\"state\\":\\"([^"\\]+)\\"', html)
        format_m = re.search(r'\\"matchFormat\\":\\"([^"\\]+)\\"', html)
        toss_winner_m = re.search(r'\\"tossWinnerName\\":\\"([^"\\]*)\\"', html)
        toss_dec_m = re.search(r'\\"decision\\":\\"([^"\\]*)\\"', html)
        last_wkt_m = re.search(r'\\"lastWicket\\":\\"([^"\\]*)\\"', html)
        venue_m = re.search(r"Venue:\s*&nbsp;\s*([^<\n]+)|Venue:\s*([A-Za-z0-9 ,.'-]+)", html)

        # Extract live innings team, runs, wickets, overs
        inn_matches = re.findall(
            r'\\"batTeamName\\":\\"([^"\\]+)\\",\\"score\\":(\d+),\\"wickets\\":(\d+),\\"overs\\":([0-9.]+)',
            html,
        )
        live_innings = [
            {"team": tm, "runs": int(r), "wickets": int(w), "overs": float(o)}
            for tm, r, w, o in inn_matches
        ]
        if not live_innings:
            runs_m = re.findall(r'\\"score\\":(\d+),\\"wickets\\":(\d+),\\"overs\\":([0-9.]+)', html)
            live_innings = [
                {"team": "", "runs": int(r), "wickets": int(w), "overs": float(o)}
                for r, w, o in runs_m
            ]

        squad_names: List[str] = []
        if resp_sq is not None and resp_sq.status_code == 200:
            slugs = re.findall(r"/profiles/\d+/([a-z0-9-]+)", resp_sq.text)
            for sl in list(dict.fromkeys(slugs)):
                pretty = " ".join(part.capitalize() for part in sl.split("-"))
                squad_names.append(pretty)

        venue_str = ""
        if venue_m:
            venue_str = (venue_m.group(1) or venue_m.group(2) or "").strip()

        return {
            "title": title_m.group(1).strip() if title_m else "",
            "description": desc_m.group(1).strip() if desc_m else "",
            "custom_status": custom_status_m.group(1) if custom_status_m else "",
            "match_state": state_m.group(1) if state_m else "",
            "match_format": format_m.group(1) if format_m else "",
            "venue": venue_str,
            "toss_winner": toss_winner_m.group(1) if toss_winner_m else "",
            "toss_decision": toss_dec_m.group(1) if toss_dec_m else "",
            "last_wicket": last_wkt_m.group(1) if last_wkt_m else "",
            "live_innings": live_innings,
            "squad_players": squad_names,
        }
    except Exception as exc:
        return {"error": str(exc), "squad_players": [], "live_innings": []}
