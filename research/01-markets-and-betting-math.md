# 01 — Betting Markets, Market Ecosystem & Quantitative Math

---

## Part A: Complete Taxonomy of Cricket Betting Markets

Cricket offers one of the deepest, most fragmented market ecosystems in sports betting because matches span distinct phases (Powerplay, Middle, Death), formats (T20, T10, ODI, Test/First-Class), and regional exchange styles (UK/Global Exchanges vs. Asian/Subcontinent "Fancy" books).

### 1. Core Match & Fixed-Odds Bookmaker Markets
- **Match Winner (1X2 / Moneyline):**
  - 2-way in T20/ODI (if Super Over / tie rules settle winner, or Draw/Tie Void depending on house rules).
  - 3-way in Test / First-Class cricket (Team A, Draw, Team B).
- **Tied Match:** Yes/No on whether scores finish level at the end of regulation.
- **Draw No Bet:** Team A or Team B; stake refunded if the Test match ends in a draw.
- **Double Chance:** Team A or Draw, Team B or Draw, Team A or Team B.
- **Completed Match:** Yes/No on whether the fixture reaches an official result (weather/abandonment protection).
- **To Win the Toss:** Binary pre-match coin-toss market (useful mostly for assessing market sentiment or correlation with venue toss bias).

### 2. Peer-to-Peer Betting Exchange Markets (Betfair / Matchbook / Smarkets / BETDAQ)
- **Back & Lay Match Odds:** Users can bet *for* (Back) or *against* (Lay) any team, acting as liquidity takers or market makers.
- **In-Play Trading / Cash Out:** Entering and exiting positions ball-by-ball to hedge exposure ("greening up") before match completion.
- **Exchange Completed Match / Tied Match / Innings Runs:** Order-book driven markets with visible price ladders and traded volumes.

### 3. Session & Over/Under Markets
- **Innings Total Runs (Over/Under):** Total runs scored by Team A or Team B in their full innings.
- **Powerplay / Group of Overs Runs:** e.g., First 6 overs (T20), First 10 or 15 overs (ODI) — directly matches models estimating `"runs in the first 10 overs"`.
- **Single Over Runs (Over/Under or Exact):** Total runs conceded in a specific over (e.g., Over 10 Over/Under 7.5 runs).
- **Test Match Session Runs:** Runs scored in Session 1 (Morning), Session 2 (Afternoon), or Session 3 (Evening) on a specific day.
- **Highest Scoring Over:** Which over yields the most runs in an innings.

### 4. "Fancy" & Lambi Pari Markets (Subcontinent / Asian Exchange Style)
High-tempo, yes/no (Not/Yes, Khai/Lagai) line markets popular across Asian betting platforms:
- **Lambi Pari (Long Session):** Projected full-innings total runs line (e.g., Team A 20-over or 50-over total Yes/No at line `315.5`).
- **Session Fancy (6 / 10 / 15 Over Lines):** Dynamic over/under run lines updated after every ball.
- **Fall of Next Wicket (Runs / Over):** Total team score when the next wicket falls (e.g., `112.5` runs), or the over number of the next wicket.
- **Method of Next Dismissal:** Caught, Bowled, LBW, Run Out, Stumped.
- **Runs Off Next Delivery:** Exact runs or range off the very next ball (`0`, `1`, `2`, `4`, `6`, Wide, No-Ball).

### 5. Player Props & Performance Markets
- **Top Batter / Top Bowler:** Team top scorer / top wicket-taker, or overall match top scorer / top wicket-taker (dead-heat rules apply on ties).
- **Player Runs (Over/Under):** Individual batter run lines (e.g., Over/Under `35.5` runs).
- **Player Wickets (Over/Under):** Individual bowler wicket lines (e.g., Over/Under `1.5` wickets).
- **Batter Milestones:** To score a 50 (`50+`), Century (`100+`), or Double Century.
- **Player Performance Index:** Points-based composite market (points awarded per run, wicket, catch, stumping).
- **Head-to-Head Player Matchups:** Which of two nominated players scores more runs or takes more wickets.

### 6. Micro-Markets & Specialty Props
- **Total Boundaries (Over/Under):** Total 4s and/or 6s in a match, innings, or powerplay.
- **Most Sixes / Most Fours:** Team comparison on boundary counts.
- **First Boundary / First Six:** First team or player to hit a 4 or 6.
- **Boundary in Over (Yes/No):** Whether a 4 or 6 occurs in the current/next over.
- **Wicket in Over (Yes/No):** Whether a wicket falls in the current/next over.
- **Total Extras (Wides / No-Balls):** Over/Under on extras conceded.
- **Duck Check:** Whether any batter is dismissed for 0 runs.

---

## Part B: Multi-Sport & Prediction Market Formats

If expanding beyond cricket to other sports:
- **Moneyline / 1X2:** Straight win (with or without Draw).
- **Point Spread / Run Line / Puck Line / Asian Handicap:** Handicapping scores (including quarter/half-goal Asian Handicaps like `-0.25`, `-0.5`, `-0.75` common on Pinnacle/Singbet/SBOBet).
- **Totals (Over/Under):** Full game, half, quarter, or team totals.
- **Player Props:** Points, rebounds, assists, shots on target, strikeouts, passing yards.
- **Prediction Market Contracts (Polymarket / Kalshi):** Binary shares (`Yes` / `No`) priced from `$0.00` to `$1.00` (or `1¢` to `99¢`), where share price directly represents market-implied probability before fees/spread.

---

## Part C: Sharp vs. Soft Bookmakers & Market Mechanics

| Dimension | Sharp Bookmakers & Exchanges | Soft (Recreational) Bookmakers |
| :--- | :--- | :--- |
| **Examples** | **Pinnacle / PS3838**, **Circa Sports**, **Betfair Exchange**, **Matchbook**, **Smarkets**, **Singbet**, **SBOBet** | **Bet365**, **DraftKings**, **FanDuel**, **BetMGM**, **Unibet** |
| **Business Model** | Low margin (`~1.5%–2%` vig or `2%` exchange commission), high volume | High margin (`~4%–6%+` vig), heavy marketing, promos & boosts |
| **Treatment of Winners** | **Welcome sharp action**; use sharp bets as price-discovery signal | **Limit or ban ("gubb")** winning accounts to pennies |
| **Market Role** | Price discovery / "true odds" benchmark (Pinnacle closing lines approach `~99.7%` efficiency in academic literature) | Lag behind sharp moves; main source of +EV and arbitrage discrepancies |

### Key Market Signals
1. **Value Bet (+EV):** Model true probability $p$ (or sharp devigged consensus probability) exceeds the bookmaker's implied probability $1/D$.
2. **Steam:** Rapid, coordinated line movement across sharp books/exchanges triggered by large syndicate wagers or breaking team news (injuries, pitch/toss updates).
3. **Steam Chasing:** Detecting sharp line movement on Pinnacle/Betfair and capturing stale odds on slower soft books before they re-price.
4. **Arbitrage (Surebet):** Cross-book price divergence where backing all outcomes guarantees risk-free profit before cancellation/limit risk.

---

## Part D: Core Quantitative Betting Mathematics

### 1. Odds Conversions & Implied Probability ($IP$)
- **Decimal Odds ($D$):**
  $$IP = \frac{1}{D}$$
- **American Odds ($A$):**
  - Positive ($A > 0$): $IP = \frac{100}{A + 100}$, Decimal $D = 1 + \frac{A}{100}$
  - Negative ($A < 0$): $IP = \frac{|A|}{|A| + 100}$, Decimal $D = 1 + \frac{100}{|A|}$
- **Market Overround / Vig ($S$):**
  $$S = \sum_{i=1}^{n} IP_i > 1$$
  *(Overround percentage $= (S - 1) \times 100\%$)*

### 2. Devigging Methods (Extracting Fair Probabilities $p_i$)
When benchmarking against a sharp bookmaker (like Pinnacle), remove the bookmaker's margin $S - 1$:

1. **Multiplicative (Proportional):**
   $$p_i = \frac{IP_i}{S}$$
   - *Pros:* Closed-form, fast.  
   - *Cons:* Distorts heavy favorites vs. longshots (ignores favorite-longshot bias).

2. **Additive:**
   $$p_i = IP_i - \frac{S - 1}{n}$$
   - *Cons:* Can produce invalid negative probabilities for extreme longshots.

3. **Power Method (Recommended for Asymmetric / Lopsided Lines):**
   Find exponent $k$ iteratively such that:
   $$\sum_{i=1}^{n} (IP_i)^k = 1 \implies p_i = (IP_i)^k$$
   - Better preserves true probabilities under favorite-longshot bias.

4. **Shin Method (Informed-Trader Model):**
   Based on H.S. Shin's economic model accounting for a proportion $z$ of informed/insider money in the market. Solves iteratively/quadratically for $z$ so fair probabilities $p_i$ reflect how bookmakers shade odds against informed bettors. Widely used on multi-way markets and sharp benchmarks.

### 3. Expected Value ($EV$)
Given estimated true win probability $p$ and offered decimal odds $D$:
$$EV = (p \times D) - 1$$
Equivalently:
$$EV = p \times (D - 1) - (1 - p)$$
- $EV > 0$: Positive expected value (+EV). Example: $p = 0.55$, offered $D = 2.083$ (implied $48\%$): $EV = (0.55 \times 2.0833) - 1 = +14.58\%$.

### 4. Arbitrage Condition & Equal-Profit Stake Sizing
For $n$ mutually exclusive outcomes with best available decimal odds $D_1, D_2, \dots, D_n$:
- **Condition:**
  $$\sum_{i=1}^{n} \frac{1}{D_i} < 1$$
- **Arbitrage Margin:** $1 - \sum \frac{1}{D_i}$
- **Optimal Stakes for fixed total stake $T$:**
  $$\text{Stake}_i = \frac{T}{D_i \times \sum_{j=1}^{n} \frac{1}{D_j}}$$
- **Exchange Commission Adjustment:** For an exchange with commission rate $c$ on net winnings (e.g., $c = 0.02$ or $0.05$), effective decimal odds on net return become:
  $$D_{\text{eff}} = 1 + (D - 1)(1 - c)$$

### 5. Closing Line Value (CLV)
Measures whether a bet beat the efficient market closing price (after devigging the closing line):
$$\text{CLV} = \frac{D_{\text{taken}}}{D_{\text{closing, no-vig}}} - 1$$
Consistently positive CLV over hundreds/thousands of bets validates model edge independently of short-term variance.

### 6. Kelly Criterion & Fractional Kelly
Optimal bankroll fraction $f^*$ maximizing geometric bankroll growth:
$$f^* = \frac{p \cdot D - 1}{D - 1} = \frac{p(b + 1) - 1}{b} \quad \text{where } b = D - 1$$
- **Practice:** Use **Fractional Kelly** (typically **Quarter-Kelly** $0.25 f^*$ or **Half-Kelly** $0.5 f^*$) because parameter estimation error in $p$ causes severe over-betting and drawdowns under full Kelly.
- **Hard Caps:** Typical risk engines also cap single-bet exposure (e.g., max 2%–5% of bankroll) and correlated match exposure.
