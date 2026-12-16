"""Cricket quantitative modeling: Ball-by-Ball Monte Carlo, Survival Prop Hazard, DLS & SGM."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

import numpy as np


# Base delivery outcome probabilities [0, 1, 2, 3, 4, 6, W] by format & phase
FORMAT_PHASE_PROBS: Dict[str, Dict[str, np.ndarray]] = {
    "T20": {
        "powerplay": np.array([0.36, 0.31, 0.07, 0.01, 0.14, 0.06, 0.05]),
        "middle": np.array([0.31, 0.42, 0.08, 0.01, 0.09, 0.05, 0.04]),
        "death": np.array([0.24, 0.34, 0.09, 0.01, 0.14, 0.11, 0.07]),
    },
    "ODI": {
        "powerplay": np.array([0.46, 0.30, 0.06, 0.01, 0.11, 0.025, 0.035]),
        "middle": np.array([0.40, 0.41, 0.07, 0.01, 0.065, 0.02, 0.025]),
        "death": np.array([0.27, 0.37, 0.09, 0.01, 0.13, 0.08, 0.05]),
    },
    "FC": {
        "powerplay": np.array([0.68, 0.18, 0.04, 0.008, 0.065, 0.004, 0.023]),
        "middle": np.array([0.65, 0.21, 0.045, 0.008, 0.063, 0.006, 0.018]),
        "death": np.array([0.62, 0.22, 0.05, 0.01, 0.07, 0.008, 0.022]),
    },
}

OUTCOME_RUNS = np.array([0, 1, 2, 3, 4, 6, 0], dtype=np.int32)
IS_WICKET = np.array([0, 0, 0, 0, 0, 0, 1], dtype=np.int32)
IS_BOUNDARY = np.array([0, 0, 0, 0, 1, 1, 0], dtype=np.int32)


def _normalize_probs(probs: np.ndarray, scoring_mult: float, wicket_mult: float) -> np.ndarray:
    """Adjust base delivery probabilities for pitch/weather/lineup strength and re-normalize."""
    p = probs.copy()
    p[4] *= scoring_mult
    p[5] *= scoring_mult
    p[1] *= 1.0 + 0.35 * (scoring_mult - 1.0)
    p[6] *= wicket_mult
    p = np.clip(p, 1e-5, None)
    return p / p.sum()


def _phase_for_over(fmt: str, over_idx: int, max_overs: int) -> str:
    """Map over index to tactical cricket phase."""
    if fmt == "T20":
        if over_idx < 6:
            return "powerplay"
        if over_idx < 15:
            return "middle"
        return "death"
    if fmt == "ODI":
        if over_idx < 10:
            return "powerplay"
        if over_idx < 40:
            return "middle"
        return "death"
    # First-Class / Test: new ball first 20 overs of spell, middle thereafter
    if (over_idx % 80) < 18:
        return "powerplay"
    return "middle"


def simulate_cricket_innings_mc(
    fmt: str = "T20",
    current_runs: int = 0,
    current_wickets: int = 0,
    overs_bowled: float = 0.0,
    max_overs: int = 20,
    target: Optional[int] = None,
    scoring_mult: float = 1.0,
    wicket_mult: float = 1.0,
    team_a_strength: float = 0.0,
    n_sims: int = 10000,
    seed: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Vectorized ball-by-ball Monte Carlo simulator across `n_sims` paths.

    Fixes pre-match 1st-innings pitch bias: when overs_bowled == 0 and target is None,
    win probability centers on team strength (since both sides bat on the same pitch)
    while full ball-by-ball simulation prices innings/overs/FOW distributions and live chases.
    """
    fmt_key = fmt.upper()
    if fmt_key not in FORMAT_PHASE_PROBS:
        fmt_key = "T20"

    whole_overs = int(overs_bowled)
    balls_in_over = int(round((overs_bowled - whole_overs) * 10))
    balls_bowled = whole_overs * 6 + min(max(balls_in_over, 0), 5)
    total_balls = max_overs * 6
    rem_balls = max(0, total_balls - balls_bowled)

    if current_wickets >= 10 or rem_balls == 0:
        win_prob = 1.0 if (target is not None and current_runs >= target) else 0.0
        return {
            "n_sims": n_sims,
            "win_prob": win_prob,
            "draw_prob": 0.0,
            "expected_total": float(current_runs),
            "p25_total": float(current_runs),
            "p50_total": float(current_runs),
            "p75_total": float(current_runs),
            "next_6_overs_mean": 0.0,
            "next_10_overs_mean": 0.0,
            "fall_of_next_wicket_runs": float(current_runs),
        }

    rng = np.random.default_rng(seed)
    runs = np.full(n_sims, current_runs, dtype=np.int32)
    wickets = np.full(n_sims, current_wickets, dtype=np.int32)
    active = np.ones(n_sims, dtype=bool)
    fow_runs = np.full(n_sims, -1, dtype=np.int32)
    runs_next_36 = np.zeros(n_sims, dtype=np.int32)
    runs_next_60 = np.zeros(n_sims, dtype=np.int32)

    # Pre-compute normalized distributions per phase for fast loop
    phase_tables = {
        ph: _normalize_probs(arr, scoring_mult, wicket_mult)
        for ph, arr in FORMAT_PHASE_PROBS[fmt_key].items()
    }

    for step in range(rem_balls):
        if not np.any(active):
            break
        cur_over = (balls_bowled + step) // 6
        phase = _phase_for_over(fmt_key, cur_over, max_overs)
        probs = phase_tables[phase]

        # Tail-ender penalty when 7+ wickets down
        tail_active = active & (wickets >= 7)
        normal_active = active & (wickets < 7)

        if np.any(normal_active):
            idx = np.flatnonzero(normal_active)
            draws = rng.choice(7, size=idx.size, p=probs)
            r_step = OUTCOME_RUNS[draws]
            w_step = IS_WICKET[draws]
            runs[idx] += r_step
            wickets[idx] += w_step
            if step < 36:
                runs_next_36[idx] += r_step
            if step < 60:
                runs_next_60[idx] += r_step
            newly_fallen = idx[(w_step == 1) & (fow_runs[idx] == -1)]
            fow_runs[newly_fallen] = runs[newly_fallen]

        if np.any(tail_active):
            idx = np.flatnonzero(tail_active)
            tail_probs = _normalize_probs(probs, scoring_mult=0.72, wicket_mult=1.55)
            draws = rng.choice(7, size=idx.size, p=tail_probs)
            r_step = OUTCOME_RUNS[draws]
            w_step = IS_WICKET[draws]
            runs[idx] += r_step
            wickets[idx] += w_step
            if step < 36:
                runs_next_36[idx] += r_step
            if step < 60:
                runs_next_60[idx] += r_step
            newly_fallen = idx[(w_step == 1) & (fow_runs[idx] == -1)]
            fow_runs[newly_fallen] = runs[newly_fallen]

        active &= wickets < 10
        if target is not None:
            active &= runs < target

    fow_resolved = np.where(fow_runs == -1, runs, fow_runs)

    if target is not None:
        win_prob = float(np.mean(runs >= target))
        tie_prob = float(np.mean(runs == target - 1))
        draw_prob = 0.0
    else:
        par_map = {"T20": 172.0, "ODI": 288.0, "FC": 295.0}
        par = par_map[fmt_key] * scoring_mult / math.sqrt(max(wicket_mult, 0.5))
        strength_shift = min(max(team_a_strength, -0.22), 0.22)
        if balls_bowled == 0:
            # Pre-match: both teams share the same pitch/weather, so win chance reflects real team strength
            base_win = min(max(0.50 + strength_shift, 0.20), 0.80)
        else:
            # In-play 1st innings: blend live par performance with team strength
            live_par_prob = float(np.mean(runs >= par))
            progress = min(balls_bowled / max(total_balls * 0.65, 1.0), 1.0)
            base_win = (1.0 - progress) * (0.50 + strength_shift) + progress * min(max(live_par_prob + strength_shift * 0.5, 0.08), 0.92)

        if fmt_key == "FC":
            draw_prob = 0.28
            win_prob = base_win * (1.0 - draw_prob)
        else:
            draw_prob = 0.0
            win_prob = base_win
        tie_prob = 0.015

    total_line = round(float(np.percentile(runs, 50)) - 0.5) + 0.5
    ov6_line = round(float(np.mean(runs_next_36)) - 0.5) + 0.5
    ov10_line = round(float(np.mean(runs_next_60)) - 0.5) + 0.5
    fow_line = round(float(np.median(fow_resolved)) - 0.5) + 0.5

    # Exact 6-ball single-over distribution by over number (opening-over caution in Over 1 vs Over 4-6)
    def _exact_over_dist(over_num: int) -> tuple[float, Dict[str, float]]:
        caution = 0.80 if over_num == 1 else (0.90 if over_num == 2 else (0.98 if over_num == 3 else 1.06))
        p_ball = _normalize_probs(FORMAT_PHASE_PROBS[fmt_key]["powerplay"], scoring_mult * caution, wicket_mult)
        # Map 7 delivery outcomes -> run pmf over 0..6
        ball_pmf = np.zeros(7, dtype=np.float64)
        for out_idx, r_val in enumerate(OUTCOME_RUNS):
            ball_pmf[r_val] += p_ball[out_idx]
        ov_pmf = ball_pmf.copy()
        for _ in range(5):
            ov_pmf = np.convolve(ov_pmf, ball_pmf)
        runs_axis = np.arange(ov_pmf.size)
        mean_r = float(np.sum(runs_axis * ov_pmf))
        probs_map = {
            str(ln): round(float(np.sum(ov_pmf[runs_axis > ln])), 4)
            for ln in (1.5, 2.5, 3.5, 5.5, 7.5)
        }
        return round(mean_r, 2), probs_map

    over_default_mean, over_default_probs = _exact_over_dist(3)
    single_over_by_num = {str(ov_n): {"mean": m, "probs": pm} for ov_n in range(1, 7) for m, pm in [_exact_over_dist(ov_n)]}

    return {
        "n_sims": n_sims,
        "win_prob": round(min(max(win_prob, 0.005), 0.995), 4),
        "draw_prob": round(draw_prob, 4),
        "tie_prob": round(tie_prob, 4),
        "expected_total": round(float(np.mean(runs)), 1),
        "p25_total": round(float(np.percentile(runs, 25)), 1),
        "p50_total": round(float(np.percentile(runs, 50)), 1),
        "p75_total": round(float(np.percentile(runs, 75)), 1),
        "next_6_overs_mean": round(float(np.mean(runs_next_36)), 1),
        "next_10_overs_mean": round(float(np.mean(runs_next_60)), 1),
        "fall_of_next_wicket_runs": round(float(np.median(fow_resolved)), 1),
        "single_over_mean": over_default_mean,
        "single_over_probs": over_default_probs,
        "single_over_by_num": single_over_by_num,
        "line_probs": {
            "innings_line": total_line,
            "innings_p_over": round(min(max(float(np.mean(runs > total_line)), 0.05), 0.95), 4),
            "ov6_line": ov6_line,
            "ov6_p_over": round(min(max(float(np.mean(runs_next_36 > ov6_line)), 0.05), 0.95), 4),
            "ov10_line": ov10_line,
            "ov10_p_over": round(min(max(float(np.mean(runs_next_60 > ov10_line)), 0.05), 0.95), 4),
            "fow_line": fow_line,
            "fow_p_over": round(min(max(float(np.mean(fow_resolved > fow_line)), 0.05), 0.95), 4),
        },
        "prob_over_par_sample": {
            str(line): round(float(np.mean(runs > line)), 4)
            for line in sorted(
                {
                    int(np.percentile(runs, 25)),
                    int(np.percentile(runs, 50)),
                    int(np.percentile(runs, 75)),
                }
            )
        },
    }


def weibull_survival_player_runs(
    career_avg: float,
    recent_scores: List[int],
    line: float,
    fmt: str = "FC",
    pitch_seam_boost: float = 1.0,
    weather_swing_boost: float = 1.0,
    pace_matchup_ratio: float = 0.65,
    current_team_wickets: int = 0,
    batting_pos: int = 3,
    already_scored: int = 0,
    side: str = "UNDER",
    empirical_hits_over: Optional[int] = None,
    empirical_sample: int = 0,
) -> Dict[str, Any]:
    """
    Weibull survival hazard model + Beta empirical calibration for skewed cricket batter run props.

    S(x) = P(Runs >= x) = exp(-lambda * x^beta).
    Accounts for higher early-ball ("bedding in") dismissal hazard (beta < 1 -> J-shaped curve),
    exponentially decayed recent form, pitch seam/weather swing, and Beta-Binomial shrinkage
    when historical Cricsheet innings exist for the target line.
    """
    # Exponentially recency-weighted recent form (newest innings is last element)
    if recent_scores:
        n_rec = len(recent_scores)
        weights = np.array([0.84 ** (n_rec - 1 - i) for i in range(n_rec)], dtype=np.float64)
        recent_mean = float(np.average(np.asarray(recent_scores, dtype=np.float64), weights=weights))
    else:
        recent_mean = career_avg
    blended_mean = 0.66 * career_avg + 0.34 * recent_mean
    blended_mean = max(blended_mean, 4.0)

    # Shape beta < 1 captures high early dismissal hazard before batter gets set
    beta = 0.84 if fmt.upper() == "FC" else 0.90

    # Context hazard multiplier (>1 increases dismissal hazard, lowers expected runs)
    pos_factor = 1.0 if batting_pos <= 4 else (1.08 if batting_pos <= 6 else 1.28)
    situation_hazard = 1.0
    if current_team_wickets >= 3 and already_scored == 0:
        situation_hazard = 1.07  # Walking into pressure / moving ball

    combined_hazard = (
        1.0
        + 0.45 * (pitch_seam_boost - 1.0)
        + 0.35 * (weather_swing_boost - 1.0)
        + 0.15 * (pace_matchup_ratio - 0.55)
    ) * pos_factor * situation_hazard
    combined_hazard = max(0.65, min(combined_hazard, 1.75))

    adj_mean = blended_mean / combined_hazard
    # For Weibull E[X] = scale * Gamma(1 + 1/beta)
    gamma_term = math.gamma(1.0 + 1.0 / beta)
    scale = adj_mean / gamma_term
    lam = 1.0 / (scale**beta)

    def survival(x: float) -> float:
        if x <= 0:
            return 1.0
        return math.exp(-lam * (x**beta))

    # Conditional survival if batter is already at `already_scored` runs
    s_base = survival(float(already_scored)) if already_scored > 0 else 1.0
    target_threshold = math.floor(line) + 1.0  # Over 19.5 means >= 20
    if target_threshold <= already_scored:
        p_over_param = 1.0
    else:
        p_over_param = min(max(survival(target_threshold) / max(s_base, 1e-6), 0.01), 0.99)

    # Beta-Weibull shrinkage: blend parametric Weibull with real empirical Cricsheet line hit-rate
    emp_shift_over = 0.0
    if already_scored == 0 and empirical_sample >= 4 and empirical_hits_over is not None and p_over_param < 1.0:
        prior_strength = 10.0
        alpha = p_over_param * prior_strength + empirical_hits_over
        beta_b = (1.0 - p_over_param) * prior_strength + (empirical_sample - empirical_hits_over)
        p_over = min(max(alpha / (alpha + beta_b), 0.01), 0.99)
        emp_shift_over = p_over - p_over_param
    else:
        p_over = p_over_param
    p_under = 1.0 - p_over

    # True median of Weibull: scale * (ln 2)^(1/beta)
    true_median = scale * (math.log(2.0) ** (1.0 / beta))
    base_scale = blended_mean / gamma_term
    unadjusted_p_over = math.exp(-(1.0 / (base_scale**beta)) * (target_threshold**beta))

    # Build survival curve points for UI visualization
    curve_x = [0, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100]
    survival_curve = [
        {
            "runs": x,
            "prob_at_least": round(
                1.0 if x <= already_scored else survival(float(x)) / max(s_base, 1e-6), 4
            ),
        }
        for x in curve_x
    ]

    # Explainable driver waterfall aligned to selected side (OVER vs UNDER)
    is_over = "OVER" in side.upper()
    base_p_side = unadjusted_p_over if is_over else (1.0 - unadjusted_p_over)
    param_p_side = p_over_param if is_over else (1.0 - p_over_param)
    emp_shift_side = emp_shift_over if is_over else -emp_shift_over
    drivers = [
        {
            "label": f"Skewed Weibull Survival Baseline (Avg {blended_mean:.1f} -> Median {true_median:.1f})",
            "delta_pct": round((base_p_side - 0.50) * 100.0, 2),
        },
        {
            "label": f"Pitch & Seam Hazard (x{pitch_seam_boost:.2f}) + Weather Swing (x{weather_swing_boost:.2f})",
            "delta_pct": round(((param_p_side - base_p_side) * 0.65) * 100.0, 2),
        },
        {
            "label": f"Matchup & Situation Context (Pos #{batting_pos}, Team {current_team_wickets} wkts)",
            "delta_pct": round(((param_p_side - base_p_side) * 0.35) * 100.0, 2),
        },
    ]
    if empirical_sample >= 4 and empirical_hits_over is not None:
        hits_for_side = empirical_hits_over if is_over else (empirical_sample - empirical_hits_over)
        drivers.append(
            {
                "label": f"Historical Line Hit-Rate Calibration ({hits_for_side}/{empirical_sample} Cricsheet innings)",
                "delta_pct": round(emp_shift_side * 100.0, 2),
            }
        )

    return {
        "line": line,
        "blended_mean": round(blended_mean, 2),
        "adjusted_mean": round(adj_mean, 2),
        "true_median": round(true_median, 2),
        "p_over": round(p_over, 4),
        "p_under": round(p_under, 4),
        "combined_hazard_mult": round(combined_hazard, 3),
        "survival_curve": survival_curve,
        "drivers": drivers,
    }


def dls_resource_remaining(overs_left: float, wickets_lost: int, max_overs: int = 20) -> float:
    """Smooth analytical approximation of Duckworth-Lewis-Stern resource percentage remaining."""
    if overs_left <= 0 or wickets_lost >= 10:
        return 0.0
    o_frac = min(max(overs_left / max(max_overs, 1), 0.0), 1.0)
    w_factor = math.exp(-0.145 * wickets_lost)
    res = (1.0 - math.exp(-2.15 * o_frac)) / (1.0 - math.exp(-2.15)) * w_factor
    return round(min(max(res * 100.0, 0.0), 100.0), 2)


def simulate_joint_sgm(
    legs: List[Dict[str, Any]],
    fmt: str = "FC",
    pitch_seam_boost: float = 1.0,
    n_sims: int = 10000,
) -> Dict[str, Any]:
    """
    Jointly simulate correlated cricket Same-Game Multi (SGM) legs using shared latent match shock.

    Each leg: {"label": str, "marginal_prob": float, "direction_with_batting": int (+1 or -1), "book_odds": float}
    """
    if not legs:
        return {"joint_prob": 0.0, "naive_prob": 0.0, "fair_odds": 0.0, "edge_pct": 0.0}

    rng = np.random.default_rng(42)
    # Shared pitch/conditions latent factor correlates batting & wicket outcomes
    latent_pitch = rng.normal(0.0, 1.0, size=n_sims)
    corr_strength = min(0.55, 0.30 + 0.20 * (pitch_seam_boost - 1.0))

    hits = np.ones(n_sims, dtype=bool)
    naive_prob = 1.0
    book_mult = 1.0

    for leg in legs:
        p = min(max(float(leg["marginal_prob"]), 0.02), 0.98)
        direction = int(leg.get("direction_with_batting", 1))
        naive_prob *= p
        book_mult *= float(leg.get("book_odds", 1.80))

        z_thresh = float(np.quantile(rng.normal(0.0, 1.0, size=20000), 1.0 - p))
        idio = rng.normal(0.0, 1.0, size=n_sims)
        z_leg = (direction * corr_strength) * latent_pitch + math.sqrt(1.0 - corr_strength**2) * idio
        hits &= z_leg > z_thresh

    joint_prob = float(np.mean(hits))
    fair_odds = 1.0 / max(joint_prob, 1e-4)
    # Use book_mult or user-supplied SGM payout
    edge_pct = (joint_prob * book_mult - 1.0) * 100.0
    return {
        "n_sims": n_sims,
        "joint_prob": round(joint_prob, 4),
        "naive_independent_prob": round(naive_prob, 4),
        "correlation_lift_pct": round(((joint_prob / max(naive_prob, 1e-6)) - 1.0) * 100.0, 2),
        "fair_sgm_odds": round(fair_odds, 2),
        "book_naive_odds": round(book_mult, 2),
        "edge_pct": round(edge_pct, 2),
    }
