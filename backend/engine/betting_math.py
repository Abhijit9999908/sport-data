"""Quantitative betting mathematics: devigging, EV, arbitrage, CLV, Kelly, and hedging."""

from __future__ import annotations

import math
from typing import Dict, List, Optional, Tuple

from scipy.optimize import brentq


def decimal_to_implied(decimal_odds: float) -> float:
    """Convert decimal odds (>1.0) to raw implied probability."""
    if decimal_odds <= 1.0:
        raise ValueError(f"Decimal odds must be > 1.0, got {decimal_odds}")
    return 1.0 / decimal_odds


def american_to_decimal(american_odds: float) -> float:
    """Convert American moneyline odds to decimal odds."""
    if american_odds == 0:
        raise ValueError("American odds cannot be 0")
    if american_odds > 0:
        return 1.0 + (american_odds / 100.0)
    return 1.0 + (100.0 / abs(american_odds))


def implied_to_decimal(prob: float) -> float:
    """Convert probability (0 < p < 1) to fair decimal odds."""
    clamped = min(max(prob, 1e-6), 1.0 - 1e-6)
    return 1.0 / clamped


def effective_exchange_odds(decimal_odds: float, commission_rate: float = 0.0) -> float:
    """Adjust decimal odds for exchange net-win commission rate c in [0, 1)."""
    if decimal_odds <= 1.0:
        raise ValueError("Decimal odds must be > 1.0")
    if not (0.0 <= commission_rate < 1.0):
        raise ValueError("Commission rate must be in [0, 1)")
    return 1.0 + (decimal_odds - 1.0) * (1.0 - commission_rate)


def market_overround(decimal_odds_list: List[float]) -> float:
    """Return sum of raw implied probabilities (>1.0 indicates bookmaker vig)."""
    return sum(decimal_to_implied(o) for o in decimal_odds_list)


def devig_multiplicative(decimal_odds_list: List[float]) -> List[float]:
    """Proportional devigging: p_i = IP_i / sum(IP)."""
    ips = [decimal_to_implied(o) for o in decimal_odds_list]
    total = sum(ips)
    return [ip / total for ip in ips]


def devig_additive(decimal_odds_list: List[float]) -> List[float]:
    """Additive devigging: subtracts equal vig share from each outcome, clamped > 0."""
    ips = [decimal_to_implied(o) for o in decimal_odds_list]
    n = len(ips)
    excess = (sum(ips) - 1.0) / n
    adjusted = [max(ip - excess, 1e-6) for ip in ips]
    norm = sum(adjusted)
    return [a / norm for a in adjusted]


def devig_power(decimal_odds_list: List[float]) -> List[float]:
    """Power devigging: find k such that sum(IP_i^k) = 1 (corrects favorite-longshot bias)."""
    ips = [decimal_to_implied(o) for o in decimal_odds_list]
    total = sum(ips)
    if abs(total - 1.0) < 1e-9:
        return ips

    def obj(k: float) -> float:
        return sum(ip**k for ip in ips) - 1.0

    k_opt = brentq(obj, 0.05, 20.0)
    probs = [ip**k_opt for ip in ips]
    s = sum(probs)
    return [p / s for p in probs]


def devig_shin(decimal_odds_list: List[float]) -> List[float]:
    """Shin (1991/1993) devigging modeling informed insider share z."""
    ips = [decimal_to_implied(o) for o in decimal_odds_list]
    total = sum(ips)
    if abs(total - 1.0) < 1e-9:
        return ips
    n = len(ips)

    def shin_probs(z: float) -> List[float]:
        out = []
        for ip in ips:
            disc = max(z**2 + 4.0 * (1.0 - z) * (ip**2) / total, 0.0)
            p = (math.sqrt(disc) - z) / (2.0 * (1.0 - z))
            out.append(p)
        return out

    def obj(z: float) -> float:
        return sum(shin_probs(z)) - 1.0

    z_opt = brentq(obj, 1e-9, 0.999)
    probs = shin_probs(z_opt)
    s = sum(probs)
    return [p / s for p in probs]


def devig_all(decimal_odds_list: List[float]) -> Dict[str, List[float]]:
    """Compute all four standard devigging methods for comparison."""
    return {
        "multiplicative": devig_multiplicative(decimal_odds_list),
        "additive": devig_additive(decimal_odds_list),
        "power": devig_power(decimal_odds_list),
        "shin": devig_shin(decimal_odds_list),
    }


def expected_value(true_prob: float, decimal_odds: float, commission_rate: float = 0.0) -> float:
    """Expected value per 1 unit staked: EV = p * D_eff - 1."""
    d_eff = effective_exchange_odds(decimal_odds, commission_rate)
    return (true_prob * d_eff) - 1.0


def closing_line_value(taken_odds: float, closing_fair_odds: float) -> float:
    """CLV percentage vs. devigged closing fair odds."""
    if closing_fair_odds <= 1.0:
        raise ValueError("Closing fair odds must be > 1.0")
    return (taken_odds / closing_fair_odds) - 1.0


def kelly_fraction(
    true_prob: float,
    decimal_odds: float,
    multiplier: float = 0.25,
    max_cap: float = 0.05,
    commission_rate: float = 0.0,
) -> float:
    """Fractional Kelly criterion with single-bet risk cap."""
    d_eff = effective_exchange_odds(decimal_odds, commission_rate)
    b = d_eff - 1.0
    if b <= 0:
        return 0.0
    raw = (true_prob * d_eff - 1.0) / b
    if raw <= 0:
        return 0.0
    return min(raw * multiplier, max_cap)


def portfolio_correlated_kelly(
    base_kelly: float,
    existing_match_exposure_frac: float,
    correlation: float = 0.35,
    max_match_exposure_frac: float = 0.08,
) -> float:
    """Scale down Kelly fraction when correlated exposure already exists on the same match."""
    if base_kelly <= 0:
        return 0.0
    penalty = max(0.2, 1.0 - abs(correlation) * (existing_match_exposure_frac / max_match_exposure_frac))
    remaining_room = max(0.0, max_match_exposure_frac - existing_match_exposure_frac)
    return min(base_kelly * penalty, remaining_room)


def stealth_round_stake(raw_stake: float, step: float = 10.0) -> float:
    """Round robotic Kelly output (e.g. 412.37) to natural human stake steps."""
    if raw_stake <= 0:
        return 0.0
    if raw_stake < step:
        return round(raw_stake, 0)
    return float(round(raw_stake / step) * step)


def calculate_arbitrage(
    legs: List[Dict[str, float | str]],
    total_stake: float = 1000.0,
) -> Dict[str, object]:
    """
    Evaluate n-way arbitrage with optional exchange commissions.

    Each leg: {"selection": str, "bookmaker": str, "odds": float, "commission": float (optional)}
    """
    eff_odds = [
        effective_exchange_odds(float(leg["odds"]), float(leg.get("commission", 0.0)))
        for leg in legs
    ]
    inv_sum = sum(1.0 / d for d in eff_odds)
    is_arb = inv_sum < 1.0
    roi_pct = ((1.0 / inv_sum) - 1.0) * 100.0
    allocated = []
    guaranteed_return = total_stake / inv_sum
    guaranteed_profit = guaranteed_return - total_stake
    for leg, d_eff in zip(legs, eff_odds):
        stake_i = total_stake / (d_eff * inv_sum)
        allocated.append(
            {
                "selection": leg["selection"],
                "bookmaker": leg["bookmaker"],
                "raw_odds": float(leg["odds"]),
                "effective_odds": round(d_eff, 4),
                "stake": round(stake_i, 2),
                "payout": round(stake_i * d_eff, 2),
            }
        )
    return {
        "is_arbitrage": is_arb,
        "implied_sum": round(inv_sum, 5),
        "arb_roi_pct": round(roi_pct, 3),
        "total_stake": round(total_stake, 2),
        "guaranteed_profit": round(guaranteed_profit, 2),
        "legs": allocated,
    }


def calculate_hedge(
    back_stake: float,
    back_odds: float,
    lay_odds: float,
    lay_commission: float = 0.02,
) -> Dict[str, float]:
    """
    Compute equal-profit green-up lay stake on an exchange against an existing back bet.

    Solves: back_stake * (back_odds - 1) - lay_stake * (lay_odds - 1) = lay_stake * (1 - c) - back_stake
    """
    if back_stake <= 0 or back_odds <= 1.0 or lay_odds <= 1.0:
        raise ValueError("Invalid stake or odds for hedge calculation")
    denom = lay_odds - lay_commission
    lay_stake = (back_stake * back_odds) / denom
    lay_liability = lay_stake * (lay_odds - 1.0)
    profit_if_win = back_stake * (back_odds - 1.0) - lay_liability
    profit_if_lose = lay_stake * (1.0 - lay_commission) - back_stake
    return {
        "lay_stake": round(lay_stake, 2),
        "lay_liability": round(lay_liability, 2),
        "profit_if_back_wins": round(profit_if_win, 2),
        "profit_if_back_loses": round(profit_if_lose, 2),
        "guaranteed_profit": round(min(profit_if_win, profit_if_lose), 2),
    }


def brier_score(predictions: List[Tuple[float, int]]) -> Optional[float]:
    """Compute Brier score over (predicted_prob, actual_outcome_0_or_1) pairs."""
    if not predictions:
        return None
    return sum((p - y) ** 2 for p, y in predictions) / len(predictions)
