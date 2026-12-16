# 02 — APIs: Odds, Exchanges, Brokers, Prediction Markets, Cricket & Weather

---

## Part A: Betting Exchange APIs (Direct Order-Book Access)

| Provider | Protocol | Pricing & Access Fees | Commission | Cricket Coverage & Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Betfair Exchange** | REST (API-NG) + **Exchange Stream API** (persistent SSL socket, CRLF JSON-RPC) | **Delayed Key:** Free (dev/test).<br>**Personal Live App Key:** One-time activation fee (**£499** on updated pricing; historically **£299** in older docs).<br>**Commercial:** Separate vendor license. | Market-dependent (~2%–5% base depending on country/tier) + Expert Fee / Premium Charge for top winners | **Cricket `eventTypeId: "4"`**. Deepest exchange liquidity globally (Match Odds, Completed Match, Tied Match, Innings Runs). Official sample code in Python, Java, C#, Node.js. |
| **Betfair Historical Data** | HTTPS / Historical Data API (`.tar` archives of Stream JSON) | **Basic:** Free (1-min Last Traded Price only).<br>**Advanced:** Paid (1-sec intervals + volume + top 3 ladder levels).<br>**Pro:** Paid (50ms tick-level + full ladder depth + volume). | N/A | Archived natively from Stream API since **2016** at `historicdata.betfair.com`. Essential for tick-level backtesting. |
| **Matchbook** | REST + Streaming | **Free to start** with standard registered account. High-volume data fetching incurs usage tiering (~**£100 per 1,000,000 GET requests/month**; writes generally free at reasonable rates). | **2%** net winnings (UK/IE/CI); up to **4%** other regions | Easiest exchange onboarding; clean API; lower cricket liquidity than Betfair. |
| **Smarkets** | HTTP Trading API (OAS3) | **£250** one-time admin fee + application vetting. | Flat **2%** net winnings | Good secondary exchange for arb/liquidity comparison; vetting required. |
| **BETDAQ** | Structured API (with automated connection-drop heartbeat) | **£250** one-off activation fee + application review; heavy API usage may trigger custom tiers. | **2%** (UK/IE/GI/JE); **5%** other regions | Supports automated cancel-on-disconnect heartbeat safety. |

> **Jurisdiction Note (Betfair):** API & account access is blocked in restricted countries (e.g., USA, France, Germany, etc.).

---

## Part B: Sharp Bookmakers & Betting Broker / Aggregator APIs

### 1. Pinnacle / PS3838
- **Direct Pinnacle Public API:** Closed to general public.
- **PS3838 (White-Label / Broker Mirror):** Replicates Pinnacle's API framework.
  - **Qualifying Criteria:** **$10,000 USD security deposit** + **$100,000 USD monthly turnover per enabled sport** (covering up to 3 sports under base deposit).
- **Third-Party Read-Only Pinnacle Feeds:** Wrappers such as `pinnapi` or `pinnodds` offer read-only odds feeds (~**$99–$229/month**).

### 2. Betting Brokers & Smart Order Routers
- **Mollybet:** Industry-standard white-label sports exchange/sharp aggregator routing across Pinnacle/PS3838, Singbet (Crown), SBOBet (SBO), Betfair, Matchbook, Smarkets, 3et, Orbit, and Molly Exchange via REST + Push/WebSocket API.
- **BetInAsia BLACK:** Built on Mollybet infrastructure; exposes **BetInAsia BLACK API** (Pull + Push/WebSocket) for automated multi-book execution.
- **Sportmarket (Pro) & AsianConnect:** Major brokers providing sharp Asian book access; programmatic API access typically requires very high monthly turnover and strict KYC/source-of-wealth compliance.

---

## Part C: Multi-Book Odds Aggregator APIs

| Provider | Delivery | Cricket & Bookmaker Coverage | Pricing Tiering | Best Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **OpticOdds** | Native low-latency **WebSockets** + REST | Institutional-grade normalization, deep markets (player props, alt lines), major global cricket (IPL, T20 Blast, BBL, International) | Enterprise-tier custom pricing | High-speed trading platforms, large +EV / prop engines |
| **OddsPapi** | REST + **WebSockets** (advanced/enterprise tiers) | Tracks hundreds of bookmakers including sharps, softs, and exchanges; cricket + prediction markets | Flexible self-serve / developer-friendly entry points | Quants & indie arb / +EV builders needing sharp baselines |
| **Odds-API.io** | REST + **WebSocket add-on** | 500+ bookmakers across dozens of sports including cricket & Polymarket | Base REST (~**£49–$65/mo** Solo, ~**£99/mo** Starter); WebSocket add-on = **2x base plan** | Budget-friendly indie builders who still want native WebSockets |
| **The Odds API** | **REST (polling)** credit-based | ~40 popular bookmakers; major cricket (Tests, IPL, BBL) | Free tier + paid credit tiers | Quick pre-match prototypes / simple monitors (not ideal for sub-second in-play) |
| **OddsJam** | Consumer UI + Enterprise Dev API (OpticOdds infra) | Broad global books + sharp tools | Retail trader plans **$99** (Silver), **$249** (Gold), **$499/mo** (Platinum); Enterprise custom | +EV / Arb UI reference or retail-to-pro workflows |
| **BetsAPI** | REST + Push/Socket options | Strong live scores + basic bookmaker odds mapping | Budget-friendly tiers | Low-cost live score + basic odds (requires custom normalization) |
| **TXODDS** | Ultra-low-latency **WebSocket / socket** | Specialized **`Tx Cricket Elite`** and `Tx Fusion Odds` feeds | Custom enterprise (thousands $/month) | Institutional trading syndicates |
| **Sportradar** | Push/streaming + low-latency REST | 100+ bookmaker odds comparison + official ball-by-ball cricket delivery tracking | Expensive custom enterprise contracts | Licensed sportsbooks & media needing official data rights |
| **LSports** | Native low-latency **WebSocket** push | 50,000+ cricket fixtures/year across 750+ leagues, 180+ markets (30+ player props) | Sales-gated B2B contracts | Regulated B2B sportsbooks |
| **Genius Sports** | WebSockets, Webhooks, streaming | Official federation low-latency live odds & trading feeds | Enterprise-only | Tier-1 licensed operators |

---

## Part D: Prediction Market APIs (Sports & Cricket Event Contracts)

| Platform | Architecture | APIs & Streaming | Cricket Coverage & Pricing Format |
| :--- | :--- | :--- | :--- |
| **Polymarket** | Decentralized CLOB on Polygon (USDC) | **Gamma API (REST)** for market discovery (`tagSlug: sports`); **CLOB API + WebSockets** for L2 order book & trades; **Bitquery GraphQL subscriptions** for streamed odds & ESPNcricinfo resolution tracking | Match winners, tournaments, series; binary shares priced `$0.00–$1.00`. Also syndicated via OddsPapi / OpticOdds. |
| **Kalshi** | US CFTC-regulated financial exchange | **REST API** + official **Predictions WebSocket API** (`asyncapi.yaml`, public L2 order book & trades without auth; private auth for execution) | International matches, T20 leagues, ODI series; contracts priced `1¢–99¢`. Also syndicated via OddsPapi / OpticOdds. |

---

## Part E: Cricket Ball-by-Ball, Match Data & Weather APIs

### 1. Historical & Open Cricket Data
- **Cricsheet (`cricsheet.org`):**
  - Free, gold-standard open ball-by-ball dataset in **JSON, YAML, and CSV** covering IPL, BBL, PSL, T20Is, ODIs, Tests, WPL, and major domestic leagues.
  - JSON structure includes `info.dates`, `info.venue`, `info.city`, `info.teams`, `info.toss`, `info.players`, and `innings[i].overs[x].deliveries[y]` (batter, bowler, non-striker, runs, extras, wickets).

### 2. Live Cricket Ball-by-Ball Commercial APIs

| Provider | Pricing Tiers | Coverage & Capabilities |
| :--- | :--- | :--- |
| **Sportmonks Cricket API** | **14-day free trial**.<br>**Major:** **€29/mo** (20+ leagues: IPL, BBL, PSL, T20 WC; 2,000 calls/hr/endpoint).<br>**World:** **€75/mo** (60+ leagues incl. Tests, ODIs, internationals).<br>**Enterprise:** 100+ leagues. | Full ball-by-ball live data & scores included across all standard tiers (not gated behind enterprise). Very strong price-to-coverage ratio for modeling. |
| **Roanuz Cricket API** (`cricketapi.com`) | Limited free sandbox/test match setup; **Pro/Basic starts ~€120/mo**; custom high-volume plans (1.6M+ requests). | Enterprise live feeds, ball-by-ball, fantasy points, live line platforms. |
| **EntitySport Cricket API** | **Starter:** **$150/mo** ($1,500/yr, ~500k calls/mo).<br>**Pro:** **$250/mo** ($2,500/yr, ~1M calls/mo).<br>**Elite:** **$450/mo** ($4,500/yr, ~2M calls/mo + First-Class/List A).<br>Add-on: ~$10 per 100k extra calls. | Heavy coverage of Indian domestic + international + fantasy metrics & ball-by-ball. |
| **CricketData.org / CricAPI** | **Free:** 100 hits/day (may lag slightly).<br>**S:** **$5.99/mo** (2k hits/day).<br>**M:** **$12.99/mo** (10k hits/day).<br>**L:** **$29.99/mo** (100k hits/day).<br>**Ultimate:** **$64.99/mo** (high capacity). | Budget-friendly option for indie apps/testing; check real-time latency before using for live in-play trading. |
| **ESPNcricinfo** | **No official public API.** | Only unofficial marketplace scrapers (e.g., Apify/RapidAPI starting ~**$3 per 1,000 results** or Playwright scrapers) — fragile to DOM changes and against TOS. |

### 3. Weather, Pitch & Environmental Context APIs
- **Open-Meteo (`open-meteo.com`):**
  - **Free for non-commercial use**, zero API key required.
  - **Historical Weather API** (`archive-api.open-meteo.com/v1/archive`) back to **1940** (ERA5 reanalysis) + **Live Forecast API**.
  - **Key Cricket Variables:** `temperature_2m`, `relative_humidity_2m`, `dew_point_2m` (critical for night T20 **dew factor**), `precipitation`, `wind_speed_10m`, `wind_direction_10m`, `surface_pressure` (swing bowling modeling).
  - **Geocoding API:** Maps stadium/city names to exact `(latitude, longitude)` coordinates alongside a static stadium lookup dictionary (handling venue name aliases like `"Eden Gardens"` vs. `"Eden Gardens, Kolkata"`).
