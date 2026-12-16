"""Open-Meteo live weather connector (100% real data, zero fallback fabrication)."""

from __future__ import annotations

from typing import Any, Dict, Optional

import httpx


def compute_cricket_weather_factors(
    temp_c: float,
    humidity_pct: float,
    dew_point_c: float,
    wind_kmh: float,
    precip_mm: float,
    cloud_pct: float,
) -> Dict[str, Any]:
    """Translate meteorological measurements into cricket swing, dew, and rain impact."""
    swing_boost = 1.0
    if humidity_pct >= 70.0:
        swing_boost += min((humidity_pct - 65.0) * 0.004, 0.12)
    if cloud_pct >= 60.0:
        swing_boost += 0.04
    if wind_kmh >= 18.0:
        swing_boost += min((wind_kmh - 15.0) * 0.003, 0.08)

    dew_spread = max(temp_c - dew_point_c, 0.0)
    dew_boost = 1.0 + max(0.0, (4.0 - dew_spread) * 0.03) if humidity_pct >= 72.0 else 1.0
    rain_risk = "HIGH" if precip_mm >= 1.0 else ("MODERATE" if precip_mm > 0.1 or cloud_pct > 85 else "LOW")

    notes = []
    if swing_boost >= 1.10:
        notes.append("High swing/seam assistance")
    if dew_boost >= 1.06:
        notes.append("Dew factor helps 2nd-innings batting")
    if rain_risk != "LOW":
        notes.append(f"{rain_risk.title()} rain delay risk")
    if not notes:
        notes.append("Clear, neutral conditions")

    return {
        "weather_swing_boost": round(swing_boost, 3),
        "dew_batting_boost": round(dew_boost, 3),
        "rain_risk": rain_risk,
        "summary": "; ".join(notes),
    }


async def fetch_live_weather(lat: float, lon: float, timeout_s: float = 5.0) -> Dict[str, Any]:
    """Fetch real current weather from Open-Meteo for stadium coordinates."""
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,cloud_cover,wind_speed_10m",
        "timezone": "auto",
    }
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            cur = resp.json().get("current", {})
        temp_c = float(cur["temperature_2m"])
        humidity = float(cur["relative_humidity_2m"])
        dew_pt = float(cur["dew_point_2m"])
        precip = float(cur["precipitation"])
        cloud = float(cur["cloud_cover"])
        wind = float(cur["wind_speed_10m"])
        factors = compute_cricket_weather_factors(temp_c, humidity, dew_pt, wind, precip, cloud)
        return {
            "source": "Open-Meteo Live",
            "available": True,
            "temperature_c": temp_c,
            "humidity_pct": humidity,
            "dew_point_c": dew_pt,
            "wind_speed_kmh": wind,
            "precipitation_mm": precip,
            "cloud_cover_pct": cloud,
            **factors,
        }
    except Exception as exc:
        return {
            "source": "Open-Meteo Unavailable",
            "available": False,
            "error": str(exc),
            "weather_swing_boost": 1.0,
            "dew_batting_boost": 1.0,
            "rain_risk": "UNKNOWN",
            "summary": "Live weather unreachable (using neutral 1.0x adjustment)",
        }


async def geocode_venue(query: str, timeout_s: float = 4.0) -> Optional[Dict[str, Any]]:
    """Resolve a city or ground name to coordinates via Open-Meteo Geocoding API."""
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": query, "count": 1, "language": "en"},
            )
            resp.raise_for_status()
            results = resp.json().get("results") or []
            if not results:
                return None
            top = results[0]
            return {
                "name": top.get("name"),
                "country": top.get("country"),
                "latitude": float(top["latitude"]),
                "longitude": float(top["longitude"]),
            }
    except Exception:
        return None
