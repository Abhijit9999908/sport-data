# Sports & Cricket Quantitative Betting Analytics — Research Index

> **Status:** Deep Research Knowledge Base (Documentation Only — No software built yet).  
> **Scope:** Complete reference covering all betting markets, APIs (odds, exchanges, brokers, prediction markets, cricket ball-by-ball, weather), GitHub open-source projects, quantitative & simulation models, system architecture, and operational risks.

---

## Research Documents

1. **[01 — Markets, Ecosystem & Quantitative Math](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/01-markets-and-betting-math.md)**
   - Complete taxonomy of Cricket Markets (Match, Exchange, Session/Over-Under, Asian "Fancy"/Lambi Pari, Player Props, Micro-markets)
   - Multi-sport standard markets & Prediction Market binary contracts
   - Sharp vs. Soft bookmaker ecosystem, market efficiency, and Steam Chasing
   - Core mathematical formulas: Implied Probability, Overround/Vig, 4 Devigging Methods (Multiplicative, Additive, Power, Shin), Expected Value (+EV), Arbitrage & Stake Distribution, Closing Line Value (CLV), Full & Fractional Kelly Criterion

2. **[02 — APIs: Odds, Exchanges, Brokers, Cricket & Weather](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/02-apis-odds-exchanges-cricket-weather.md)**
   - Betting Exchange APIs (Betfair Exchange & Stream API + Historical Data Tiers, Smarkets, BETDAQ, Matchbook)
   - Sharp Bookmaker & Broker Aggregator APIs (Pinnacle/PS3838, Mollybet, BetInAsia BLACK, Sportmarket, AsianConnect)
   - Multi-Book Odds Aggregators & Enterprise Feeds (OpticOdds, OddsPapi, Odds-API.io, The Odds API, OddsJam, BetsAPI, TXODDS, Sportradar, LSports, Genius Sports)
   - Prediction Market APIs (Polymarket CLOB/Gamma/Bitquery, Kalshi REST/WebSockets)
   - Cricket Ball-by-Ball & Match Data APIs (Cricsheet, Sportmonks, Roanuz, EntitySport, CricketData.org/CricAPI, ESPNcricinfo/Cricbuzz status)
   - Environmental & Weather APIs (Open-Meteo Historical Archive & Forecast)

3. **[03 — GitHub Projects & Open-Source Ecosystem](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/03-github-projects-and-open-source.md)**
   - Exchange Trading & Streaming Frameworks (`betcode-org/betfair` / `betfairlightweight`, `betcode-org/flumine`, `betfair-datascientists`)
   - Arbitrage, +EV & Odds Scraper Repositories (`OddsHarvester`, `odds-arb-scanner`, `arbitrage-finder`, `surebet`, `Sports-EV-Bot`, `apuestas-bot`, `polymm`, `allusion`, `value-bets-scraper`, `Sports-betting`, `odds-tools`)
   - Cricket Simulation, Win Probability & Cricsheet Modeling Repos (`Beyond-Instinct-Data-driven-Cricket-Projection`, `Ball_By_Ball_predictor`, `cricketdata`, `cricket-simulator`, `ryanvmenezes`)
   - Live Cricket Score Scrapers (`live-cricket-score-api`, `cricbuzz-scraper`, `python-espncricinfo`, `cricket_score_webscrape`)
   - Multi-Sport Analytics Toolkits (`penaltyblog`)

4. **[04 — Modeling, Simulation, Architecture & Operational Reality](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/04-modeling-simulation-and-architecture.md)**
   - Cricket Probability & Simulation Engine (Ball-by-Ball Monte Carlo, Markov Chains, XGBoost/LightGBM, LSTM sequences, Duckworth-Lewis-Stern integration, Feature Engineering)
   - End-to-End Software Architecture (Data Ingestion, Kafka/Redpanda, Redis, Time-Series & OLAP Databases: QuestDB vs. ClickHouse vs. TimescaleDB, Live WebSocket Layer, Signal & Results Tracker, Dashboard UI)
   - Operational Risks, Edge Erosion & Compliance (Courtsiding vs. TV Latency, In-play Delays, Liquidity Air Pockets & Slippage, Betfair Transaction Charges & Premium/Expert Fees, Soft Bookmaker Limiting/"Gubbing", Backtesting Pitfalls)

5. **[05 — Fast "Futures Prediction" & Ultra-Low-Latency Deep Research Engines](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/05-futures-prediction-and-fast-research.md)**
   - Feasibility reality check: what can run in milliseconds vs. 1.5–6 seconds vs. 10–60 seconds, and physical/mathematical limits
   - Universal AI forecasting benchmarks (`Metaculus`, `ForecastBench`), Brier scores, and LLM calibration (base rates, Platt/temperature scaling, market anchoring)
   - Ultra-fast parallel research & news-trading stack (`Serper`, `Exa Fast`, `Parallel.ai`, `Tavily`, `Groq` LPU, `Cerebras` WSE, constrained JSON, parallel context-isolated sub-agents)
   - Financial futures & order-book microstructure prediction (`Databento`, `NautilusTrader`, `QuantConnect/Lean`, Order Book Imbalance, VPIN, `DeepLOB`)
   - Open-source GitHub repositories (`forecasting-tools`, `prediction-market-agent`, `valory-xyz/trader`, `gpt-researcher`, `open_deep_research`, `nautilus_trader`)

6. **[06 — Instant Click-to-Analyze Cricket Prop & Match Intelligence (Stake / Domestic Cricket)](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/06-instant-click-prop-analyzer-and-stake.md)**
   - Feasibility & architecture for a Chrome Extension / side-panel overlay reading bets directly from Stake (`Plunket Shield` First-Class example)
   - Stake odds aggregators (`OddsPapi`, `Odds-API.io`, `OpticOdds`, `SharpAPI`) vs. why DOM reading is essential for niche domestic player props
   - Domestic First-Class cricket data coverage (`Cricsheet` free Plunket Shield archive, `Sportmonks World`, `EntitySport`, `Roanuz`, `Open-Meteo`)
   - Independent player-runs probability math: Survival / Weibull hazard modeling vs. skewed averages, and why `1.80 / 1.80` (`11.11%` vig) requires `> 55.56%` true probability to beat

7. **[07 — Next-Level "God Mode" Features & Competitive Edge Multipliers](file:///c:/Users/abhji/Desktop/Sport%20BETTER/research/07-next-level-features-wishlist.md)**
   - Toss & Playing XI "Shock Detector", Live Next-Ball Stress Tester & Hedge Calculator, Joint SGM Correlation Engine, Explainable Edge Waterfall, Ground DNA & Multi-Day/Dew Curves, Order Book Smart-Money Heatmap, Portfolio Kelly & Stealth Sizing, and Historical Time Machine Replay

---

## High-Level System Blueprint Summary

| Software Layer | Core Responsibility | Typical Tech / Data Sources |
| :--- | :--- | :--- |
| **Data Layer** | Ingest multi-book/exchange odds + live ball-by-ball scores + weather/pitch metadata; persist every tick change | Betfair Stream API, OddsPapi/Odds-API.io/OpticOdds, Sportmonks/Cricsheet, Open-Meteo; Kafka/Redpanda -> QuestDB / TimescaleDB / ClickHouse |
| **Model Layer** | Estimate true probabilities via simulation & ML; devig sharp references; compute +EV, arb, steam, and Kelly stakes | Python (`numpy`, `pandas`, `xgboost`/`lightgbm`, `betfairlightweight`), 10,000+ ball-by-ball Monte Carlo runs, Shin/Power devigging |
| **Live Layer** | Sub-second state updates every delivery; push live odds & probability deltas to UI and alert channels | Go/Rust/Python `asyncio` ingestion, Redis in-memory state, WebSockets (under 100–200 ms internal pipeline target) |
| **Interface & Tracking** | Real-time charts (model prob vs. market implied prob), signal feed (value/arb/steam), full signal ledger, CLV & ROI analytics | Web dashboard (e.g., Next.js/React + charting), FastAPI backend, PostgreSQL/TimescaleDB signal & P&L ledger |
