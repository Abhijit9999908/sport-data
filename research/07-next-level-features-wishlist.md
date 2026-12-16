# 07 — Next-Level "God Mode" Features & Competitive Edge Multipliers

> **Purpose:** High-impact, mathematically grounded capabilities that turn a standard odds/model dashboard into an institutional-grade quantitative cricket & multi-market intelligence engine.

---

## 1. Toss & Playing XI "Shock Detector" (Highest Pre-Match Alpha)
- **Why it matters:** In cricket, the biggest pricing inefficiencies occur in the **3–10 minutes immediately after the Toss and Playing XI announcement** (unexpected injury, extra spinner on a dry deck, key all-rounder left out, heavy dew forecast when a team wins the toss and bowls).
- **How it works:**
  - Automated countdown watcher starting 30 minutes before scheduled start.
  - Instantly ingests official XI & toss outcome, swaps player ratings/bowler-type balance into the simulation engine, and re-runs 10,000 Monte Carlo paths in **< 500 ms**.
  - Fires a **"XI Shock Alert"** showing pre-toss vs. post-toss fair odds before slow bookmakers update their lines.

---

## 2. Live "What-If" Stress Tester & Hedge / Green-Up Calculator
- **Why it matters:** Cricket probabilities jump violently on single deliveries. Knowing *before* the ball is bowled what happens next prevents panic decisions.
- **Capabilities:**
  - **1-Click Next-Ball / Next-Over Impact Matrix:**
    - *"If wicket falls right now:* Fair Odds `1.57` $\rightarrow$ `2.18` (`+38.8%`)"
    - *"If next 2 overs go for 24+ runs:* Fair Odds `1.57` $\rightarrow$ `1.29`"
  - **Auto-Hedge / Cash-Out Math:** Calculates exact Lay/Back hedge stakes on exchanges (`Betfair`) or opposing sides to lock guaranteed profit or cap downside ahead of high-variance overs.

---

## 3. Joint Correlation & Same-Game Multi (SGM) Edge Engine
- **Why it matters:** Bookmakers often price individual legs separately or apply generic correlation haircuts on Same-Game Multis / Parlays.
- **Capabilities:**
  - Because the **Ball-by-Ball Monte Carlo simulator** simulates entire matches jointly, it naturally outputs **true joint probabilities** across correlated outcomes:
    - Example: *Green Day-1 seam pitch* $\rightarrow$ *Team 1st Innings Under* + *Opener Under 19.5* + *Strike Bowler Over 1.5 Wickets*.
    - Example: *Team A to Win* + *No. 3 Batter Over 29.5 Runs*.
  - Compares true simulated joint probability against the sportsbook's combined SGM odds to expose hidden correlation mispricings.

---

## 4. "Explainable Edge" Driver Breakdown (Anti-Black-Box Waterfall)
- **Why it matters:** Never bet blindly on a single opaque percentage like `64%`. You need to know *why* your model disagrees with the market—and spot when the market knows something your model doesn't (e.g., an unconfirmed injury).
- **Example Output on Click:**
  - Base player skill (Weibull survival baseline): `48%`
  - `+8%` Day-1 green pitch + overcast wind (`Open-Meteo` + Venue DNA)
  - `+5%` High early-ball hazard vs. opponent left-arm pace matchup
  - `+4%` Right-skew median adjustment (`19.5` line vs. `14.5` true median)
  - **`= 65% Independent Fair Probability` (vs. `55.6%` break-even at `1.80`)**

---

## 5. Ground & Pitch "DNA Fingerprinting" + Multi-Day Decay Curves
- Built automatically from **Cricsheet** historical ball-by-ball data + **Open-Meteo** historical weather:
  - **Venue DNA Card:** 1st vs. 2nd innings average runs, toss win/bat-first bias, pace vs. spin wicket share, boundary dimensions/six rates.
  - **4-Day / Test Decay Curve (e.g., Plunket Shield):** Models Day 1 morning seam spikes vs. Day 2–3 flat batting vs. Day 4 wearing spin tracks.
  - **Dew Factor Curve (Day-Night T20/ODI):** Quantifies how `dew_point_2m` and `relative_humidity_2m` inflate 2nd-innings run rates and suppress spin grip.

---

## 6. Smart-Money Order Book Heatmap & Fake-Steam Filter
- **Why it matters:** Not every odds drop is real sharp action; thin markets often show noisy flickers.
- **Capabilities:**
  - Tracks **Order Book Imbalance (`OBI`)**, **top-5 ladder liquidity depth**, and **matched volume spikes** on `Betfair`, `Polymarket`, and `Kalshi`.
  - **Confidence Scoring:** Distinguishes **"Confirmed Sharp Steam"** (high matched volume + Betfair/Pinnacle alignment) from **"Thin Noise"** (tiny liquidity gap on one soft book).
  - **Unified TradingView Chart:** Plots **Model Fair Probability**, **Market Implied Probability**, **Wicket/Boundary Markers**, and **Traded Volume Spikes** on one timeline.

---

## 7. Portfolio-Aware Kelly & Stealth Sizing (Bankroll Protection)
- **Correlated Portfolio Kelly:** If you already have exposure on *Central Stags Draw No Bet*, clicking *Cassidy Over 19.5* automatically scales down the recommended Kelly stake because both bets share positive correlation (avoiding hidden over-betting).
- **Soft-Book Stealth Rounding:** Rounds weird exact Kelly outputs like `₹1,437.28` to natural human stakes (`₹1,450`) and tracks soft-book vs. sharp-book win-rate exposure to delay account limiting ("gubbing").
- **Rule-Trap Guardrails:** Automatic warnings when markets have dangerous settlement differences (e.g., **Super Over included vs. Tie Void**, **Dead-Heat rules** on Top Batter/Bowler, **DLS / reduced-overs prop void rules**).

---

## 8. Historical "Time Machine" Strategy Replay
- Replays archived **Cricsheet** ball-by-ball matches synchronized with **Betfair Historical Data** (`.tar` tick streams) at `1x`, `10x`, or `100x` speed.
- Lets you watch every ball, weather shift, model probability curve, and exchange price tick in simulation mode—measuring **Brier Score**, **CLV**, **Slippage-Adjusted P&L**, and **Max Drawdown** across thousands of historical matches before risking real money.
