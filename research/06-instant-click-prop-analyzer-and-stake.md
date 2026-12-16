# 06 — Instant Click-to-Analyze Cricket Prop & Match Intelligence (Stake / Domestic Cricket)

> **Scenario Analyzed:** Viewing a live or upcoming cricket market on a sportsbook (e.g., `Stake` — *Central Stags vs Auckland Aces, Plunket Shield*: `Draw No Bet 1.57 / 2.30`, `1st Innings - Cassidy, Sam James Total Over/Under 19.5 @ 1.80 / 1.80`), clicking a bet, and having a tool **immediately** pull historical records, current players, live match state, weather/news, and compute an **independent fair probability** (not just devigged market odds).

---

## 1. Is This Possible? (Straight Feasibility Assessment)

**Yes — 100% technically possible**, with specific speed, data-coverage, and mathematical boundaries you must know upfront:

### What Works Out-of-the-Box vs. Where the Real Limits Are

| Component | Feasibility | Realistic Speed | Catch / Reality Check |
| :--- | :--- | :--- | :--- |
| **1. Reading the exact bet you click on Stake** | **Fully possible** via a Chrome Extension (`MutationObserver` + Shadow DOM side panel / overlay) | **< 10 ms** | Aggregators often omit niche domestic player props (`Plunket Shield`); reading the DOM directly on the page you open captures *100% of markets* without needing Stake to list them on a public prop API. *(Do **not** auto-click bets via bots; keep it read-only analysis to avoid ToS/anti-bot bans.)* |
| **2. Historical Match & Player Records** | **Fully possible** via pre-synced local DB from **Cricsheet** + **Sportmonks / EntitySport** | **< 20–50 ms** (local DB lookup) | **Cricsheet** has free historical JSON/YAML ball-by-ball data for hundreds of **Plunket Shield** matches. Pre-loading this into PostgreSQL/TimescaleDB makes player/venue/head-to-head lookups instantaneous. |
| **3. Live Match State (What is happening right now)** | **Possible**, coverage varies by tier | **0.5 – 3 s** (API / WebSocket) | **Sportmonks (`World` plan ~€75/mo)**, **EntitySport**, and **Roanuz** cover domestic NZ/multi-day fixtures, though domestic 4-day First-Class games can occasionally have slower live ball updates than IPL/T20Is (verify Plunket Shield live SLA before subscribing). |
| **4. Live News, Pitch, Lineup & Weather** | **Possible** via **Open-Meteo** + fast parallel web search (`Serper`/`Exa Fast`/`Tavily`) + `Groq`/`Cerebras` extraction | **1.5 – 4 s** (live web search); **< 50 ms** (pre-fetched weather/team sheets) | Live news searches on obscure domestic matches may return sparse articles compared to international matches; weather (`Open-Meteo`) is always available for any NZ stadium coordinates. |
| **5. Independent True/Fair Probability (Not Market Odds)** | **Fully possible** via **Survival / Weibull / Piecewise Exponential Models** + **Monte Carlo** | **< 50 ms** (pre-trained survival/MC evaluation) | A model gives a calibrated probability (e.g., `61% Under 19.5`), **never certainty**. Also, heavy sportsbook vig (`1.80 / 1.80` = **11.11% margin**) requires a high true probability (`> 55.56%`) just to break even. |

---

## 2. Odds & Live Cricket APIs Relevant to This Workflow

### A. Stake Odds & Multi-Book Feeds
- **OddsPapi:** Indexes Stake under the `stake` slug (REST, pre-match & live).
- **Odds-API.io:** Covers Stake pre-match & live with WebSocket add-ons.
- **OpticOdds / SharpAPI:** Index Stake's pricing for enterprise/prop workflows.
- **Stake Internal API (`sportsbook-api.stake.com`):** GraphQL/OpenAPI structure for match discovery; deep player props for minor domestic tournaments are rarely exposed cleanly via third-party odds aggregators, making a **browser extension overlay** the most reliable way to inspect the exact market on screen.

### B. Live Cricket & Domestic First-Class Coverage (`Plunket Shield`, etc.)
- **Cricsheet (`cricsheet.org`):** Free historical ball-by-ball JSON/YAML including hundreds of **Plunket Shield** matches — ideal for building player career profiles, venue scoring baselines, and dismissal hazards at zero cost.
- **Sportmonks Cricket API:** `Major` (~€29/mo, 20+ leagues) and `World` (~€75/mo, 60+ leagues covering multi-day/domestic competitions) include ball-by-ball and scorecards.
- **EntitySport Cricket API:** Extensive multi-league coverage (170+ leagues; `Starter` $150/mo, `Pro` $250/mo, `Elite` $450/mo adding First-Class/List A).
- **Roanuz Cricket API:** Covers domestic structures including New Zealand cricket (`Super Smash` and multi-day formats) via REST/Webhooks/GraphQL (~€120/mo+ starting tier).
- **Open-Meteo (`open-meteo.com`):** Free weather/forecast/ERA5 archive for pitch humidity, wind, rain, and swing conditions at NZ grounds (McLean Park, Eden Park, Basin Reserve, etc.).

---

## 3. Math Behind the Screenshot: Why `1.80 / 1.80` Props Can Be Beaten (and Why Most Bettors Lose)

From the Stake screenshot (`Central Stags vs Auckland Aces — Plunket Shield`):
- **Market:** `1st Innings - Cassidy, Sam James Total Over 19.5 @ 1.80 / Under 19.5 @ 1.80`
- **Market Implied Vig Check:**
  $$\frac{1}{1.80} + \frac{1}{1.80} = 0.5556 + 0.5556 = 1.1111 \quad (\mathbf{11.11\% \text{ house overround}})$$
- **Break-Even Probability Required:**
  $$P_{\text{breakeven}} = \frac{1}{1.80} = \mathbf{55.56\%}$$
  *(Meaning: even if your fair model says `54%` Over, betting `1.80` still loses money long-term: `0.54 × 1.80 - 1 = -2.8%` EV!)*

### Why Independent Fair Modeling Works Here (Survival Analysis vs. Averages)
1. **Cricket Scores Are NOT Bell Curves (Heavily Right-Skewed):**
   A batter with a First-Class career *mean* average of `24` does **not** have a 50% chance of scoring 24+. Because batters frequently get out early (`0–10` runs) and occasionally score `80+`, the **median score is substantially lower than the mean**.
2. **Survival / Hazard Rate Modeling (`S(x) = P(Runs >= x)`):**
   - Treat each innings as a survival process where dismissal is "failure" and "not out" innings are right-censored observations.
   - **Generalized Geometric / Weibull / Piecewise Exponential** models capture the **"bedding-in" hazard** (higher dismissal risk on `0–10` runs before getting set) vs. lower hazard once set (`20+` runs):
     $$S(x) = \exp(-\lambda x^\beta) \implies P(\text{Over } 19.5) = S(20), \quad P(\text{Under } 19.5) = 1 - S(20)$$
3. **Context Adjustments That Beat Generic Bookmaker Lines:**
   - **Toss & Live Match State:** Did the team lose early wickets against the new ball? Is the batter walking in at `15/2` vs `120/2`?
   - **Opposition Bowler Matchup:** Pace/seam bowling hazard on a green day-1 Plunket Shield pitch (or overcast/windy weather from `Open-Meteo`).
   - **Batting Order & Role:** Moving from `#4` to `#7` or facing tired bowlers vs. fresh new-ball seamers.

---

## 4. Target Architecture for Your "Click-a-Bet Instant Analyzer"

```text
[User clicks a bet on Stake / Exchange]
        │
        ▼ (Chrome Extension: MutationObserver reads Match + Player + Line + Odds)
[Local / Cloud FastAPI Backend (<50ms local lookup + parallel async enrichment)]
        ├──► [Pre-Indexed Local DB (Cricsheet + Synced Career/Venue Stats)] -> <20ms
        ├──► [Live Score & Ball-by-Ball State (Sportmonks / Roanuz / EntitySport)] -> ~0.3-1s
        ├──► [Live Weather & Pitch Conditions (Open-Meteo)] -> ~0.2s (cached)
        ├──► [Fast Parallel News/Lineup Check (Serper/Exa + Groq/Cerebras)] -> ~1.5-3s
        │
        ▼
[Independent Fair Probability Engine]
  • Survival / Weibull model (Player Props) + Ball-by-Ball Monte Carlo (Match/Innings)
  • Outputs: True Fair Prob % | Fair Odds | Implied Market % | Edge (EV%) | Kelly Stake
        │
        ▼
[Shadow DOM Side Panel / Extension Drawer]
  Shows: Player recent form, vs-opponent splits, live match context, weather,
         news summary, and clear "NO BET / EDGE +X%" verdict.
```
