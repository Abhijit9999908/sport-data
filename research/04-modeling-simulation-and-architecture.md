# 04 — Modeling, Simulation, Software Architecture & Operational Reality

---

## Part A: Cricket Modeling & Simulation Layer

### 1. Ball-by-Ball Monte Carlo Simulation (Core Architecture)
Rather than predicting a final win probability with a single black-box number, Monte Carlo simulation models the discrete stochastic process of every remaining ball, naturally pricing **Match Winner**, **Session/Over Totals**, **Fall of Next Wicket**, and **Player Props** simultaneously from the same engine.

1. **Delivery Outcome Distribution (Multinomial):**
   Each legal/illegal delivery samples from outcome classes: `{0, 1, 2, 3, 4, 6, Wicket, Wide, No-Ball/Bye/Leg-Bye}`.
2. **Context-Conditioned Transition Probabilities:**
   Probabilities $P(\text{outcome} \mid \text{state})$ depend on:
   - **Match State:** Innings (1st vs. 2nd), overs/balls remaining, wickets lost, current score, target & Required Run Rate (RRR), recent dot-ball pressure (last 12 balls).
   - **Phase:** Powerplay (Overs 1–6 in T20), Middle (7–15), Death (16–20).
   - **Player Matchup:** Batter strike-rate/boundary/dismissal profile vs. Bowler type (pace vs. spin, left-arm vs. right-arm, death specialist) + incoming batting lineup depth.
   - **Venue & Weather:** Historical venue scoring factor, pitch pace/spin bias, humidity/pressure (swing), and `dew_point_2m` (2nd-innings dew handicap on bowlers).
3. **Vectorized Simulation:**
   Using NumPy (or Numba/Cython/Rust) to run **10,000+ match completions** from the current live state in tens of milliseconds:
   - **Win Probability:** Fraction of simulated paths where Team 2 passes target (or Team 1 defends).
   - **Run Distribution:** Mean, median, and percentiles (e.g., 25th/50th/75th) for `"runs in the first 10 overs"` or `"innings total"`, directly pricing Over/Under and Fancy lines!

### 2. Markov Chain State-Space Models
- State tuple: $S = (\text{Runs Needed}, \text{Wickets Lost}, \text{Balls Remaining})$ (often bucketed or coupled with phase/lineup quality).
- Memoryless transition matrix $S_t \to S_{t+1}$ per ball.
- Closely related to **Duckworth-Lewis-Stern (DLS)** resource curves; DLS resource percentage remaining is a powerful baseline feature for both 1st and 2nd innings models.

### 3. Gradient Boosted Trees (XGBoost / LightGBM) & Deep Sequence Models (LSTM)
- **GBDT (XGBoost / LightGBM):** Consistently outperforms naive logistic regression on second-innings run chases because tree splits capture sharp non-linear regime shifts (e.g., high RRR + 6 wickets down + tail-enders at the crease). Produces well-calibrated probabilities via log-loss optimization and isotonic/Platt calibration.
- **LSTM / Sequence Models:** Useful for capturing short-term momentum (e.g., `Ball_By_Ball_predictor`) or embedding batter/bowler sequences.
- **Hybrid Approach (Industry Best Practice):** Use a calibrated GBDT or hierarchical Bayesian model to estimate **per-ball transition probabilities** (and team/player Elo/Glicko ratings), then feed those into a **fast vectorized Monte Carlo simulator** so all correlated markets (Match Odds + Over/Under + Session + Player Runs) remain internally consistent.

---

## Part B: End-to-End Software Architecture

```text
[Odds Feeds: Betfair Stream, OddsPapi/Odds-API.io, Polymarket/Kalshi]
[Match & Env Feeds: Sportmonks/Roanuz Ball-by-Ball, Open-Meteo]
         │
         ▼
[Ingestion Layer: Python asyncio / Go / Rust Services]
         │  (Normalize schemas, bookie IDs, team/market mappings)
         ▼
[Event Bus / Message Broker: Redis Streams / Redpanda / Kafka]
         ├────────────────────────────────────┬────────────────────────────────┐
         ▼                                    ▼                                ▼
[In-Memory State & Model Engine]      [Time-Series Tick Store]        [Signal & Ledger DB]
(Redis + NumPy/XGBoost Simulator       (QuestDB or TimescaleDB         (PostgreSQL / TimescaleDB:
 + Devigging + Signal Detector)         / ClickHouse for history)       Signals, CLV, Paper/Real P&L)
         │
         ▼
[WebSocket Gateway (FastAPI / Node)]
         │
         ▼
[Dashboard UI: Next.js / React + TradingView Lightweight Charts + Alert Webhooks (Telegram/Discord)]
```

### 1. Time-Series & Storage Choice
| Database | Strengths | Best Role in This System |
| :--- | :--- | :--- |
| **TimescaleDB** (PostgreSQL extension) | Full SQL + ACID transactions + relational JOINs with native time-partitioned hypertables & compression | **Best single-DB choice for starting:** stores both relational data (matches, markets, signals, P&L ledger) and high-volume odds ticks cleanly. |
| **QuestDB** | Purpose-built zero-GC TSDB with extreme raw tick ingestion speed + `SAMPLE BY` / `LATEST ON` SQL | Best if scaling to millions of raw exchange order-book ticks/sec. |
| **ClickHouse** | Columnar OLAP engine (`MergeTree`) with blazing analytical scans over billions of historical rows | Best for massive historical backtesting, market-efficiency audits, and multi-year replay analytics. |

### 2. Data Normalization Challenges (Crucial Engineering Detail)
- **Entity Resolution:** Different feeds spell teams, players, and venues differently (`"Wankhede Stadium"` vs `"Wankhede Stadium, Mumbai"`). Maintain canonical IDs and fuzzy/alias mapping tables.
- **Market & Rule Alignment:** Verify settlement rules before flagging an arb or +EV! E.g., does a bookmaker settle a tied T20 match as **Dead Heat / Void** or **Include Super Over**? Comparing a 2-way Super-Over book against a 3-way regulation book creates **false arbitrage**.

### 3. Signal Types Generated
1. **Model Value (+EV):** `model_prob > market_implied_prob + edge_threshold` (with Kelly stake recommendation).
2. **Sharp-vs-Soft (+EV):** `devigged_sharp_prob (Pinnacle/Betfair) > soft_book_implied_prob + threshold`.
3. **Steam / Odds Movement Alert:** Sudden drop/spike across sharp books or high traded volume spike on Betfair within $N$ seconds.
4. **Arbitrage / Middle Alert:** $\sum (1 / D_{\text{eff}, i}) < 1$ after accounting for exchange commissions and market rules.
5. **In-Play Ball-by-Ball Signal:** Probability jump immediately after a wicket, boundary cluster, or tactical timeout/dew shift.

### 4. Results & Model Validation Tracker
Track every generated signal (even if not bet) with:
- Timestamp, Match ID, Market, Bookmaker, Offered Odds ($D_{\text{taken}}$), Model Probability ($p_{\text{model}}$), Sharp Devigged Probability ($p_{\text{sharp}}$), Recommended Kelly Stake.
- **Evaluation Metrics:**
  - **Brier Score & Log Loss** (probability calibration — is a predicted 60% actually winning ~60% of the time?).
  - **Closing Line Value (CLV %)** vs. devigged closing odds.
  - **Simulated & Realized ROI, Yield, Max Drawdown, Sharpe Ratio** segmented by market type, format (T20/ODI/Test), and pre-match vs. in-play.

---

## Part C: Operational Realities, Risks & Compliance

1. **Latency & Courtsiding:**
   - TV broadcasts lag live action by **7–15 seconds**; courtsiders at stadiums or ultra-low-latency feeds react almost instantaneously.
   - Internal ingestion -> modeling -> UI push should target **< 100–200 ms**, and never rely on TV streams for live trading.
2. **Betfair In-Play Delays & Slippage:**
   - Betfair enforces a **1–8 second in-play bet placement delay** depending on sport/market.
   - During wickets or death-over sixes, order books gap violently ("liquidity air pockets"), causing **slippage** or unmatched orders. Models must check **available liquidity depth** at top 3 ladder levels, not just Last Traded Price (LTP).
3. **Betfair API Transaction Charges & Expert Fee:**
   - Excessive unmatched/errored API calls beyond hourly thresholds incur **API transaction charges**.
   - Consistently profitable exchange traders can become subject to Betfair's **Expert Fee / Premium Charge** structures.
4. **Soft Bookmaker Limiting ("Gubbing"):**
   - Soft books limit winning, arb, and steam-chasing accounts quickly. Long-term automated execution usually converges on **sharp books (Pinnacle/PS3838), exchanges (Betfair/Matchbook/Smarkets), or brokers (BetInAsia/Mollybet)**.
5. **Backtesting Pitfalls:**
   - **Look-ahead bias:** Never train/evaluate pre-match models using closing odds or post-toss lineups before toss time, or leak future match stats into player rolling averages.
   - **Ignoring vig/commission & liquidity:** Backtesting against midpoint odds without realistic spread, 2%–5% commission, and Betfair delay overstates returns dramatically.
6. **Legal, Licensing & TOS:**
   - Commercial redistribution of Betfair or official league data requires vendor/data licenses.
   - Verify local gambling/trading laws, tax rules, and KYC requirements before connecting real-money accounts.
