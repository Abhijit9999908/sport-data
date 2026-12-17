import React, { useEffect, useRef, useState } from "react";
import { apiGet } from "../api";
import { AdSlot, AdUnitsConfig, SmartlinkBar } from "./AdSlot";
import { DeepResearchTarget } from "./DeepResearchView";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flame,
  History,
  Newspaper,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

type HomeFilter = "ALL" | "LOCKS_80" | "VALUE_EV" | "STRONG_65";

function getPickDirectionBadgeStyle(label: string) {
  const low = (label || "").toLowerCase();
  if (low.startsWith("over") || low === "yes") {
    return {
      background: "rgba(16, 185, 129, 0.15)",
      border: "1px solid rgba(52, 211, 153, 0.36)",
      color: "#34d399",
    };
  }
  if (low.startsWith("under")) {
    return {
      background: "rgba(245, 158, 11, 0.14)",
      border: "1px solid rgba(251, 191, 36, 0.35)",
      color: "#fbbf24",
    };
  }
  if (low === "no") {
    return {
      background: "rgba(244, 63, 94, 0.14)",
      border: "1px solid rgba(251, 113, 133, 0.35)",
      color: "#fda4af",
    };
  }
  return {
    background: "rgba(255, 255, 255, 0.08)",
    border: "1px solid rgba(255, 255, 255, 0.22)",
    color: "#ffffff",
  };
}

export const HomeSection: React.FC<{
  refreshSignal: number;
  adsConfig?: AdUnitsConfig | null;
  onOpenResearch: (target: DeepResearchTarget) => void;
  onOpenMatches: () => void;
}> = ({ refreshSignal, adsConfig, onOpenResearch, onOpenMatches }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<HomeFilter>("LOCKS_80");
  const inFlightRef = useRef(false);

  const loadTopPicks = async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await apiGet<any>("/api/home-top-picks");
      if (res) setData(res);
    } catch (err: any) {
      if (!silent || !data) {
        setError(err?.message || "Failed to load top picks.");
      }
    } finally {
      inFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadTopPicks(Boolean(data));
  }, [refreshSignal]);

  useEffect(() => {
    const id = window.setInterval(() => loadTopPicks(true), 12000);
    return () => window.clearInterval(id);
  }, []);

  const openPickResearch = (pick: any) => {
    onOpenResearch({
      title: pick.selection,
      officialOdd: pick.has_official_odds ? pick.offered_odds : null,
      source: pick.has_official_odds ? pick.source : `${pick.source} (Model Fair Research)`,
      stakeBetUrl: pick.stake_bet_url || undefined,
      payload: {
        match_title: pick.match_title,
        competition: pick.competition,
        format: pick.format || "FC",
        market_type: pick.market_type,
        selection: pick.selection,
        player_name: pick.player_name || null,
        side: pick.side,
        line: pick.line ?? null,
        offered_odds: pick.offered_odds || pick.fair_odds || 1.8,
        opposing_odds: pick.opposing_odds ?? null,
        exchange_anchor_prob: pick.source === "Polymarket" ? pick.fair_probability : null,
        bookmaker: pick.has_official_odds ? pick.source : "Fair Value Check",
        stake_bet_url: pick.stake_bet_url || null,
        include_live_news: true,
      },
    });
  };

  if (error && !data) {
    return (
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
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#ffffff" }}>Could not load top picks</div>
            <div style={{ fontSize: "13px", color: "#a1a1aa", marginTop: "2px" }}>{error}</div>
          </div>
        </div>
        <button className="obs-btn obs-btn-primary" onClick={() => loadTopPicks(false)}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const midAdsStrip = (
    <>
      <SmartlinkBar
        enabled={Boolean(adsConfig?.enabled)}
        url={adsConfig?.smartlink_url}
        label={adsConfig?.smartlink_label}
      />
      <AdSlot
        enabled={Boolean(adsConfig?.enabled)}
        desktopHtml={adsConfig?.in_feed_native_html}
        fallbackWidth={728}
        fallbackHeight={180}
        label="Sponsored"
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
        <AdSlot
          enabled={Boolean(adsConfig?.enabled)}
          desktopHtml={adsConfig?.mid_content_banner_html}
          fallbackWidth={300}
          fallbackHeight={250}
          label="Sponsored"
        />
        <AdSlot
          enabled={Boolean(adsConfig?.enabled)}
          desktopHtml={adsConfig?.mid_content_secondary_html}
          fallbackWidth={160}
          fallbackHeight={300}
          label="Partner"
        />
      </div>
    </>
  );

  const locks: any[] = data?.locks_80_plus || [];
  const valuePicks: any[] = data?.best_value_picks || [];
  const strongPicks: any[] = data?.strong_picks || [];

  const shownPicks =
    filter === "LOCKS_80"
      ? locks.length > 0
        ? locks
        : strongPicks
      : filter === "VALUE_EV"
      ? valuePicks
      : filter === "STRONG_65"
      ? strongPicks
      : [...locks, ...valuePicks.filter((v) => !locks.some((l) => l.id === v.id)), ...strongPicks].slice(0, 18);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {!data ? (
        <div key="home-picks-region" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" }}>
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="skeleton-box" style={{ height: "68px" }} />
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "14px" }}>
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="skeleton-box" style={{ height: "238px" }} />
            ))}
          </div>
        </div>
      ) : (
        <div key="home-picks-region" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Slim Horizontal KPI Strip — puts pick cards cleanly above the fold */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))", gap: "12px" }}>
        <div className="glass-card" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#e4e4e7", display: "flex", alignItems: "center", gap: "6px" }}>
              <ShieldCheck size={14} color="#34d399" /> 80%–95%+ High Conf
            </div>
            <div style={{ fontSize: "11px", color: "#71717a", fontWeight: 600, marginTop: "2px" }}>Researched ≥80% picks</div>
          </div>
          <div className="font-mono" style={{ fontSize: "26px", fontWeight: 800, color: "#34d399", flexShrink: 0 }}>
            {data.stats?.locks_count ?? 0}
          </div>
        </div>

        <div className="glass-card" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#e4e4e7", display: "flex", alignItems: "center", gap: "6px" }}>
              <TrendingUp size={14} color="#34d399" /> Best +EV Edges
            </div>
            <div style={{ fontSize: "11px", color: "#71717a", fontWeight: 600, marginTop: "2px" }}>Official market mispricings</div>
          </div>
          <div className="font-mono" style={{ fontSize: "26px", fontWeight: 800, color: "#ffffff", flexShrink: 0 }}>
            {data.stats?.value_count ?? 0}
          </div>
        </div>

        <div className="glass-card" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#e4e4e7", display: "flex", alignItems: "center", gap: "6px" }}>
              <Compass size={14} color="#fbbf24" /> Outcomes Scanned
            </div>
            <div style={{ fontSize: "11px", color: "#71717a", fontWeight: 600, marginTop: "2px" }}>Deep check in {data.scan_ms} ms</div>
          </div>
          <div className="font-mono" style={{ fontSize: "26px", fontWeight: 800, color: "#ffffff", flexShrink: 0 }}>
            {data.stats?.total_scanned ?? 0}
          </div>
        </div>

        <div
          className="glass-card glass-clickable"
          style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}
          onClick={onOpenMatches}
        >
          <div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#e4e4e7", display: "flex", alignItems: "center", gap: "6px" }}>
              <Radio size={14} color="#34d399" /> Active Fixtures
            </div>
            <div style={{ fontSize: "11px", color: "#34d399", fontWeight: 700, marginTop: "2px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              All markets <ArrowRight size={11} />
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: "26px", fontWeight: 800, color: "#ffffff", flexShrink: 0 }}>
            {data.stats?.live_cricket_count ?? 0}
          </div>
        </div>
      </div>

      {/* Category Filter Row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button className={`pill-tab ${filter === "LOCKS_80" ? "pill-tab-active" : ""}`} onClick={() => setFilter("LOCKS_80")}>
            <ShieldCheck size={14} color="#34d399" />
            <span>80%–95%+ High Confidence ({locks.length})</span>
          </button>
          <button className={`pill-tab ${filter === "VALUE_EV" ? "pill-tab-active" : ""}`} onClick={() => setFilter("VALUE_EV")}>
            <Flame size={14} color={filter === "VALUE_EV" ? "#34d399" : "#d4d4d8"} />
            <span>Top +EV Value Bets ({valuePicks.length})</span>
          </button>
          <button className={`pill-tab ${filter === "STRONG_65" ? "pill-tab-active" : ""}`} onClick={() => setFilter("STRONG_65")}>
            <Sparkles size={14} color={filter === "STRONG_65" ? "#34d399" : "#fbbf24"} />
            <span>Strong Leans 65–79% ({strongPicks.length})</span>
          </button>
          <button className={`pill-tab ${filter === "ALL" ? "pill-tab-active" : ""}`} onClick={() => setFilter("ALL")}>
            <span>All Researched</span>
          </button>
        </div>

        <button className="obs-btn obs-btn-ghost" style={{ fontSize: "12.5px" }} onClick={onOpenMatches}>
          Open Full Match Explorer <ArrowRight size={13} />
        </button>
      </div>

      {filter === "LOCKS_80" && locks.length === 0 && strongPicks.length > 0 && (
        <div className="glass-card-tight" style={{ padding: "11px 15px", fontSize: "12.5px", fontWeight: 600, color: "#fcd34d" }}>
          No current live market cleared ≥80% research probability right now — showing the highest 65–79% researched picks below without inflating numbers.
        </div>
      )}

      {/* Aligned 3-Column Flexbox Grid */}
      {shownPicks.length === 0 ? (
        <div className="glass-card" style={{ padding: "32px", textAlign: "center", color: "#9ca3af", fontSize: "14px", fontWeight: 600 }}>
          No matching researched bets in this filter yet. Open a match in Live &amp; Upcoming to inspect all markets.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(335px, 1fr))", gap: "14px", alignItems: "stretch" }}>
          {shownPicks.map((pick, idx) => {
            const probPct = Math.round(pick.fair_probability * 1000) / 10;
            const isLock = probPct >= 80.0;
            const sideText = pick.selection_label || pick.side || "Pick";
            const pickBadgeStyle = getPickDirectionBadgeStyle(sideText);
            const isPositiveEdge = pick.edge_ev_pct > 0;

            return (
              <div
                key={pick.id}
                className="glass-card glass-clickable stagger-card"
                style={{
                  padding: "16px 18px",
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                  gap: "12px",
                  animationDelay: `${Math.min(idx, 12) * 32}ms`,
                }}
                onClick={() => openPickResearch(pick)}
              >
                {/* Top Header Badges + Deduplicated Subtitle & Market Title */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                    <span className={`badge-pill ${pick.has_official_odds ? "badge-emerald" : "badge-amber"}`}>
                      {pick.has_official_odds ? <Award size={12} /> : <Compass size={12} />}
                      <span>{pick.source}</span>
                    </span>
                    <span className={`badge-pill font-mono ${isLock ? "badge-emerald" : "badge-white"}`}>
                      {probPct}% Confidence
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 600,
                      color: "#71717a",
                      marginBottom: "4px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {pick.match_title} · {pick.competition}
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                    <div
                      className="font-display"
                      style={{
                        fontSize: "15.5px",
                        fontWeight: 800,
                        color: "#ffffff",
                        lineHeight: 1.32,
                      }}
                    >
                      {pick.market_name}
                    </div>
                    <span
                      className="badge-pill font-mono"
                      style={{
                        ...pickBadgeStyle,
                        fontSize: "11.5px",
                        padding: "4px 10px",
                        flexShrink: 0,
                      }}
                    >
                      {sideText}
                    </span>
                  </div>
                </div>

                {/* Locked Bottom Container (always aligns horizontally across all columns) */}
                <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ height: "6px", borderRadius: "999px", background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                    <div
                      className="prob-bar-fill"
                      style={{
                        width: `${Math.min(Math.max(probPct, 8), 100)}%`,
                        height: "100%",
                        borderRadius: "999px",
                        background: isLock ? "#34d399" : "#d4d4d8",
                      }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                    <div className="glass-card-tight" style={{ padding: "8px 10px" }}>
                      <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#71717a" }}>
                        {pick.has_official_odds ? "Market Odd" : "Fair Odd"}
                      </div>
                      <div className="font-mono" style={{ fontSize: "16px", fontWeight: 700, color: "#ffffff", marginTop: "1px" }}>
                        {pick.offered_odds}
                      </div>
                    </div>
                    <div className="glass-card-tight" style={{ padding: "8px 10px" }}>
                      <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#71717a" }}>Fair Chance</div>
                      <div className="font-mono" style={{ fontSize: "16px", fontWeight: 700, color: "#34d399", marginTop: "1px" }}>
                        {probPct}%
                      </div>
                    </div>
                    <div className="glass-card-tight" style={{ padding: "8px 10px" }}>
                      <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#71717a" }}>Edge (+EV)</div>
                      <div
                        className="font-mono"
                        style={{
                          fontSize: "16px",
                          fontWeight: 700,
                          color: isPositiveEdge ? "#34d399" : "#71717a",
                          marginTop: "1px",
                        }}
                      >
                        {isPositiveEdge ? `+${pick.edge_ev_pct}%` : "Fair"}
                      </div>
                    </div>
                  </div>

                  {/* Clean Two-Action Footer Row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", paddingTop: "2px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ color: "#a1a1aa", fontSize: "12px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        Research <ArrowRight size={12} />
                      </span>
                      {pick.empirical_sample > 0 && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", color: "#34d399", fontSize: "11.5px", fontWeight: 700 }}>
                          <History size={11} /> {pick.empirical_hits}/{pick.empirical_sample}
                        </span>
                      )}
                    </div>

                    {pick.stake_bet_url && (
                      <a
                        href={pick.stake_bet_url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="obs-btn"
                        style={{
                          textDecoration: "none",
                          fontSize: "11.5px",
                          padding: "5px 12px",
                          background: "#13151c",
                          borderColor: "rgba(255,255,255,0.2)",
                          color: "#ffffff",
                        }}
                      >
                        <ExternalLink size={11} />
                        <span>{pick.source === "Polymarket" ? "Open Polymarket" : "Go to Stake"}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </div>
      )}

      {/* Stable mid-page ads mount immediately without remounting when picks finish loading */}
      {midAdsStrip}

      {/* Live Fixtures & News Bottom Section */}
      {data && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "14px" }}>
        <div className="glass-card" style={{ padding: "16px 18px" }}>
          <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#ffffff", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
            <Radio size={15} color="#34d399" /> Live &amp; Active Fixtures
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
            {(data.live_preview || []).map((m: any, idx: number) => (
              <div key={idx} className="glass-card-tight" style={{ padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "12.5px", fontWeight: 600, color: "#f4f4f5" }}>{m.raw_title || m.title}</span>
                <CheckCircle2 size={14} color="#34d399" style={{ flexShrink: 0 }} />
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card" style={{ padding: "16px 18px" }}>
          <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#ffffff", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
            <Newspaper size={15} color="#ffffff" /> Latest Cricket Research Headlines
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
            {(data.headlines || []).map((h: any, idx: number) => (
              <a
                key={idx}
                href={h.url}
                target="_blank"
                rel="noreferrer"
                className="glass-card-tight glass-clickable"
                style={{
                  padding: "9px 12px",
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
                  {h.title} <span style={{ color: "#71717a", fontSize: "11px" }}>({h.source})</span>
                </span>
                <ExternalLink size={12} color="#d4d4d8" style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
