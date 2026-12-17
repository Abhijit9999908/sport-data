import React, { useEffect, useState } from "react";
import { apiGet, apiPost } from "../api";
import { AdUnitsConfig } from "./AdSlot";
import { RealReplayChart, SurvivalCurveChart } from "./ObsidianCharts";
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Database,
  ExternalLink,
  KeyRound,
  Newspaper,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* 1. Check Any Bet (Plain-English Analyzer + Optional Deep Tools)            */
/* -------------------------------------------------------------------------- */
export const CheckBetPanel: React.FC<{ onSignalSaved: () => void }> = ({ onSignalSaved }) => {
  const [playerSearch, setPlayerSearch] = useState("");
  const [realPlayers, setRealPlayers] = useState<any[]>([]);
  const [form, setForm] = useState({
    match_title: "Central Stags vs Auckland Aces",
    format: "FC",
    market_type: "PLAYER_RUNS",
    player_name: "TJ Bettelheim",
    selection: "TJ Bettelheim Under 21.5",
    side: "UNDER",
    line: 21.5,
    offered_odds: 1.80,
    opposing_odds: 1.80,
    bookmaker: "Stake",
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [whatIf, setWhatIf] = useState<any>(null);
  const [hedge, setHedge] = useState<any>(null);
  const [hedgeForm, setHedgeForm] = useState({ back_stake: 500, back_odds: 1.8, lay_odds: 1.55, lay_commission: 0.02 });
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiGet<any>(`/api/players/search?q=${encodeURIComponent(playerSearch)}&limit=18`)
      .then((d) => setRealPlayers(d.players || []))
      .catch(() => {});
  }, [playerSearch]);

  const pickRealPlayer = (p: any) => {
    const isFc = p.fc_innings > 0;
    const fmt = isFc ? "FC" : "T20";
    const avg = isFc ? p.fc_avg : p.t20_avg;
    const suggestedLine = Math.max(Math.round(avg * 0.85) + 0.5, 11.5);
    setForm((prev) => ({
      ...prev,
      format: fmt,
      market_type: "PLAYER_RUNS",
      player_name: p.name,
      selection: `${p.name} ${prev.side} ${suggestedLine}`,
      line: suggestedLine,
      match_title: p.team.includes("Stags") || p.team.includes("Aces") ? "Central Stags vs Auckland Aces" : `${p.team} Match`,
    }));
  };

  const analyze = async (saveSignal = false) => {
    setLoading(true);
    setError("");
    if (!saveSignal) setSavedNotice(false);
    try {
      const payload = {
        ...form,
        selection: form.market_type === "PLAYER_RUNS" ? `${form.player_name} ${form.side} ${form.line}` : form.selection,
        save_signal: saveSignal,
      };
      const [res, wi] = await Promise.all([
        apiPost<any>("/api/analyze-bet", payload),
        apiPost<any>("/api/simulate/what-if", {
          format: form.format,
          current_runs: 64,
          current_wickets: 2,
          overs_bowled: 18.4,
          max_overs: form.format === "FC" ? 90 : 20,
        }),
      ]);
      setResult(res);
      setWhatIf(wi);
      if (saveSignal) {
        setSavedNotice(true);
        onSignalSaved();
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const calcHedge = async () => {
    setHedge(await apiPost<any>("/api/math/hedge", hedgeForm));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Step 1: Real Cricsheet Player Picker */}
      <div className="glass-card" style={{ padding: "18px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "12px" }}>
          <div>
            <div style={{ fontSize: "16px", fontWeight: 800, color: "#ffffff", display: "flex", alignItems: "center", gap: "8px" }}>
              <UserCheck size={17} color="#34d399" /> Step 1 — Pick Any Real Player (or Type from Stake)
            </div>
            <div style={{ fontSize: "13px", color: "#d4d4d8", marginTop: "2px" }}>
              Every player chip comes directly from real Cricsheet scorecards (Plunket Shield, Super Smash, IPL).
            </div>
          </div>
          <div style={{ position: "relative" }}>
            <Search size={15} color="#9ca3af" style={{ position: "absolute", left: "11px", top: "11px" }} />
            <input
              className="obs-input"
              style={{ width: "260px", paddingLeft: "34px" }}
              placeholder="Search player or team (e.g. Bruce, Solia)..."
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", maxHeight: "105px", overflowY: "auto" }}>
          {realPlayers.map((p) => (
            <button
              key={p.player_id}
              className="obs-btn"
              style={{ fontSize: "12px", padding: "6px 12px" }}
              onClick={() => pickRealPlayer(p)}
            >
              <strong style={{ color: "#ffffff" }}>{p.name}</strong>
              <span style={{ color: "#94a3b8" }}>· {p.team}</span>
              <span className="font-mono" style={{ color: "#34d399", fontWeight: 700 }}>
                ({p.fc_innings > 0 ? `FC ${p.fc_avg}` : `T20 ${p.t20_avg}`})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Enter Odds & Check */}
      <div className="glass-card" style={{ padding: "18px 20px" }}>
        <div style={{ fontSize: "16px", fontWeight: 800, color: "#ffffff", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
          <Calculator size={17} color="#34d399" /> Step 2 — Enter the Bet &amp; Odds from Stake
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#b6c4da", marginBottom: "4px" }}>Match Name</label>
            <input className="obs-input" value={form.match_title} onChange={(e) => setForm({ ...form, match_title: e.target.value })} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#b6c4da", marginBottom: "4px" }}>Bet Type</label>
            <select className="obs-input" value={form.market_type} onChange={(e) => setForm({ ...form, market_type: e.target.value })}>
              <option value="PLAYER_RUNS">Player Total Runs (Over / Under)</option>
              <option value="DRAW_NO_BET">Match Draw No Bet</option>
              <option value="MATCH_WINNER">Match Winner</option>
              <option value="SESSION_RUNS">Session / Overs Runs</option>
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#b6c4da", marginBottom: "4px" }}>Player or Team</label>
            <input className="obs-input" value={form.player_name} onChange={(e) => setForm({ ...form, player_name: e.target.value, selection: e.target.value })} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#b6c4da", marginBottom: "4px" }}>Your Pick &amp; Line</label>
            <div style={{ display: "flex", gap: "6px" }}>
              <select className="obs-input" value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
                <option value="UNDER">UNDER</option>
                <option value="OVER">OVER</option>
                <option value="HOME">HOME</option>
                <option value="AWAY">AWAY</option>
              </select>
              <input type="number" step="0.5" className="obs-input font-mono" value={form.line} onChange={(e) => setForm({ ...form, line: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#b6c4da", marginBottom: "4px" }}>Stake Odds / Other Side</label>
            <div style={{ display: "flex", gap: "6px" }}>
              <input type="number" step="0.01" className="obs-input font-mono" value={form.offered_odds} onChange={(e) => setForm({ ...form, offered_odds: Number(e.target.value) })} />
              <input type="number" step="0.01" className="obs-input font-mono" value={form.opposing_odds} onChange={(e) => setForm({ ...form, opposing_odds: Number(e.target.value) })} />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button className="obs-btn obs-btn-primary" style={{ width: "100%", padding: "10px 16px" }} onClick={() => analyze(false)} disabled={loading}>
              {loading ? <RefreshCw size={15} /> : <Sparkles size={15} />}
              {loading ? "Checking Real Data..." : "Should I Bet This?"}
            </button>
          </div>
        </div>
        {error && (
          <div style={{ color: "#fb7185", fontSize: "13px", fontWeight: 600, marginTop: "10px", display: "flex", alignItems: "center", gap: "6px" }}>
            <AlertTriangle size={14} /> {error}
          </div>
        )}
      </div>

      {/* Step 3: Plain-English Answer */}
      {result && (
        <div className="glass-card" style={{ padding: "22px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#94a3b8" }}>
                Answer computed in <span className="font-mono">{result.elapsed_ms} ms</span>
              </div>
              <h2 className="font-display" style={{ margin: "4px 0 6px", fontSize: "25px", fontWeight: 800, color: "#ffffff" }}>
                {result.verdict}{" "}
                <span className="font-mono" style={{ color: result.edge_ev_pct > 0 ? "#34d399" : "#fb7185", fontSize: "19px" }}>
                  ({result.edge_ev_pct > 0 ? "+" : ""}{result.edge_ev_pct}% Edge)
                </span>
              </h2>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              {result.stake_bet_url && (
                <a
                  href={result.stake_bet_url}
                  target="_blank"
                  rel="noreferrer"
                  className="obs-btn"
                  style={{ textDecoration: "none", borderColor: "rgba(52,211,153,0.45)", color: "#6ee7b7" }}
                >
                  <ExternalLink size={14} /> Open Bet on Stake
                </a>
              )}
              <button className={`obs-btn ${savedNotice ? "obs-btn-success" : ""}`} onClick={() => analyze(true)}>
                {savedNotice ? <BookmarkCheck size={15} /> : <CheckCircle2 size={15} />}
                {savedNotice ? "Saved to Bet Log" : "Save to My Bet Log"}
              </button>
            </div>
          </div>

          <p style={{ fontSize: "14.5px", color: "#f1f5f9", lineHeight: 1.65, margin: "8px 0 16px" }}>
            {result.plain_explanation}
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))", gap: "12px" }}>
            <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#b6c4da" }}>Real Fair Chance</div>
              <div className="font-mono" style={{ fontSize: "26px", fontWeight: 700, color: "#34d399", marginTop: "3px" }}>
                {(result.fair_probability * 100).toFixed(1)}%
              </div>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "#94a3b8" }}>True Fair Odds: {result.fair_odds}</div>
            </div>
            <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#b6c4da" }}>Needed to Break Even</div>
              <div className="font-mono" style={{ fontSize: "26px", fontWeight: 700, color: "#ffffff", marginTop: "3px" }}>
                {(result.market_implied_prob * 100).toFixed(1)}%
              </div>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "#fbbf24" }}>At {result.offered_odds} odds</div>
            </div>
            <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#d4d4d8", display: "flex", alignItems: "center", gap: "5px" }}>
                <Wallet size={13} color="#ffffff" /> Suggested Safe Bet
              </div>
              <div className="font-mono" style={{ fontSize: "26px", fontWeight: 700, color: "#ffffff", marginTop: "3px" }}>
                ₹{result.stealth_stake}
              </div>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af" }}>Out of ₹{result.bankroll.toLocaleString()} bankroll</div>
            </div>
            <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#d4d4d8", display: "flex", alignItems: "center", gap: "5px" }}>
                <CloudRain size={13} color="#ffffff" /> Live Ground Weather
              </div>
              <div className="font-mono" style={{ fontSize: "19px", fontWeight: 700, color: "#34d399", marginTop: "4px" }}>
                {result.weather?.available ? `${result.weather.temperature_c}°C · ${result.weather.humidity_pct}%` : "Unavailable"}
              </div>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af" }}>{result.weather?.summary}</div>
            </div>
          </div>

          {result.player_record?.recent_scores?.length > 0 && (
            <div style={{ marginTop: "14px", fontSize: "13px", fontWeight: 600, color: "#e2e8f0" }}>
              Real Recent Innings in Cricsheet:{" "}
              <strong className="font-mono" style={{ color: "#34d399" }}>
                {result.player_record.recent_scores.join(", ")}
              </strong>
            </div>
          )}

          {result.rule_warning && (
            <div className="badge-pill badge-amber" style={{ marginTop: "12px", padding: "7px 12px", fontSize: "12.5px" }}>
              <AlertTriangle size={14} />
              <span>{result.rule_warning}</span>
            </div>
          )}

          {/* Optional Advanced Math Drawer */}
          <div style={{ marginTop: "16px" }}>
            <button className="obs-btn" style={{ fontSize: "12.5px" }} onClick={() => setShowAdvanced(!showAdvanced)}>
              {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              {showAdvanced ? "Hide Advanced Math & Tools" : "Show Advanced Math (Survival Curve, What-If, Hedge, News)"}
            </button>
          </div>

          {showAdvanced && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px", marginTop: "16px" }}>
              {result.survival && (
                <div className="glass-card-tight" style={{ padding: "16px" }}>
                  <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "8px" }}>Score Distribution Curve</div>
                  <SurvivalCurveChart curve={result.survival.survival_curve} line={result.survival.line} />
                </div>
              )}
              <div className="glass-card-tight" style={{ padding: "16px" }}>
                <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "10px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Newspaper size={15} color="#34d399" /> Live News &amp; Hedge Calculator
                </div>
                {(result.news || []).map((n: any, i: number) => (
                  <a
                    key={i}
                    href={n.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      marginBottom: "6px",
                      color: "#e4e4e7",
                      textDecoration: "none",
                    }}
                  >
                    <ChevronRight size={13} color="#34d399" />
                    <span>{n.title}</span>
                  </a>
                ))}
                {whatIf && (
                  <div className="font-mono" style={{ marginTop: "10px", fontSize: "12px", fontWeight: 600, color: "#b6c4da" }}>
                    Next Wicket Shock: Fair odds jump to {whatIf.if_wicket_next_ball.fair_odds} | 24-Run Burst: {whatIf.if_24_runs_next_2_overs.fair_odds}
                  </div>
                )}
                <div style={{ display: "flex", gap: "6px", marginTop: "12px" }}>
                  <input type="number" className="obs-input font-mono" value={hedgeForm.back_stake} onChange={(e) => setHedgeForm({ ...hedgeForm, back_stake: Number(e.target.value) })} />
                  <input type="number" step="0.01" className="obs-input font-mono" value={hedgeForm.lay_odds} onChange={(e) => setHedgeForm({ ...hedgeForm, lay_odds: Number(e.target.value) })} />
                  <button className="obs-btn" onClick={calcHedge}>Hedge</button>
                </div>
                {hedge && (
                  <div className="font-mono" style={{ marginTop: "8px", fontSize: "12.5px", fontWeight: 700, color: "#34d399", display: "flex", alignItems: "center", gap: "6px" }}>
                    <CheckCircle2 size={14} /> Lay ₹{hedge.lay_stake} | Guaranteed Profit: ₹{hedge.guaranteed_profit}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Fast Event Predictor (Any Question, Real News + Polymarket)             */
/* -------------------------------------------------------------------------- */
export const FastEventPredictorPanel: React.FC = () => {
  const [query, setQuery] = useState("Afghanistan Sri Lanka cricket");
  const [forecast, setForecast] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runForecast = async () => {
    setLoading(true);
    try {
      setForecast(await apiPost<any>("/api/futures/predict", { query }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: "22px" }}>
      <div style={{ fontSize: "17px", fontWeight: 800, color: "#ffffff", marginBottom: "4px", display: "flex", alignItems: "center", gap: "8px" }}>
        <Sparkles size={18} color="#34d399" /> Fast Event Predictor (Live News + Polymarket Odds)
      </div>
      <div style={{ fontSize: "13px", fontWeight: 500, color: "#b6c4da", marginBottom: "14px" }}>
        Enter any match, team, or real-world event. Pulls live news headlines and Polymarket prices concurrently.
      </div>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <input
          className="obs-input"
          style={{ flex: 1, minWidth: "240px" }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && runForecast()}
          placeholder="Type any event..."
        />
        <button className="obs-btn obs-btn-primary" onClick={runForecast} disabled={loading}>
          <Search size={15} /> {loading ? "Searching..." : "Predict Now"}
        </button>
      </div>

      {forecast && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px", marginTop: "18px" }}>
          <div className="glass-card-tight" style={{ padding: "18px" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#94a3b8" }}>
              {forecast.prediction.inference_engine} · <span className="font-mono">{forecast.elapsed_ms} ms</span>
            </div>
            <div className="font-mono" style={{ fontSize: "36px", fontWeight: 700, color: "#34d399", margin: "8px 0" }}>
              {(forecast.prediction.probability_yes * 100).toFixed(1)}% YES
            </div>
            <div style={{ fontSize: "13.5px", fontWeight: 500, color: "#f1f5f9", lineHeight: 1.55 }}>{forecast.prediction.summary}</div>
            <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#34d399", marginTop: "12px", display: "flex", alignItems: "flex-start", gap: "6px" }}>
              <TrendingUp size={14} style={{ flexShrink: 0, marginTop: "2px" }} />
              <span>Reasons For: {(forecast.prediction.bull_drivers || []).join(" · ")}</span>
            </div>
            <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#fb7185", marginTop: "6px", display: "flex", alignItems: "flex-start", gap: "6px" }}>
              <TrendingDown size={14} style={{ flexShrink: 0, marginTop: "2px" }} />
              <span>Risks Against: {(forecast.prediction.bear_drivers || []).join(" · ")}</span>
            </div>
          </div>

          <div className="glass-card-tight" style={{ padding: "18px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "10px", display: "flex", alignItems: "center", gap: "7px" }}>
              <Newspaper size={15} color="#34d399" />
              <span>Real Headlines Found ({forecast.headlines?.length || 0})</span>
            </div>
            {(forecast.headlines || []).map((h: any, i: number) => (
              <a
                key={i}
                href={h.url}
                target="_blank"
                rel="noreferrer"
                className="glass-card-tight glass-clickable"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 10px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: "#e4e4e7",
                  marginBottom: "7px",
                  textDecoration: "none",
                }}
              >
                <span>
                  {h.title} <span style={{ color: "#9ca3af" }}>({h.source})</span>
                </span>
                <ExternalLink size={12} style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Real Match Replay (100% Real Cricsheet Ball-by-Ball Files)              */
/* -------------------------------------------------------------------------- */
export const RealMatchReplayPanel: React.FC<{ archiveMatches: any[] }> = ({ archiveMatches }) => {
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [replay, setReplay] = useState<any>(null);
  const [cursor, setCursor] = useState(0);

  const loadReplay = async (slug?: string) => {
    const url = slug ? `/api/replay/steps?file_slug=${encodeURIComponent(slug)}` : "/api/replay/steps";
    const res = await apiGet<any>(url);
    setReplay(res);
    setCursor(0);
  };

  useEffect(() => {
    loadReplay();
  }, []);

  const step = replay?.steps?.[cursor];

  return (
    <div className="glass-card" style={{ padding: "22px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
        <div>
          <div style={{ fontSize: "17px", fontWeight: 800, color: "#ffffff" }}>
            Real Historical Match Replay (Actual Cricsheet Scorecards)
          </div>
          <div style={{ fontSize: "13px", fontWeight: 500, color: "#b6c4da", marginTop: "2px" }}>
            Scrub over-by-over through real completed matches and track how model win probability shifted.
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <select className="obs-input" style={{ width: "280px" }} value={selectedSlug} onChange={(e) => setSelectedSlug(e.target.value)}>
            <option value="">Latest Real Match on Disk</option>
            {archiveMatches.map((m) => (
              <option key={m.match_id} value={m.state?.file_slug || ""}>
                {m.title} ({m.state?.date || m.format})
              </option>
            ))}
          </select>
          <button className="obs-btn obs-btn-primary" onClick={() => loadReplay(selectedSlug || undefined)}>
            <Play size={14} /> Load Match
          </button>
        </div>
      </div>

      {replay?.error && (
        <div className="badge-pill badge-amber" style={{ fontSize: "12.5px" }}>
          <AlertTriangle size={14} /> {replay.error}
        </div>
      )}

      {replay?.steps?.length > 0 && (
        <div>
          <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#e2e8f0", marginBottom: "10px" }}>
            <strong style={{ color: "#ffffff" }}>{replay.title}</strong> · {replay.competition} · {replay.date} · {replay.venue}{" "}
            {replay.target ? `(Target: ${replay.target})` : ""}
          </div>
          <RealReplayChart steps={replay.steps} />
          <input
            type="range"
            min={0}
            max={replay.steps.length - 1}
            value={cursor}
            onChange={(e) => setCursor(Number(e.target.value))}
            style={{ width: "100%", marginTop: "12px", accentColor: "#34d399" }}
          />
          {step && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", marginTop: "12px" }}>
              <div className="glass-card-tight" style={{ padding: "12px" }}>
                <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#94a3b8" }}>Real Over &amp; Score</div>
                <div className="font-mono" style={{ fontSize: "19px", fontWeight: 700, color: "#ffffff", marginTop: "2px" }}>
                  Ov {step.over} · {step.score}
                </div>
              </div>
              <div className="glass-card-tight" style={{ padding: "12px" }}>
                <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#94a3b8" }}>Real Batters &amp; Bowler</div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#e2e8f0", marginTop: "3px" }}>
                  {step.batters.join(", ")} vs {step.bowler}
                </div>
              </div>
              <div className="glass-card-tight" style={{ padding: "12px" }}>
                <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#94a3b8" }}>Wickets in This Over</div>
                <div style={{ fontSize: "13px", fontWeight: 700, color: step.wickets_in_over.length ? "#fb7185" : "#94a3b8", marginTop: "3px" }}>
                  {step.wickets_in_over.length ? step.wickets_in_over.join(", ") : "None"}
                </div>
              </div>
              <div className="glass-card-tight" style={{ padding: "12px" }}>
                <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#94a3b8" }}>Model Win Chance</div>
                <div className="font-mono" style={{ fontSize: "19px", fontWeight: 700, color: "#34d399", marginTop: "2px" }}>
                  {(step.model_win_prob * 100).toFixed(1)}% ({step.fair_odds}x)
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Connections, Cricsheet Sync & API Keys                                  */
/* -------------------------------------------------------------------------- */
export const ConnectionsPanel: React.FC<{ providerStatus: any[]; onSynced: () => void }> = ({ providerStatus, onSynced }) => {
  const [syncLog, setSyncLog] = useState("");
  const [settings, setSettings] = useState<any>(null);
  const [keyEdits, setKeyEdits] = useState<Record<string, string>>({});
  const [bankrollEdit, setBankrollEdit] = useState("10000");
  const [adminPw, setAdminPw] = useState(() =>
    typeof window !== "undefined" ? window.localStorage.getItem("sportdata_admin_pw") || "" : ""
  );
  const [adsForm, setAdsForm] = useState<AdUnitsConfig | null>(null);
  const [statusNotice, setStatusNotice] = useState("");

  useEffect(() => {
    apiGet<any>("/api/settings").then((s) => {
      setSettings(s);
      setBankrollEdit(String(s.bankroll || 10000));
    });
    apiGet<AdUnitsConfig>("/api/ads").then((a) => setAdsForm(a)).catch(() => {});
  }, []);

  const syncFeed = async (feed: string) => {
    setSyncLog(`Downloading & indexing real Cricsheet archive (${feed})...`);
    try {
      const res = await apiPost<any>(`/api/cricsheet/sync?feed_key=${feed}&max_matches=60`, {});
      setSyncLog(`Done! ${res.matches_parsed} real matches, ${res.deliveries_parsed} deliveries, ${res.players_upserted} players indexed (${res.status}).`);
      onSynced();
    } catch (err: any) {
      setSyncLog(`Error: ${err?.message || "Sync failed (check Admin Password if set)."}`);
    }
  };

  const saveAdminPw = (val: string) => {
    setAdminPw(val);
    if (typeof window !== "undefined") {
      if (val) window.localStorage.setItem("sportdata_admin_pw", val);
      else window.localStorage.removeItem("sportdata_admin_pw");
    }
  };

  const saveSettings = async () => {
    setStatusNotice("");
    try {
      await apiPost("/api/settings", { bankroll: Number(bankrollEdit), api_keys: keyEdits });
      setSettings(await apiGet<any>("/api/settings"));
      setKeyEdits({});
      setStatusNotice("API keys & bankroll saved.");
      onSynced();
    } catch (err: any) {
      setStatusNotice(`Failed: ${err?.message || "Check Admin Password"}`);
    }
  };

  const saveAdUnits = async () => {
    if (!adsForm) return;
    setStatusNotice("");
    try {
      await apiPost("/api/ads", adsForm);
      setStatusNotice("All ad units activated live across the site!");
      onSynced();
    } catch (err: any) {
      setStatusNotice(`Ad save failed: ${err?.message || "Check Admin Password"}`);
    }
  };

  const copyRenderAdsEnv = async () => {
    if (!adsForm) return;
    const { admin_protected: _ignored, ...cleanCfg } = adsForm;
    await navigator.clipboard.writeText(JSON.stringify(cleanCfg));
    setStatusNotice("Copied AD_UNITS_JSON! Paste this in Render -> Environment Variables so ads persist across deploys.");
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: "18px" }}>
      <div className="glass-card" style={{ padding: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 800, color: "#ffffff", marginBottom: "12px" }}>
          <Database size={17} color="#34d399" /> Real Data Source Status &amp; Cricsheet Sync
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "7px", marginBottom: "16px" }}>
          {(providerStatus || []).map((p, i) => (
            <div key={i} className="glass-card-tight" style={{ padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
              <span style={{ fontWeight: 600, color: "#f1f5f9" }}>{p.name}</span>
              <span className={`badge-pill font-mono ${p.status.includes("LIVE") ? "badge-emerald" : "badge-amber"}`}>
                {p.status} ({p.items})
              </span>
            </div>
          ))}
        </div>

        <div style={{ fontSize: "14px", fontWeight: 700, color: "#ffffff", marginBottom: "10px" }}>
          Sync More Real Historical Matches (cricsheet.org)
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          {["central_stags", "auckland_aces", "ipl", "t20s", "tests", "odis", "bbl", "ssm"].map((f) => (
            <button key={f} className="obs-btn" style={{ fontSize: "12.5px" }} onClick={() => syncFeed(f)}>
              Sync {f.replace("_", " ").toUpperCase()}
            </button>
          ))}
        </div>
        {syncLog && (
          <div className="glass-card-tight font-mono" style={{ marginTop: "12px", padding: "11px", fontSize: "12px", fontWeight: 600, color: "#34d399" }}>
            {syncLog}
          </div>
        )}

        <div style={{ marginTop: "16px", paddingTop: "12px", borderTop: "1px solid rgba(148,163,184,0.14)", fontSize: "12.5px", fontWeight: 500, color: "#b6c4da", display: "flex", alignItems: "flex-start", gap: "7px" }}>
          <ShieldCheck size={15} color="#34d399" style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            <strong style={{ color: "#ffffff" }}>Chrome Extension (extension/):</strong> Load unpacked in <code>chrome://extensions</code> to inspect live Stake odds on any tab.
          </span>
        </div>
      </div>

      <div className="glass-card" style={{ padding: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 800, color: "#ffffff", marginBottom: "12px" }}>
          <KeyRound size={17} color="#fbbf24" /> Optional Paid API Keys &amp; Bankroll
        </div>
        <div style={{ marginBottom: "14px" }}>
          <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#b6c4da", marginBottom: "5px" }}>
            Your Bankroll (₹ / $)
          </label>
          <input className="obs-input font-mono" value={bankrollEdit} onChange={(e) => setBankrollEdit(e.target.value)} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "9px", maxHeight: "340px", overflowY: "auto" }}>
          {settings &&
            Object.entries(settings.api_keys).map(([k, meta]: [string, any]) => (
              <div key={k} className="glass-card-tight" style={{ padding: "11px" }}>
                <div style={{ fontSize: "12.5px", fontWeight: 700, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                  <span style={{ color: "#f8fafc" }}>{meta.label}</span>
                  <span className={`badge-pill ${meta.configured ? "badge-emerald" : "badge-slate"}`} style={{ fontSize: "10px", padding: "2px 7px" }}>
                    {meta.configured ? "ACTIVE" : "OPTIONAL"}
                  </span>
                </div>
                <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "7px", marginTop: "2px" }}>{meta.tier}</div>
                <input
                  type="password"
                  className="obs-input font-mono"
                  placeholder={meta.configured ? meta.preview : "Paste API key..."}
                  value={keyEdits[k] || ""}
                  onChange={(e) => setKeyEdits({ ...keyEdits, [k]: e.target.value })}
                />
              </div>
            ))}
        </div>
        <button className="obs-btn obs-btn-primary" style={{ marginTop: "14px" }} onClick={saveSettings}>
          <CheckCircle2 size={15} /> Save Settings
        </button>
      </div>

      {/* Universal Ad Units & Monetization Manager (All Networks & Platforms) */}
      {adsForm && (
        <div className="glass-card" style={{ padding: "20px", gridColumn: "1 / -1" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
            <div>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "#ffffff", display: "flex", alignItems: "center", gap: "8px" }}>
                <Sparkles size={17} color="#34d399" /> Universal Ad Units &amp; Monetization (Desktop + Mobile · All Networks)
              </div>
              <div style={{ fontSize: "12.5px", color: "#9ca3af", marginTop: "2px" }}>
                Paste code from Adsterra, Google AdSense, Monetag, PropellerAds, Ezoic, or direct banners with zero script restrictions. Banner <code>atOptions</code> tags auto-isolate per slot so multiple banners run together cleanly.
              </div>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 700, color: "#34d399", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={adsForm.enabled}
                onChange={(e) => setAdsForm({ ...adsForm, enabled: e.target.checked })}
              />
              <span>Ads Enabled</span>
            </label>
          </div>

          {settings?.admin_protected && (
            <div className="glass-card-tight" style={{ padding: "11px 14px", marginBottom: "14px", borderColor: "rgba(251, 191, 36, 0.35)" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#fbbf24", marginBottom: "6px" }}>
                Admin Password Required on Public Server (matches Render ADMIN_PASSWORD env var)
              </label>
              <input
                type="password"
                className="obs-input font-mono"
                placeholder="Enter ADMIN_PASSWORD to unlock saves..."
                value={adminPw}
                onChange={(e) => saveAdminPw(e.target.value)}
              />
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "12px" }}>
            {[
              { key: "head_verification_html", label: "<head> Verification / Auto Ads (AdSense, Adsterra, Monetag meta/script)", rows: 3 },
              { key: "global_scripts_html", label: "Global Scripts (Popunder, Social Bar, In-Page Push, Vignette)", rows: 3 },
              { key: "top_banner_desktop_html", label: "Top Leaderboard Banner — Desktop (728x90)", rows: 3 },
              { key: "top_banner_mobile_html", label: "Top Banner — Mobile (320x50 / 320x100)", rows: 3 },
              { key: "in_feed_native_html", label: "In-Feed Native Banner (Adsterra Native / Responsive Card)", rows: 3 },
              { key: "sidebar_banner_html", label: "Sidebar Banner (300x250 / 160x600)", rows: 3 },
              { key: "mid_content_banner_html", label: "Mid-Content Banner (300x250)", rows: 3 },
              { key: "mid_content_secondary_html", label: "Mid-Content Secondary Skyscraper (160x300)", rows: 3 },
              { key: "bottom_banner_desktop_html", label: "Footer Banner — Desktop (728x90 / 468x60)", rows: 3 },
              { key: "bottom_banner_mobile_html", label: "Footer Banner — Mobile (320x50)", rows: 3 },
              { key: "custom_floating_html", label: "Extra / Uncapped Custom Ad Slot (Interstitial / Floating)", rows: 3 },
              { key: "ads_txt_content", label: "/ads.txt Publisher Verification Lines", rows: 3 },
            ].map((field) => (
              <div key={field.key} className="glass-card-tight" style={{ padding: "11px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#e4e4e7", marginBottom: "6px" }}>
                  {field.label}
                </label>
                <textarea
                  className="obs-input font-mono"
                  rows={field.rows}
                  style={{ width: "100%", fontSize: "11.5px", resize: "vertical" }}
                  placeholder="Paste raw <script> / <meta> / <ins> / HTML tag..."
                  value={(adsForm as any)[field.key] || ""}
                  onChange={(e) => setAdsForm({ ...adsForm, [field.key]: e.target.value })}
                />
              </div>
            ))}

            <div className="glass-card-tight" style={{ padding: "11px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "#e4e4e7" }}>
                Direct Smartlink / Partner Offer URL
              </label>
              <input
                className="obs-input font-mono"
                placeholder="https://..."
                value={adsForm.smartlink_url || ""}
                onChange={(e) => setAdsForm({ ...adsForm, smartlink_url: e.target.value })}
              />
              <input
                className="obs-input"
                placeholder="CTA label (e.g. Featured Cricket Offer)"
                value={adsForm.smartlink_label || ""}
                onChange={(e) => setAdsForm({ ...adsForm, smartlink_label: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", marginTop: "14px" }}>
            <button className="obs-btn obs-btn-primary" onClick={saveAdUnits}>
              <CheckCircle2 size={15} /> Save &amp; Activate Ad Units
            </button>
            <button className="obs-btn" onClick={copyRenderAdsEnv}>
              Copy Render AD_UNITS_JSON Env Var
            </button>
            <a href="/ads.txt" target="_blank" rel="noreferrer" className="obs-btn" style={{ textDecoration: "none" }}>
              <ExternalLink size={14} /> Check /ads.txt
            </a>
          </div>

          {statusNotice && (
            <div className="font-mono" style={{ marginTop: "10px", fontSize: "12.5px", fontWeight: 700, color: statusNotice.includes("Failed") || statusNotice.includes("failed") ? "#fda4af" : "#34d399" }}>
              {statusNotice}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
