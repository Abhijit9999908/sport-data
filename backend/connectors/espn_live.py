"""Live cricket scores connector using ESPNcricinfo public RSS feed (zero API key)."""

from __future__ import annotations

import hashlib
import re
import xml.etree.ElementTree as ET
from typing import Any, Dict, List

import httpx


ESPN_LIVE_RSS = "https://static.cricinfo.com/rss/livescores.xml"


def _parse_match_item(title: str, link: str) -> Dict[str, Any]:
    """Parse ESPNcricinfo RSS score line into structured match fields."""
    is_live = "*" in title
    parts = [p.strip() for p in title.split(" v ", 1)]
    team_a_raw = parts[0] if parts else title
    team_b_raw = parts[1] if len(parts) > 1 else ""

    score_re = re.compile(r"^(.*?)\s+(\d+/\d+.*)$")
    m_a = score_re.match(team_a_raw)
    m_b = score_re.match(team_b_raw)

    team_a = m_a.group(1).strip() if m_a else team_a_raw.replace("*", "").strip()
    score_a = m_a.group(2).strip() if m_a else ""
    team_b = m_b.group(1).strip() if m_b else team_b_raw.replace("*", "").strip()
    score_b = m_b.group(2).strip() if m_b else ""

    match_name = f"{team_a} vs {team_b}" if (team_a and team_b) else (team_a or team_b)
    has_score = bool(score_a or score_b)
    match_id_m = re.search(r"/match/(\d+)\.html", link)
    match_id = f"espn_{match_id_m.group(1)}" if match_id_m else f"espn_{hashlib.md5(title.encode('utf-8')).hexdigest()[:10]}"

    return {
        "match_id": match_id,
        "raw_title": title,
        "match_name": match_name,
        "team_a": team_a,
        "score_a": score_a,
        "team_b": team_b,
        "score_b": score_b,
        "is_live": is_live or has_score,
        "url": link,
        "source": "ESPNcricinfo Live RSS",
    }


async def fetch_live_cricket_scores(limit: int = 20, timeout_s: float = 5.0) -> Dict[str, Any]:
    """Fetch real-time live and recent cricket match scores without any API key."""
    try:
        async with httpx.AsyncClient(timeout=timeout_s, follow_redirects=True) as client:
            resp = await client.get(ESPN_LIVE_RSS, headers={"User-Agent": "Mozilla/5.0"})
            resp.raise_for_status()
        root = ET.fromstring(resp.text)
        items: List[Dict[str, Any]] = []
        for item in root.findall(".//item")[:limit]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            if title:
                items.append(_parse_match_item(title, link))
        return {
            "source": "espn-rss-live",
            "count": len(items),
            "matches": items,
        }
    except Exception as exc:
        return {
            "source": "espn-rss-unavailable",
            "error": str(exc),
            "count": 0,
            "matches": [],
        }
