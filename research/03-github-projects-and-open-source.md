# 03 — GitHub Projects & Open-Source Ecosystem

This catalog compiles key open-source GitHub repositories across exchange execution, odds scraping, arbitrage/+EV scanning, cricket simulation/win-probability modeling, and live cricket data collection.

---

## 1. Betting Exchange Trading & Streaming Frameworks

| Repository | Stack | Purpose & Highlights |
| :--- | :--- | :--- |
| **[betcode-org/betfair](https://github.com/betcode-org/betfair)** (`betfairlightweight`) | Python + C/Rust extensions (`orjson`, `ciso8601`) | Gold-standard lightweight Python wrapper for Betfair API-NG, order execution, historical data downloads, and **low-latency Exchange Stream API** market/order streaming. |
| **[betcode-org/flumine](https://github.com/betcode-org/flumine)** | Python | Event-driven trading framework built on `betfairlightweight`. Handles stream loops, multi-strategy execution, risk controls, **paper trading**, and **historical backtesting** out of the box. |
| **[betfair-datascientists](https://github.com/betfair-datascientists)** | Python / R | Official Betfair Data Scientists org with end-to-end predictive modeling tutorials, datathon walkthroughs, and API integration notebooks. |

---

## 2. Arbitrage, +EV & Odds Scraper Projects

| Repository | Stack | Purpose & Highlights |
| :--- | :--- | :--- |
| **[jordantete/OddsHarvester](https://github.com/jordantete/OddsHarvester)** | Python | Scrapes, tracks, and stores historical and live sports betting odds from OddsPortal. |
| **[cengizmandros/odds-arb-scanner](https://github.com/cengizmandros/odds-arb-scanner)** | Python, FastAPI, Asyncio | Real-time arbitrage and value-bet scanner targeting multiple international sportsbooks with CLI and FastAPI backend. |
| **[robbiehaynes/arbitrage-finder](https://github.com/robbiehaynes/arbitrage-finder)** | Python | API-driven arbitrage detector powered by The Odds API (avoids brittle browser scraping). |
| **[HintikkaKimmo/surebet](https://github.com/HintikkaKimmo/surebet)** | Python | Lightweight math library for odds conversions, surebet/arbitrage detection, and optimal stake allocation. |
| **[DevanshDaxini/Sports-EV-Bot](https://github.com/DevanshDaxini/Sports-EV-Bot)** | Python, XGBoost | Multi-sport player prop engine comparing ML predictions against soft sportsbook lines (FanDuel, PrizePicks) to flag +EV spots. |
| **[LeandroPG19/apuestas-bot](https://github.com/LeandroPG19/apuestas-bot)** | Python, FastAPI, LightGBM / XGBoost | Multi-sport +EV detector that devigs sharp baseline odds (Pinnacle / prediction markets) to alert on mispriced lines. |
| **[kachence/polymm](https://github.com/kachence/polymm)** | Python | Automated market-making and cross-market arbitrage bot bridging traditional sportsbook odds and Polymarket. |
| **[AinaRazafinjato/value-bets-scraper](https://github.com/AinaRazafinjato/value-bets-scraper)** | Python, Playwright, CustomTkinter | Desktop GUI scraper extracting value opportunities from aggregators like OddsPortal with charts & alerts. |
| **[erdieee/allusion](https://github.com/erdieee/allusion)** | Python, Playwright / Selenium | Automated sportsbook scraper and arbitrage checker. |
| **[pretrehr/Sports-betting](https://github.com/pretrehr/Sports-betting)** | Python | Sports betting assistant parsing bookmaker offers and odds variations. |
| **[SportApi-net/odds-tools](https://github.com/SportApi-net/odds-tools)** | Utility toolkit | Open-source devigging and odds math modules. |

---

## 3. Cricket Simulation, Win Probability & Cricsheet Modeling

| Repository / Author | Stack | Purpose & Highlights |
| :--- | :--- | :--- |
| **[arko-saha/Beyond-Instinct-Data-driven-Cricket-Projection](https://github.com/arko-saha/Beyond-Instinct-Data-driven-Cricket-Projection)** | Python | Ingests Cricsheet data, builds match-state feature pipelines, and runs **parallelized ball-by-ball Monte Carlo simulations** (e.g., 10,000 paths) to generate full win-probability distributions. |
| **[subhojeetchanda/Ball_By_Ball_predictor](https://github.com/subhojeetchanda/Ball_By_Ball_predictor)** | Python, LSTM | Real-time ball-by-ball cricket win probability engine using LSTM neural networks trained on 100,000+ Cricsheet IPL deliveries. |
| **[robjhyndman/cricketdata](https://github.com/robjhyndman/cricketdata)** | R | Well-maintained package by Rob J Hyndman fetching international & franchise cricket data and ball-by-ball records from Cricsheet & ESPNCricinfo. |
| **[akshdeepsingh7/cricket-simulator](https://github.com/akshdeepsingh7/cricket-simulator)** & **`xELIXER/cricket-simulator`** | Python / C++ | Open-source limited-overs & match simulators driven by player statistical ratings. |
| **`ryanvmenezes`** (ODI Win Probability) | Python | Classic template parsing Cricsheet ball-by-ball CSVs (`odi_ballbyball.csv`) to compute historical state win probabilities. |

---

## 4. Unofficial Live Cricket Score APIs & Scrapers

| Repository | Stack | Purpose & Highlights |
| :--- | :--- | :--- |
| **[mskian/live-cricket-score-api](https://github.com/mskian/live-cricket-score-api)** | Python, FastAPI, BeautifulSoup4, Uvicorn | Self-hosted REST microservice scraping live cricket scores from Cricbuzz into JSON. |
| **[mukund1606/cricbuzz-scraper](https://github.com/mukund1606/cricbuzz-scraper)** | Python, Requests, BeautifulSoup | Part of `scrape_up`; extracts live matches, schedules, and scorecards from Cricbuzz. |
| **[outside-edge/python-espncricinfo](https://github.com/outside-edge/python-espncricinfo)** | Python, Playwright (WebKit) | Wrapper targeting ESPNCricinfo JSON feeds and match pages using Playwright to bypass basic HTTP blocks. |
| **[VasudevanS1906/cricket_score_webscrape](https://github.com/VasudevanS1906/cricket_score_webscrape)** | Python, BeautifulSoup4 | Simple reference script for parsing live Cricbuzz scoreboards and commentary. |
| **`blacff07`** (Cricbuzz Flask API) | Python, Flask, Docker | Containerized Cricbuzz live score & scorecard REST API. |

> **Warning on Scrapers:** Unofficial Cricbuzz/ESPNcricinfo and bookmaker DOM scrapers break whenever CSS classes or anti-bot rules (Cloudflare) change. Treat them only as supplementary/dev tools; use official feeds (Sportmonks, Betfair Stream, OddsPapi/Odds-API.io) for reliable live systems.

---

## 5. Multi-Sport Quantitative Modeling Reference

| Repository | Stack | Purpose & Highlights |
| :--- | :--- | :--- |
| **[martineastwood/penaltyblog](https://github.com/martineastwood/penaltyblog)** | Python | High-performance sports modeling library (Poisson, Dixon-Coles, Bayesian MCMC, Elo/Massey/Colley ratings, plus implied odds / betting utilities). Great architectural inspiration for rating & calibration modules even outside football. |
