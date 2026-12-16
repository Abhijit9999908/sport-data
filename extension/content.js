/* EdgePulse Quant — Stake Full-Page Market Sync + Click-to-Analyze Overlay (Read-Only) */

(() => {
  if (window.__edgePulseLoaded) return;
  window.__edgePulseLoaded = true;

  const host = document.createElement("div");
  host.id = "edgepulse-shadow-host";
  host.style.cssText =
    "position:fixed;right:18px;bottom:18px;z-index:2147483647;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif;";
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderPanel(contentHtml) {
    shadow.innerHTML = `
      <style>
        .ep-card {
          width: 365px;
          background: linear-gradient(180deg, rgba(16,22,38,0.97), rgba(8,12,22,0.99));
          color: #f8fafc;
          border: 1px solid rgba(148,163,184,0.22);
          border-radius: 16px;
          padding: 16px 17px;
          box-shadow: 0 22px 55px rgba(0,0,0,0.72);
          backdrop-filter: blur(18px);
          font-size: 13px;
        }
        .ep-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px; }
        .ep-title { font-weight:800; font-size:14px; color:#ffffff; }
        .ep-badge { padding:3px 9px; border-radius:999px; font-weight:700; font-size:11px; font-family:monospace; }
        .ep-pos { background:rgba(52,211,153,0.16); color:#6ee7b7; border:1px solid rgba(52,211,153,0.35); }
        .ep-neg { background:rgba(251,113,133,0.16); color:#fda4af; border:1px solid rgba(251,113,133,0.35); }
        .ep-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:10px 0; }
        .ep-box { background:rgba(255,255,255,0.05); border:1px solid rgba(148,163,184,0.14); border-radius:10px; padding:9px; }
        .ep-lbl { color:#94a3b8; font-size:11px; font-weight:700; }
        .ep-val { font-family:monospace; font-size:17px; font-weight:700; margin-top:2px; }
        .ep-close { background:none; border:none; color:#94a3b8; cursor:pointer; font-size:15px; font-weight:700; }
      </style>
      <div class="ep-card">${contentHtml}</div>
    `;
    const btn = shadow.querySelector(".ep-close");
    if (btn) btn.addEventListener("click", () => { shadow.innerHTML = ""; });
  }

  let lastSentSig = "";
  let lastRunAt = 0;
  let syncTimer = null;

  function extractVisibleMarkets(forceSend = false) {
    lastRunAt = Date.now();
    const url = window.location.href;
    if (!url.includes("/sports")) return;
    const h1 = document.querySelector("h1, [data-testid*='event'], .title");
    const matchTitle = (h1?.innerText || document.title || "Stake Sports Match").split("|")[0].trim();

    const buttons = Array.from(document.querySelectorAll("button"));
    const marketsMap = new Map();

    for (const btn of buttons) {
      if (btn.disabled || btn.getAttribute("aria-disabled") === "true") continue;
      const txt = (btn.innerText || "").replace(/\s+/g, " ").trim();
      if (!txt || /suspended|locked/i.test(txt)) continue;
      const oddsMatch = txt.match(/(\d+\.\d{2})$/) || txt.match(/(\d+\.\d{2})/);
      if (!oddsMatch) continue;
      const odds = parseFloat(oddsMatch[1]);
      if (odds <= 1.01 || odds > 100) continue;

      const labelPartRaw = txt.replace(oddsMatch[1], "").trim();
      const container =
        btn.closest("[class*='market'], [class*='accordion'], section, [class*='fixture']") ||
        btn.parentElement?.parentElement;
      const headerEl = container?.querySelector("h2, h3, [class*='title'], [class*='header'], span");
      const marketName = (headerEl?.innerText || "Market").split("\n")[0].trim();
      const mLow = marketName.toLowerCase();

      if (!marketsMap.has(marketName)) {
        const cat =
          mLow.includes("draw no bet") || mLow.includes("winner") || mLow.includes("toss")
            ? "Popular"
            : /\bover\s+\d+\b/.test(mLow)
            ? "Overs"
            : mLow.includes("total") && (marketName.includes(",") || mLow.includes("innings"))
            ? "Players"
            : "Specials";
        marketsMap.set(marketName, {
          market_name: marketName,
          category: cat,
          outcomes: [],
        });
      }
      const entry = marketsMap.get(marketName);
      const containerText = (container?.innerText || "").toLowerCase();
      let labelPart = labelPartRaw || "Outcome";
      const idx = entry.outcomes.length;
      if (/^\d+\.\d$/.test(labelPart) && containerText.includes("over") && containerText.includes("under")) {
        labelPart = idx % 2 === 0 ? `Over ${labelPart}` : `Under ${labelPart}`;
      }
      const lLow = labelPart.toLowerCase();
      const side = lLow.includes("over") ? "OVER" : lLow.includes("under") ? "UNDER" : idx === 0 ? "HOME" : "AWAY";
      entry.outcomes.push({
        label: labelPart,
        odds,
        side,
      });
    }

    const markets = Array.from(marketsMap.values()).filter((m) => m.outcomes.length > 0);
    if (markets.length === 0) return;

    const isLive =
      Boolean(document.querySelector("[data-testid*='live'], [class*='live-badge'], [class*='is-live']")) ||
      /\bLive\b|\bLIVE\b/.test(document.body.innerText.slice(0, 2500));

    const payload = {
      match_url: url,
      match_title: matchTitle,
      competition: url.split("/")[5] || "Cricket",
      status: isLive ? "LIVE" : "UPCOMING",
      markets,
    };
    const sig = JSON.stringify(payload);
    if (!forceSend && sig === lastSentSig) return;
    lastSentSig = sig;

    chrome.runtime.sendMessage({
      type: "INGEST_STAKE_PAGE",
      payload,
    });
  }

  function scheduleMarketSync() {
    const elapsed = Date.now() - lastRunAt;
    if (elapsed >= 600) {
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => extractVisibleMarkets(false), 120);
    } else if (!syncTimer) {
      syncTimer = setTimeout(() => {
        syncTimer = null;
        extractVisibleMarkets(false);
      }, 600 - elapsed);
    }
  }

  const observer = new MutationObserver(scheduleMarketSync);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  window.addEventListener("popstate", () => setTimeout(() => extractVisibleMarkets(true), 350));
  setInterval(() => extractVisibleMarkets(false), 2000);
  setTimeout(() => extractVisibleMarkets(true), 800);

  function parseClickedBet(targetEl) {
    const btn = targetEl.closest("button, [role='button'], a");
    if (!btn) return null;
    const text = (btn.innerText || "").replace(/\s+/g, " ").trim();
    const oddsMatch = text.match(/(\d+\.\d{2})$/) || text.match(/(\d+\.\d{2})/);
    if (!oddsMatch) return null;
    const offeredOdds = parseFloat(oddsMatch[1]);
    if (offeredOdds <= 1.01 || offeredOdds > 100) return null;

    const card =
      btn.closest("[class*='market'], [class*='accordion'], [class*='outcome'], section") ||
      btn.parentElement?.parentElement;
    const cardText = (card?.innerText || text).replace(/\s+/g, " ").trim();
    const cardLow = cardText.toLowerCase();
    const h1 = document.querySelector("h1, [data-testid*='event'], .title");
    const matchTitle = (h1?.innerText || document.title || "Cricket Match").split("|")[0].trim();

    const siblingBtns = card ? Array.from(card.querySelectorAll("button")).filter((b) => /\d+\.\d{2}/.test(b.innerText || "")) : [btn];
    const btnIdx = Math.max(0, siblingBtns.indexOf(btn));
    const oppBtn = siblingBtns.length === 2 ? siblingBtns[1 - btnIdx] : null;
    const oppMatch = oppBtn ? (oppBtn.innerText || "").match(/(\d+\.\d{2})/) : null;
    const opposingOdds = oppMatch ? parseFloat(oppMatch[1]) : null;

    const isDnb = cardLow.includes("draw no bet");
    const isSingleOver = /\bover\s+\d+\b/.test(cardLow) && cardLow.includes("total");
    const isTopBatter = cardLow.includes("top batter");
    const isTotal = !isDnb && !isTopBatter && (cardLow.includes("total") || cardLow.includes("over") || cardLow.includes("under"));

    // Extract .5 line avoiding decimal odds
    const halfMatch = (text + " " + cardText).match(/(\d+\.5)\b/);
    const line = halfMatch ? parseFloat(halfMatch[1]) : 19.5;

    let side = "HOME";
    if (isTotal) {
      const tLow = text.toLowerCase();
      if (tLow.includes("under")) side = "UNDER";
      else if (tLow.includes("over")) side = "OVER";
      else side = btnIdx % 2 === 0 ? "OVER" : "UNDER";
    } else {
      side = btnIdx === 1 ? "AWAY" : "HOME";
    }

    const marketType = isDnb
      ? "DRAW_NO_BET"
      : isTopBatter
      ? "TEAM_TOP_BATTER"
      : isSingleOver
      ? "SINGLE_OVER_RUNS"
      : isTotal
      ? "PLAYER_RUNS"
      : "MATCH_WINNER";

    const playerMatch = cardText.match(/([A-Z][a-zA-Z'-]+,\s*[A-Z][a-zA-Z\s'-]{2,24})/);
    const cleanBtnLabel = text.replace(oddsMatch[1], "").trim();
    const playerName = marketType === "PLAYER_RUNS" ? (playerMatch ? playerMatch[1].trim() : cleanBtnLabel) : null;

    return {
      match_title: matchTitle,
      format: matchTitle.toLowerCase().includes("plunket") || matchTitle.toLowerCase().includes("test") ? "FC" : "T20",
      market_type: marketType,
      selection: `${playerName || cleanBtnLabel || "Selection"} ${isTotal ? `${side} ${line}` : ""}`.trim(),
      player_name: playerName,
      side,
      line: isTotal ? line : null,
      offered_odds: offeredOdds,
      opposing_odds: opposingOdds,
      bookmaker: window.location.hostname.includes("stake") ? "Stake" : window.location.hostname,
      include_live_news: true,
    };
  }

  document.addEventListener(
    "click",
    (ev) => {
      if (ev.target && ev.target.id === "edgepulse-shadow-host") return;
      const payload = parseClickedBet(ev.target);
      if (!payload) return;

      renderPanel(`
        <div class="ep-head">
          <div class="ep-title">Sport Data — Checking Fair Odds...</div>
          <button class="ep-close">x</button>
        </div>
        <div style="color:#b6c4da;font-weight:600">${esc(payload.selection)} @ ${esc(payload.offered_odds)}</div>
      `);

      chrome.runtime.sendMessage({ type: "ANALYZE_BET", payload }, (resp) => {
        if (!resp || !resp.ok) {
          renderPanel(`
            <div class="ep-head">
              <div class="ep-title">Sport Data Offline</div>
              <button class="ep-close">x</button>
            </div>
            <div style="color:#fda4af;font-weight:600">Start local Sport Data server on http://127.0.0.1:8000</div>
          `);
          return;
        }
        const d = resp.data;
        const pos = d.edge_ev_pct > 0;
        renderPanel(`
          <div class="ep-head">
            <div class="ep-title">Sport Data Fair Check</div>
            <div style="display:flex;gap:6px;align-items:center">
              <span class="ep-badge ${pos ? "ep-pos" : "ep-neg"}">${esc(d.verdict)} (${pos ? "+" : ""}${esc(d.edge_ev_pct)}%)</span>
              <button class="ep-close">x</button>
            </div>
          </div>
          <div style="font-weight:700;margin-bottom:5px;color:#ffffff">${esc(d.selection)}</div>
          <div style="color:#cbd5e1;font-size:12px;line-height:1.45;margin-bottom:10px">${esc(d.plain_explanation)}</div>
          <div class="ep-grid">
            <div class="ep-box">
              <div class="ep-lbl">Real Fair Chance</div>
              <div class="ep-val" style="color:#34d399">${(d.fair_probability * 100).toFixed(1)}%</div>
              <div class="ep-lbl">Fair Odds: ${esc(d.fair_odds)}</div>
            </div>
            <div class="ep-box">
              <div class="ep-lbl">Safe Bet Size</div>
              <div class="ep-val" style="color:#a5b4fc">₹${esc(d.stealth_stake)}</div>
              <div class="ep-lbl">Break-even: ${(d.market_implied_prob * 100).toFixed(1)}%</div>
            </div>
          </div>
          <div style="margin-top:6px;color:#94a3b8;font-size:11px;font-weight:600">
            Weather: ${esc(d.weather?.temperature_c ?? "-")}°C · ${esc(d.weather?.summary || "")}
          </div>
        `);
      });
    },
    true
  );
})();
