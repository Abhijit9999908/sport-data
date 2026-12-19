"""Automated unit and FastAPI integration tests for 100% real-data EdgePulse Quant."""

from __future__ import annotations

import io
import json
import zipfile

from fastapi.testclient import TestClient

from backend.connectors.cricsheet import ingest_cricsheet_zip_bytes
from backend.connectors.stake_api import EXT_LIVE_STORE, parse_stake_offers_to_cards
from backend.core.database import init_db
from backend.engine.betting_math import (
    brier_score,
    calculate_arbitrage,
    calculate_hedge,
    closing_line_value,
    devig_all,
    expected_value,
    kelly_fraction,
    portfolio_correlated_kelly,
    stealth_round_stake,
)
from backend.engine.cricket_sim import (
    dls_resource_remaining,
    simulate_cricket_innings_mc,
    simulate_joint_sgm,
    weibull_survival_player_runs,
)
from backend.main import _find_venue, app


def test_devigging_methods_sum_to_one() -> None:
    res = devig_all([1.61, 2.42])
    for name, probs in res.items():
        assert len(probs) == 2, name
        assert abs(sum(probs) - 1.0) < 1e-6, name
        assert probs[0] > probs[1], name


def test_arbitrage_and_commission() -> None:
    arb = calculate_arbitrage(
        [
            {"selection": "Team A", "bookmaker": "Betfair", "odds": 2.12, "commission": 0.02},
            {"selection": "Team B", "bookmaker": "Stake", "odds": 2.08, "commission": 0.0},
        ],
        total_stake=1000.0,
    )
    assert arb["is_arbitrage"] is True
    assert arb["guaranteed_profit"] > 0.0
    assert abs(sum(l["stake"] for l in arb["legs"]) - 1000.0) < 0.05


def test_hedge_green_up() -> None:
    h = calculate_hedge(back_stake=500.0, back_odds=2.10, lay_odds=1.55, lay_commission=0.02)
    assert h["guaranteed_profit"] > 150.0
    assert abs(h["profit_if_back_wins"] - h["profit_if_back_loses"]) < 0.1


def test_kelly_clv_and_brier() -> None:
    ev = expected_value(0.628, 1.80)
    assert round(ev * 100, 2) == 13.04
    k = kelly_fraction(0.628, 1.80, multiplier=0.25, max_cap=0.05)
    assert 0.03 < k <= 0.05
    pk = portfolio_correlated_kelly(k, existing_match_exposure_frac=0.04)
    assert pk <= k
    assert stealth_round_stake(413.4, step=10.0) == 410.0
    assert round(closing_line_value(1.96, 1.81) * 100, 2) == 8.29
    bs = brier_score([(0.8, 1), (0.2, 0)])
    assert bs is not None and abs(bs - 0.04) < 1e-9


def test_monte_carlo_and_weibull_survival() -> None:
    mc = simulate_cricket_innings_mc(
        fmt="T20",
        current_runs=92,
        current_wickets=2,
        overs_bowled=9.2,
        max_overs=20,
        target=196,
        n_sims=2000,
        seed=7,
    )
    assert 0.01 <= mc["win_prob"] <= 0.99
    assert mc["p25_total"] <= mc["p50_total"] <= mc["p75_total"]

    surv_clear = weibull_survival_player_runs(
        career_avg=22.9,
        recent_scores=[14, 7, 38, 11, 2],
        line=19.5,
        fmt="FC",
        pitch_seam_boost=1.0,
    )
    surv_green = weibull_survival_player_runs(
        career_avg=22.9,
        recent_scores=[14, 7, 38, 11, 2],
        line=19.5,
        fmt="FC",
        pitch_seam_boost=1.22,
    )
    assert abs(surv_clear["p_over"] + surv_clear["p_under"] - 1.0) < 1e-3
    assert surv_clear["true_median"] < surv_clear["adjusted_mean"]
    assert surv_green["p_over"] < surv_clear["p_over"]
    assert 0.0 < dls_resource_remaining(10.0, 2, 20) < 100.0


def test_joint_sgm_correlation() -> None:
    sgm = simulate_joint_sgm(
        legs=[
            {"label": "Team Under", "marginal_prob": 0.56, "direction_with_batting": -1, "book_odds": 1.85},
            {"label": "Player Under", "marginal_prob": 0.62, "direction_with_batting": -1, "book_odds": 1.80},
        ],
        pitch_seam_boost=1.2,
        n_sims=4000,
    )
    assert sgm["joint_prob"] > sgm["naive_independent_prob"]


def test_cricsheet_zip_ingestion(tmp_path) -> None:
    tmp_db = tmp_path / "test_ingest.db"
    init_db(tmp_db)
    sample_match = {
        "info": {"teams": ["Central Stags", "Auckland Aces"], "venue": "McLean Park"},
        "innings": [
            {
                "team": "Central Stags",
                "overs": [
                    {
                        "over": 0,
                        "deliveries": [
                            {"batter": "Test Cricsheet Batter", "bowler": "Test Bowler", "runs": {"batter": 4, "total": 4}},
                            {
                                "batter": "Test Cricsheet Batter",
                                "bowler": "Test Bowler",
                                "runs": {"batter": 0, "total": 0},
                                "wickets": [{"player_out": "Test Cricsheet Batter"}],
                            },
                        ],
                    }
                ],
            }
        ],
    }
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("999999.json", json.dumps(sample_match))
    res = ingest_cricsheet_zip_bytes(
        buf.getvalue(),
        "central_stags",
        max_matches=5,
        db_path=tmp_db,
        matches_dir_override=tmp_path / "matches",
    )
    assert res["matches_parsed"] == 1
    assert res["deliveries_parsed"] == 2
    assert res["players_upserted"] == 1


def test_bugfix_regressions() -> None:
    # 1. _find_venue must resolve match titles & stadiums instead of defaulting to row 0
    assert "Mumbai" in _find_venue("Mumbai Indians vs Chennai Super Kings")["name"]
    assert "Auckland" in _find_venue("Eden Park, Auckland")["name"]

    # 2. Stake card parser must assign HOME/AWAY + opposing_odds + dynamic categories
    cards = parse_stake_offers_to_cards(
        {
            "name": "Mumbai Indians vs Chennai Super Kings",
            "offers": [
                {
                    "name": "Draw No Bet",
                    "status": "open",
                    "selections": [
                        {"name": "Mumbai Indians", "decimalOdds": 1.62},
                        {"name": "Chennai Super Kings", "decimalOdds": 2.25},
                    ],
                },
                {
                    "name": "1st Innings - Kohli, Virat Total",
                    "status": "open",
                    "selections": [
                        {"name": "Over 29.5", "decimalOdds": 1.85, "line": 29.5},
                        {"name": "Under 29.5", "decimalOdds": 1.85, "line": 29.5},
                    ],
                },
                {
                    "name": "1st Innings - Mumbai Indians Total",
                    "status": "open",
                    "selections": [
                        {"name": "Over 175.5", "decimalOdds": 1.90, "line": 175.5},
                        {"name": "Under 175.5", "decimalOdds": 1.90, "line": 175.5},
                    ],
                },
            ],
        },
        [],
    )
    dnb = cards[0]
    assert dnb["outcomes"][0]["side"] == "HOME" and dnb["outcomes"][0]["opposing_odds"] == 2.25
    assert dnb["outcomes"][1]["side"] == "AWAY" and dnb["outcomes"][1]["opposing_odds"] == 1.62
    assert cards[1]["category"] == "Players" and cards[1]["player_name"] == "Kohli, Virat"
    assert cards[2]["category"] == "Innings"

    # 3. Survival drivers must align sign with OVER vs UNDER side
    s_under = weibull_survival_player_runs(22.0, [10, 12], line=24.5, side="UNDER")
    s_over = weibull_survival_player_runs(22.0, [10, 12], line=24.5, side="OVER")
    assert round(s_under["drivers"][0]["delta_pct"] + s_over["drivers"][0]["delta_pct"], 1) == 0.0


def test_api_real_data_endpoints() -> None:
    client = TestClient(app)

    h = client.get("/api/health").json()
    assert h["status"] == "ok"
    assert h["counts"]["players"] > 0

    players = client.get("/api/players/search?q=Bettelheim").json()["players"]
    assert len(players) >= 1

    prop_res = client.post(
        "/api/analyze-bet",
        json={
            "match_title": "Central Stags vs Auckland Aces",
            "format": "FC",
            "market_type": "PLAYER_RUNS",
            "selection": "Bettelheim, Taylor Under 21.5",
            "player_name": "Bettelheim, Taylor",
            "side": "UNDER",
            "line": 21.5,
            "offered_odds": 1.80,
            "opposing_odds": 1.80,
            "include_live_news": False,
        },
    )
    assert prop_res.status_code == 200
    body = prop_res.json()
    assert body["player_found_in_cricsheet"] is True
    assert "plain_explanation" in body

    replay = client.get("/api/replay/steps").json()
    assert len(replay.get("steps", [])) > 0

    assert client.post("/api/simulate/what-if", json={"format": "T20", "current_runs": 80, "current_wickets": 2, "overs_bowled": 10.0}).status_code == 200
    assert client.post("/api/simulate/xi-shock", json={"format": "T20", "dew_expected": True}).status_code == 200

    # Test real browser-extension Stake page ingestion & retrieval (restoring file afterwards)
    prev_ext = EXT_LIVE_STORE.read_text(encoding="utf-8") if EXT_LIVE_STORE.exists() else None
    try:
        ingest = client.post(
            "/api/stake/ingest-page",
            json={
                "match_url": "https://stake.jp/sports/cricket/new-zealand/plunket-shield/test",
                "match_title": "Central Stags vs Auckland Aces",
                "competition": "plunket-shield",
                "status": "LIVE",
                "markets": [
                    {
                        "market_name": "Draw No Bet",
                        "category": "Popular",
                        "outcomes": [
                            {"label": "Central Stags", "odds": 1.57},
                            {"label": "Auckland Aces", "odds": 2.30},
                        ],
                    },
                    {
                        "market_name": "1st Innings - Bettelheim, Taylor Total",
                        "category": "Players",
                        "outcomes": [
                            {"label": "Over 21.5", "odds": 1.80},
                            {"label": "Under 21.5", "odds": 1.80},
                        ],
                    },
                ],
            },
        )
        assert ingest.status_code == 200
        captured = client.get("/api/stake/captured").json()["matches"]
        assert len(captured) >= 1
        assert any(m["match_title"] == "Central Stags vs Auckland Aces" for m in captured)
    finally:
        if prev_ext is None:
            EXT_LIVE_STORE.unlink(missing_ok=True)
        else:
            EXT_LIVE_STORE.write_text(prev_ext, encoding="utf-8")

    srch = client.get("/api/stake/search?q=Plunket").json()
    assert any(t["id"] == "plunket-shield" for t in srch["stake_tournaments"])

    # Regression: Draw No Bet HOME + AWAY probabilities must sum cleanly to 1.0
    dnb_home = client.post(
        "/api/analyze-bet",
        json={
            "match_title": "Central Stags vs Auckland Aces",
            "format": "FC",
            "market_type": "DRAW_NO_BET",
            "selection": "Draw No Bet — Central Stags",
            "side": "HOME",
            "offered_odds": 1.57,
            "include_live_news": False,
        },
    ).json()
    dnb_away = client.post(
        "/api/analyze-bet",
        json={
            "match_title": "Central Stags vs Auckland Aces",
            "format": "FC",
            "market_type": "DRAW_NO_BET",
            "selection": "Draw No Bet — Auckland Aces",
            "side": "AWAY",
            "offered_odds": 2.30,
            "include_live_news": False,
        },
    ).json()
    assert abs(dnb_home["fair_probability"] + dnb_away["fair_probability"] - 1.0) < 0.03

    # Regression: pre-match Draw No Bet on green pitch must not bias 40/60 against Team A
    mc_pre = simulate_cricket_innings_mc(
        fmt="FC",
        current_runs=0,
        current_wickets=0,
        overs_bowled=0.0,
        max_overs=90,
        scoring_mult=0.85,
        wicket_mult=1.15,
        team_a_strength=0.0,
        n_sims=2000,
        seed=99,
    )
    dnb_pre = mc_pre["win_prob"] / (1.0 - mc_pre["draw_prob"])
    assert abs(dnb_pre - 0.5) < 0.02
    assert mc_pre["single_over_by_num"]["1"]["mean"] < mc_pre["single_over_by_num"]["5"]["mean"]

    # Regression: INNINGS_TOTAL uses p50_total, FOW_RUNS uses fall_of_next_wicket_runs
    inn_an = client.post(
        "/api/analyze-bet",
        json={
            "match_title": "Central Stags vs Auckland Aces",
            "format": "FC",
            "market_type": "INNINGS_TOTAL",
            "selection": "1st Innings - Total Runs (245.5)",
            "side": "OVER",
            "line": 245.5,
            "offered_odds": 1.85,
            "include_live_news": False,
        },
    ).json()
    assert inn_an["fair_probability"] < 0.70

    # Full match markets board endpoint
    board = client.post(
        "/api/match-markets-board",
        json={"match_title": "Central Stags vs Auckland Aces", "competition": "Plunket Shield", "format": "FC"},
    ).json()
    cats = {m["category"] for m in board["markets"]}
    assert {"Popular", "Innings", "Overs", "Players"}.issubset(cats)

    # Beta-Weibull empirical shrinkage + recency decay calibration check
    s_hot = weibull_survival_player_runs(22.0, [4, 6, 48, 55], line=21.5, empirical_hits_over=8, empirical_sample=10, side="OVER")
    s_cold = weibull_survival_player_runs(22.0, [55, 48, 6, 4], line=21.5, empirical_hits_over=1, empirical_sample=10, side="OVER")
    assert s_hot["p_over"] > s_cold["p_over"]

    # Home Top Picks scanner endpoint
    hp = client.get("/api/home-top-picks")
    assert hp.status_code == 200
    hp_json = hp.json()
    assert hp_json["stats"]["total_scanned"] > 0
    assert all(p["fair_probability"] >= 0.80 for p in hp_json["locks_80_plus"])

    # TEAM_TOP_BATTER must exclude FC draw prob so HOME + AWAY sums cleanly to 1.0
    tb_away = client.post(
        "/api/analyze-bet",
        json={
            "match_title": "Central Stags vs Auckland Aces",
            "format": "FC",
            "market_type": "TEAM_TOP_BATTER",
            "selection": "Team with Top Batter — Auckland Aces",
            "side": "AWAY",
            "offered_odds": 2.35,
            "include_live_news": False,
        },
    ).json()
    assert tb_away["fair_probability"] < 0.55
    assert "stake.jp" in (tb_away.get("stake_bet_url") or "")

    # Stake cache fallback & direct bet deep links must work for Otago/Canterbury too without 429
    otago_bets = client.get(
        "/api/stake/match-bets",
        params={"tournament_id": "plunket-shield", "match_id": "1797283800000-otago-volts-northern-districts"},
    ).json()
    assert len(otago_bets.get("cards", [])) > 15
    assert "stake.jp/sports/cricket/new-zealand/plunket-shield/1797283800000-otago-volts-northern-districts" in otago_bets.get("stake_url", "")
    assert "#:~:text=" in (otago_bets["cards"][0].get("stake_bet_url") or "")

    # Polymarket deep research must anchor to the live exchange order-book consensus
    pm = client.post(
        "/api/analyze-bet",
        json={
            "match_title": "New Zealand Women vs Bangladesh Women",
            "competition": "Women T20I",
            "format": "T20",
            "market_type": "MATCH_WINNER",
            "selection": "New Zealand Women — Yes",
            "side": "HOME",
            "offered_odds": 1.10,
            "opposing_odds": 10.0,
            "exchange_anchor_prob": 0.904,
            "bookmaker": "Polymarket",
            "include_live_news": False,
        },
    ).json()
    assert pm["fair_probability"] >= 0.85

    # Universal ad-units API, /ads.txt, and /robots.txt verification
    from backend.core.database import get_conn

    with get_conn() as conn:
        prev_row = conn.execute("SELECT value FROM settings WHERE key='ad_units_config'").fetchone()
        prev_val = prev_row["value"] if prev_row else None
    try:
        test_ads = {
            "enabled": True,
            "head_verification_html": '<meta name="adsterra-test" content="ok" />',
            "top_banner_desktop_html": '<div id="test-top-ad">728x90</div>',
            "ads_txt_content": "google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0",
        }
        assert client.post("/api/ads", json=test_ads).status_code == 200
        assert "pub-0000000000000000" in client.get("/ads.txt").text
        assert "Allow: /" in client.get("/robots.txt").text
        assert "adsterra-test" in client.get("/").text
    finally:
        with get_conn() as conn:
            if prev_val is None:
                conn.execute("DELETE FROM settings WHERE key='ad_units_config'")
            else:
                conn.execute(
                    "INSERT INTO settings VALUES ('ad_units_config', ?, '') ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (prev_val,),
                )



