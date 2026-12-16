import React, { useEffect, useState } from "react";
import { apiPost } from "../api";
import { SurvivalCurveChart } from "./ObsidianCharts";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  CloudRain,
  ExternalLink,
  History,
  MapPin,
  Newspaper,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";

export interface DeepResearchTarget {
  title: string;
  officialOdd: number | null;
  source: string;
  stakeBetUrl?: string;
  payload: Record<string, any>;
}

export const DeepResearchView: React.FC<{
  target: DeepResearchTarget;
  backLabel: string;
  onBack: () => void;
  onSignalSaved: () => void;
}> = ({ target, backLabel, onBack, onSignalSaved }) => {
  const [customOddsInput, setCustomOddsInput] = useState(
    Number(target.payload.offered_odds || 1.8).toFixed(2)
  );
  const [officialOdd, setOfficialOdd] = useState<number | null>(target.officialOdd);
  const [analysis, setAnalysis] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [liveSync, setLiveSync] = useState(true);
  const [customOddsEdited, setCustomOddsEdited] = useState(false);

  const runAnalysis = async (payloadOverride?: Record<string, any>, keepExisting = false) => {
    if (!keepExisting) setAnalyzing(true);
    setError(null);
    if (!keepExisting) setAnalysis(null);
    setSavedNotice(false);
    try {
      const p = payloadOverride || {
        ...target.payload,
        stake_bet_url: target.stakeBetUrl || target.payload.stake_bet_url || null,
      };
      const res = await apiPost<any>("/api/analyze-bet", p);
      setAnalysis({ ...res, _payload: p });
    } catch (err: any) {
      if (!keepExisting) setError(err?.message || "Deep research request failed.");
    } finally {
      if (!keepExisting) setAnalyzing(false);
    }
  };

  useEffect(() => {
    setCustomOddsInput(Number(target.payload.offered_odds || 1.8).toFixed(2));
    setOfficialOdd(target.officialOdd);
    setCustomOddsEdited(false);
    runAnalysis(undefined, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  useEffect(() => {
    if (!liveSync || customOddsEdited) return;
    const id = window.setInterval(() => {
      runAnalysis(undefined, true);
    }, 8000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveSync, customOddsEdited, target]);

  const recalculateAtCustomOdds = async () => {
    const newOdd = Number(customOddsInput);
    if (!analysis?._payload || Number.isNaN(newOdd) || newOdd <= 1.01) return;
    setCustomOddsEdited(true);
    setOfficialOdd(newOdd);
    const nextPayload = { ...analysis._payload, offered_odds: newOdd, _has_official_odd: true };
    await runAnalysis(nextPayload, true);
  };

  const saveCurrentAnalysis = async () => {
    if (!analysis?._payload) return;
    await apiPost("/api/analyze-bet", { ...analysis._payload, save_signal: true });
    setSavedNotice(true);
    onSignalSaved();
  };

  const resolvedStakeUrl = analysis?.stake_bet_url || target.stakeBetUrl;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        className="glass-card"
        style={{
          padding: "16px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
          <button className="obs-btn" onClick={onBack}>
            <ArrowLeft size={15} /> {backLabel}
          </button>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span className={`badge-pill ${officialOdd ? "badge-emerald" : "badge-amber"}`}>
                {officialOdd ? <Award size={12} /> : <Calculator size={12} />}
                <span>{target.source.toUpperCase()}</span>
              </span>
            </div>
            <h2 className="font-display" style={{ margin: 0, fontSize: "21px", fontWeight: 800, color: "#ffffff" }}>
              {target.title}
            </h2>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            className={`pill-tab ${liveSync ? "pill-tab-active" : ""}`}
            style={{ fontSize: "12px", padding: "6px 12px" }}
            onClick={() => setLiveSync(!liveSync)}
          >
            {liveSync && <span className="live-dot" />}
            <span>{liveSync ? "Live Research Sync" : "Sync Paused"}</span>
          </button>
          <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#d4d4d8" }}>Stake Odd:</span>
          <input
            type="number"
            step="0.01"
            className="obs-input font-mono"
            style={{ width: "88px", padding: "7px 10px" }}
            value={customOddsInput}
            onChange={(e) => setCustomOddsInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && recalculateAtCustomOdds()}
          />
          <button className="obs-btn" onClick={recalculateAtCustomOdds} disabled={analyzing}>
            <Calculator size={14} className={analyzing && analysis ? "spin-icon" : ""} /> {analyzing && analysis ? "Updating..." : "Recalc"}
          </button>
          {resolvedStakeUrl && (
            <a
              href={resolvedStakeUrl}
              target="_blank"
              rel="noreferrer"
              className="obs-btn"
              style={{ textDecoration: "none", borderColor: "rgba(52,211,153,0.45)", color: "#6ee7b7" }}
            >
              <ExternalLink size={14} /> Open Bet on Stake
            </a>
          )}
          {analysis && (
            <button
              className={`obs-btn ${savedNotice ? "obs-btn-success" : "obs-btn-primary"}`}
              onClick={saveCurrentAnalysis}
            >
              {savedNotice ? <BookmarkCheck size={15} /> : <CheckCircle2 size={15} />}
              {savedNotice ? "Saved to Bet Log" : "Save to Bet Log"}
            </button>
          )}
        </div>
      </div>

      {!analysis && error ? (
        <div
          className="glass-card"
          style={{
            padding: "28px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            flexWrap: "wrap",
            borderColor: "rgba(251, 113, 133, 0.35)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <AlertTriangle size={20} color="#fb7185" />
            <div>
              <div style={{ fontSize: "15px", fontWeight: 700, color: "#ffffff" }}>Deep research failed</div>
              <div style={{ fontSize: "13px", color: "#a1a1aa", marginTop: "2px" }}>{error}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className="obs-btn" onClick={onBack}>
              <ArrowLeft size={14} /> {backLabel}
            </button>
            <button className="obs-btn obs-btn-primary" onClick={() => runAnalysis(undefined, false)}>
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        </div>
      ) : !analysis ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(295px, 1fr))", gap: "16px" }}>
            <div className="skeleton-box" style={{ height: "240px" }} />
            <div className="skeleton-box" style={{ height: "240px" }} />
            <div className="skeleton-box" style={{ height: "240px" }} />
          </div>
          <div className="skeleton-box" style={{ height: "220px" }} />
        </div>
      ) : (
        <>
          {error && (
            <div className="alert-banner-amber" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
              <span>Recalculation warning: {error}</span>
              <button className="obs-btn" style={{ padding: "4px 10px", fontSize: "12px" }} onClick={recalculateAtCustomOdds}>
                Retry
              </button>
            </div>
          )}
          <div className="section-eyebrow">
            <Search size={14} color="#34d399" />
            <span>STEP 1 — VERIFIED RESEARCH &amp; PREVIOUS MATCHES DATA</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(295px, 1fr))", gap: "16px" }}>
            <div className="glass-card" style={{ padding: "18px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700, marginBottom: "10px" }}>
                <History size={16} color="#34d399" />
                <span>Historical Accuracy &amp; Player Data</span>
              </div>
              {analysis.player_source && (
                <div style={{ fontSize: "13px", color: "#d4d4d8", marginBottom: "12px", lineHeight: 1.55, fontWeight: 500 }}>
                  {analysis.player_source}
                </div>
              )}
              {analysis.empirical_accuracy?.sample > 0 ? (
                <div className="glass-card-tight" style={{ padding: "13px", marginBottom: "12px" }}>
                  <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#9ca3af", letterSpacing: "0.04em" }}>
                    REAL CRICSHEET HIT-RATE
                  </div>
                  <div className="font-mono" style={{ fontSize: "24px", fontWeight: 700, color: "#34d399", marginTop: "3px" }}>
                    {analysis.empirical_accuracy.hit_rate_pct}% ({analysis.empirical_accuracy.hits}/{analysis.empirical_accuracy.sample} innings)
                  </div>
                </div>
              ) : (
                <div className="glass-card-tight" style={{ padding: "12px", marginBottom: "12px", fontSize: "12.5px", fontWeight: 600, color: "#fcd34d", display: "flex", alignItems: "center", gap: "8px" }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  <span>No direct historical line sample in Cricsheet — using team &amp; format simulation.</span>
                </div>
              )}

              {analysis.player_record?.innings_history?.length > 0 && (
                <div>
                  <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "8px", color: "#ffffff" }}>
                    Dated Innings History (Cricsheet)
                  </div>
                  <div style={{ maxHeight: "190px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px" }}>
                    {analysis.player_record.innings_history.map((h: any, idx: number) => (
                      <div key={idx} className="glass-card-tight" style={{ padding: "7px 10px", display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <span style={{ color: "#d4d4d8", fontWeight: 600 }}>{h.date} · vs {h.opponent}</span>
                        <span className="font-mono" style={{ color: "#ffffff", fontWeight: 700 }}>
                          {h.runs}{h.out ? "" : "*"} ({h.balls}b, {h.dismissal})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="glass-card" style={{ padding: "18px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700, marginBottom: "10px" }}>
                <Trophy size={16} color="#fbbf24" />
                <span>Previous Team Matches (Real Cricsheet)</span>
              </div>
              {analysis.team_recent_matches?.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "280px", overflowY: "auto" }}>
                  {analysis.team_recent_matches.map((tm: any, idx: number) => (
                    <div key={idx} className="glass-card-tight" style={{ padding: "10px 12px", fontSize: "12.5px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <strong style={{ color: "#ffffff", fontWeight: 700 }}>{tm.title}</strong>
                        <span className="font-mono" style={{ color: "#9ca3af", fontWeight: 600 }}>{tm.date}</span>
                      </div>
                      <div style={{ fontSize: "12px", color: "#d4d4d8", marginTop: "4px" }}>{tm.summary}</div>
                      {tm.winner && (
                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#34d399", marginTop: "3px", display: "flex", alignItems: "center", gap: "5px" }}>
                          <CheckCircle2 size={12} /> Winner: {tm.winner}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: "13px", color: "#9ca3af" }}>No recent Cricsheet team matches matched.</div>
              )}
            </div>

            <div className="glass-card" style={{ padding: "18px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700, marginBottom: "10px" }}>
                <CloudRain size={16} color="#ffffff" />
                <span>Live Ground Conditions &amp; Breaking News</span>
              </div>
              <div className="glass-card-tight" style={{ padding: "11px 13px", marginBottom: "12px", fontSize: "12.5px" }}>
                <div style={{ fontWeight: 700, color: "#ffffff", display: "flex", alignItems: "center", gap: "6px" }}>
                  <MapPin size={13} color="#34d399" />
                  <span>{analysis.venue?.name}</span>
                </div>
                <div className="font-mono" style={{ color: "#34d399", fontWeight: 700, marginTop: "5px" }}>
                  {analysis.weather?.available
                    ? `${analysis.weather.temperature_c}°C · ${analysis.weather.humidity_pct}% hum · Wind ${analysis.weather.wind_speed_kmh} km/h · Swing x${analysis.weather.weather_swing_boost}`
                    : "Weather offline"}
                </div>
                <div style={{ color: "#d4d4d8", marginTop: "4px", fontSize: "12px" }}>{analysis.weather?.summary}</div>
              </div>

              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "8px", display: "flex", alignItems: "center", gap: "7px" }}>
                <Newspaper size={14} color="#ffffff" />
                <span>Real News Headlines ({analysis.news?.length || 0})</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "165px", overflowY: "auto" }}>
                {analysis.news?.length > 0 ? (
                  analysis.news.map((n: any, i: number) => (
                    <a
                      key={i}
                      href={n.url}
                      target="_blank"
                      rel="noreferrer"
                      className="glass-card-tight glass-clickable"
                      style={{
                        padding: "8px 11px",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        color: "#e4e4e7",
                        textDecoration: "none",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <span>
                        {n.title} <span style={{ color: "#9ca3af", fontSize: "11px" }}>({n.source})</span>
                      </span>
                      <ExternalLink size={12} style={{ flexShrink: 0, color: "#d4d4d8" }} />
                    </a>
                  ))
                ) : (
                  <div style={{ fontSize: "12.5px", color: "#9ca3af" }}>No fresh articles returned for this player/fixture.</div>
                )}
              </div>
            </div>
          </div>

          <div className="section-eyebrow" style={{ marginTop: "4px" }}>
            <Sparkles size={14} color="#34d399" />
            <span>STEP 2 — CALIBRATED FAIR PROBABILITY PREDICTION &amp; VALUE VERDICT</span>
          </div>

          <div className="glass-card" style={{ padding: "22px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
              <div>
                <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#9ca3af" }}>
                  {analysis.model_used} · <span className="font-mono">{analysis.elapsed_ms} ms</span>
                </div>
                <h3
                  className="font-display"
                  style={{
                    margin: "4px 0 0",
                    fontSize: "25px",
                    fontWeight: 800,
                    color: analysis.edge_ev_pct > 0 ? "#34d399" : "#fb7185",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  {analysis.edge_ev_pct > 0 ? <ShieldCheck size={24} /> : <ShieldAlert size={24} />}
                  <span>
                    {analysis.verdict} ({analysis.edge_ev_pct > 0 ? "+" : ""}{analysis.edge_ev_pct}% Edge)
                  </span>
                </h3>
              </div>
              {analysis.rule_warning && (
                <div className="badge-pill badge-amber" style={{ padding: "8px 12px", fontSize: "12px" }}>
                  <AlertTriangle size={14} />
                  <span>{analysis.rule_warning}</span>
                </div>
              )}
            </div>

            <p style={{ fontSize: "14.5px", fontWeight: 500, color: "#f4f4f5", lineHeight: 1.65, margin: "0 0 18px" }}>
              {analysis.plain_explanation}
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))", gap: "12px", marginBottom: "18px" }}>
              <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#d4d4d8" }}>Research Fair Probability</div>
                <div className="font-mono" style={{ fontSize: "28px", fontWeight: 700, color: "#34d399", marginTop: "3px" }}>
                  {(analysis.fair_probability * 100).toFixed(1)}%
                </div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af" }}>True Fair Odds: {analysis.fair_odds}</div>
              </div>

              <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#d4d4d8" }}>Checked Odds Break-Even</div>
                <div className="font-mono" style={{ fontSize: "28px", fontWeight: 700, color: "#ffffff", marginTop: "3px" }}>
                  {(analysis.market_implied_prob * 100).toFixed(1)}%
                </div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#fbbf24" }}>At {analysis.offered_odds} decimal odds</div>
              </div>

              <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#d4d4d8" }}>Expected Edge (+EV)</div>
                <div
                  className="font-mono"
                  style={{ fontSize: "28px", fontWeight: 700, color: analysis.edge_ev_pct > 0 ? "#34d399" : "#fb7185", marginTop: "3px" }}
                >
                  {analysis.edge_ev_pct > 0 ? "+" : ""}{analysis.edge_ev_pct}%
                </div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af" }}>{analysis.bookmaker}</div>
              </div>

              <div className="glass-card-tight" style={{ padding: "14px 16px" }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#d4d4d8", display: "flex", alignItems: "center", gap: "5px" }}>
                  <Wallet size={13} color="#ffffff" /> Safe Quarter-Kelly Stake
                </div>
                <div className="font-mono" style={{ fontSize: "28px", fontWeight: 700, color: "#ffffff", marginTop: "3px" }}>
                  ₹{analysis.stealth_stake}
                </div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af" }}>Bankroll ₹{analysis.bankroll.toLocaleString()}</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: analysis.survival ? "repeat(auto-fit, minmax(300px, 1fr))" : "1fr", gap: "16px" }}>
              <div className="glass-card-tight" style={{ padding: "16px" }}>
                <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "10px", display: "flex", alignItems: "center", gap: "7px" }}>
                  <TrendingUp size={15} color="#34d399" />
                  <span>Reason Breakdown (Why This Probability?)</span>
                </div>
                {(analysis.drivers || []).map((dr: any, i: number) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "8px 0",
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                      fontSize: "13px",
                      gap: "12px",
                    }}
                  >
                    <span style={{ color: "#e4e4e7", fontWeight: 600 }}>{dr.label}</span>
                    <span className="font-mono" style={{ color: dr.delta_pct >= 0 ? "#34d399" : "#fb7185", fontWeight: 700, flexShrink: 0 }}>
                      {dr.delta_pct >= 0 ? "+" : ""}{dr.delta_pct} pp
                    </span>
                  </div>
                ))}
              </div>

              {analysis.survival && (
                <div className="glass-card-tight" style={{ padding: "16px" }}>
                  <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "8px" }}>
                    Score Survival Curve (Avg {analysis.survival.adjusted_mean} vs True Median {analysis.survival.true_median})
                  </div>
                  <SurvivalCurveChart curve={analysis.survival.survival_curve} line={analysis.survival.line} />
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
