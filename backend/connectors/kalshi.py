"""Kalshi public Trade API v2 connector (100% real data, honest unavailable status on network blocks)."""

from __future__ import annotations

from typing import Any, Dict, List

import httpx


KALSHI_PUBLIC_URL = "https://api.elections.kalshi.com/trade-api/v2/markets"


async def fetch_kalshi_markets(query: str = "", limit: int = 12, timeout_s: float = 5.0) -> Dict[str, Any]:
    """Fetch open Kalshi binary event contracts."""
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.get(
                KALSHI_PUBLIC_URL,
                params={"status": "open", "limit": max(limit * 3, 30)},
            )
            resp.raise_for_status()
            raw_markets = resp.json().get("markets", [])

        q_lower = query.strip().lower()
        markets: List[Dict[str, Any]] = []
        for m in raw_markets:
            title = m.get("title") or m.get("ticker", "")
            subtitle = m.get("subtitle") or ""
            if q_lower and (q_lower not in title.lower() and q_lower not in subtitle.lower()):
                continue

            yes_bid = float(m.get("yes_bid", 0) or 0) / 100.0
            yes_ask = float(m.get("yes_ask", 100) or 100) / 100.0
            last_p = float(m.get("last_price", 50) or 50) / 100.0
            mid = (yes_bid + yes_ask) / 2.0 if (yes_bid > 0 and yes_ask < 1.0) else last_p

            markets.append(
                {
                    "venue": "Kalshi",
                    "ticker": m.get("ticker", ""),
                    "question": title,
                    "subtitle": subtitle,
                    "yes_prob": round(mid, 4),
                    "no_prob": round(1.0 - mid, 4),
                    "yes_decimal_odds": round(1.0 / max(mid, 0.01), 3),
                    "best_bid": round(yes_bid, 4),
                    "best_ask": round(yes_ask, 4),
                    "spread": round(max(yes_ask - yes_bid, 0.0), 4),
                    "volume_24h": float(m.get("volume_24h") or m.get("volume") or 0.0),
                    "open_interest": float(m.get("open_interest") or 0.0),
                }
            )
            if len(markets) >= limit:
                break

        return {"source": "Kalshi Live", "available": True, "count": len(markets), "markets": markets}
    except Exception as exc:
        return {
            "source": "Kalshi Unavailable",
            "available": False,
            "error": str(exc),
            "count": 0,
            "markets": [],
        }
