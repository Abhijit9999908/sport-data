"""Polymarket public Gamma + CLOB order book connector (100% real data, zero fake fallback)."""

from __future__ import annotations

import datetime
import json
from typing import Any, Dict, List

import httpx


GAMMA_URL = "https://gamma-api.polymarket.com"
CLOB_URL = "https://clob.polymarket.com"


def compute_order_book_imbalance(bids: List[Dict[str, Any]], asks: List[Dict[str, Any]], depth: int = 5) -> Dict[str, Any]:
    """Compute top-N Order Book Imbalance (OBI), best bid/ask, spread, and liquidity."""
    top_bids = bids[:depth]
    top_asks = asks[:depth]
    bid_vol = sum(float(b.get("size", 0.0)) for b in top_bids)
    ask_vol = sum(float(a.get("size", 0.0)) for a in top_asks)
    denom = bid_vol + ask_vol
    obi = ((bid_vol - ask_vol) / denom) if denom > 0 else 0.0

    best_bid = float(top_bids[0]["price"]) if top_bids else 0.0
    best_ask = float(top_asks[0]["price"]) if top_asks else 1.0
    midpoint = (best_bid + best_ask) / 2.0 if (top_bids and top_asks) else (best_bid or best_ask)

    return {
        "best_bid": round(best_bid, 4),
        "best_ask": round(best_ask, 4),
        "midpoint": round(midpoint, 4),
        "spread": round(max(best_ask - best_bid, 0.0), 4),
        "bid_volume_top5": round(bid_vol, 2),
        "ask_volume_top5": round(ask_vol, 2),
        "obi": round(obi, 4),
    }


async def fetch_polymarket_markets(
    query: str = "",
    tag_slug: str = "cricket",
    limit: int = 12,
    timeout_s: float = 8.0,
) -> Dict[str, Any]:
    """Fetch real current/upcoming Polymarket events/markets and live CLOB order books (with retry)."""
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    last_exc: Exception | None = None
    for _attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=timeout_s) as client:
                params: Dict[str, Any] = {
                    "active": "true",
                    "closed": "false",
                    "end_date_min": now_iso,
                    "limit": max(limit * 2, 25),
                    "order": "volume24hr",
                    "ascending": "false",
                }
                if tag_slug and not query:
                    params["tag_slug"] = tag_slug

                resp = await client.get(f"{GAMMA_URL}/events", params=params)
                resp.raise_for_status()
                events = resp.json()

                items: List[Dict[str, Any]] = []
                events_grouped: List[Dict[str, Any]] = []
                q_lower = query.strip().lower()
                for ev in events:
                    title = ev.get("title", "")
                    if q_lower and q_lower not in title.lower() and q_lower not in (ev.get("description", "").lower()):
                        continue

                    ev_markets: List[Dict[str, Any]] = []
                    for mkt in ev.get("markets", []):
                        question = mkt.get("question") or title
                        raw_prices = mkt.get("outcomePrices", "[]")
                        prices = json.loads(raw_prices) if isinstance(raw_prices, str) else (raw_prices or [])
                        raw_outcomes = mkt.get("outcomes", "[]")
                        outcomes = json.loads(raw_outcomes) if isinstance(raw_outcomes, str) else (raw_outcomes or ["Yes", "No"])
                        raw_tokens = mkt.get("clobTokenIds", "[]")
                        token_ids = json.loads(raw_tokens) if isinstance(raw_tokens, str) else (raw_tokens or [])

                        if not prices:
                            continue
                        yes_prob = float(prices[0])
                        no_prob = float(prices[1]) if len(prices) > 1 else max(1.0 - yes_prob, 0.01)
                        yes_odds = round(1.0 / max(yes_prob, 0.01), 2)
                        no_odds = round(1.0 / max(no_prob, 0.01), 2)

                        book_metrics = None
                        if token_ids and len(items) < 6:
                            try:
                                b_resp = await client.get(f"{CLOB_URL}/book", params={"token_id": token_ids[0]})
                                if b_resp.status_code == 200:
                                    b_json = b_resp.json()
                                    book_metrics = compute_order_book_imbalance(
                                        b_json.get("bids", []),
                                        b_json.get("asks", []),
                                    )
                            except Exception:
                                book_metrics = None

                        mkt_entry = {
                            "venue": "Polymarket",
                            "event_title": title,
                            "question": question,
                            "group_item_title": mkt.get("groupItemTitle") or question,
                            "outcomes": outcomes,
                            "outcome_prices": [round(float(p), 4) for p in prices],
                            "outcome_odds": [yes_odds, no_odds],
                            "slug": ev.get("slug", ""),
                            "yes_prob": round(yes_prob, 4),
                            "no_prob": round(no_prob, 4),
                            "yes_decimal_odds": yes_odds,
                            "volume_24h": round(float(ev.get("volume24hr") or mkt.get("volumeNum") or 0.0), 2),
                            "liquidity": round(float(mkt.get("liquidityNum") or 0.0), 2),
                            "order_book": book_metrics,
                        }
                        ev_markets.append(mkt_entry)
                        if len(items) < limit:
                            items.append(mkt_entry)

                    if ev_markets:
                        events_grouped.append(
                            {
                                "event_id": f"pm_{ev.get('id', ev.get('slug', ''))}",
                                "title": title,
                                "slug": ev.get("slug", ""),
                                "start_time": ev.get("startTime") or ev.get("eventDate") or ev.get("endDate") or "",
                                "end_time": ev.get("endDate") or "",
                                "volume_24h": round(float(ev.get("volume24hr") or 0.0), 2),
                                "markets_count": len(ev_markets),
                                "markets": ev_markets,
                            }
                        )

                return {
                    "source": "Polymarket Live",
                    "available": True,
                    "count": len(items),
                    "markets": items,
                    "events": events_grouped,
                }
        except Exception as exc:
            last_exc = exc
            continue

    return {
        "source": "Polymarket Unavailable",
        "available": False,
        "error": str(last_exc),
        "count": 0,
        "markets": [],
        "events": [],
    }
