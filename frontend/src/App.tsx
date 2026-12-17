import React, { useEffect, useRef, useState } from "react";
import { apiGet, apiPost } from "./api";
import {
  CandlestickMicro,
  DotMatrixMicro,
  EqualizerMicro,
  RealPolymarketBarChart,
  RingGauge,
  SparklineMicro,
} from "./components/ObsidianCharts";
import {
  CheckBetPanel,
  ConnectionsPanel,
  FastEventPredictorPanel,
  RealMatchReplayPanel,
} from "./components/LabPanels";
import { DeepResearchTarget, DeepResearchView } from "./components/DeepResearchView";
import { HomeSection } from "./components/HomeSection";
import { MatchExplorer } from "./components/MatchExplorer";
import { AdSlot, AdUnitsConfig, GlobalAdScriptsInjector, SmartlinkBar } from "./components/AdSlot";
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Compass,
  Crosshair,
  Database,
  History,
  Home,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Wifi,
  XCircle,
  Zap,
} from "lucide-react";

type TabId = "home" | "picks" | "matches" | "dashboard" | "check" | "predictor" | "replay" | "connections";

export function App() {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerPos = useRef({ x: 0, y: 0 });
  const [tab, setTab] = useState<TabId>("home");
  const [overview, setOverview] = useState<any>(null);
  const [liveFeed, setLiveFeed] = useState<any>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [lastSyncTime, setLastSyncTime] = useState<string>("");
  const [adsConfig, setAdsConfig] = useState<AdUnitsConfig | null>(() => {
    if (typeof window !== "undefined" && (window as any).__INITIAL_ADS__) {
      return (window as any).__INITIAL_ADS__ as AdUnitsConfig;
    }
    return null;
  });
  const [researchTarget, setResearchTarget] = useState<{
    target: DeepResearchTarget;
    returnTab: TabId;
  } | null>(null);

  const loadAds = async () => {
    try {
      const cfg = await apiGet<AdUnitsConfig>("/api/ads");
      setAdsConfig(cfg);
    } catch {
      // ignore optional ads load failure
    }
  };

  const loadData = async (bumpSignal = true) => {
    setRefreshing(true);
    try {
      const ov = await apiGet<any>("/api/overview");
      setOverview(ov);
      if (bumpSignal) setRefreshSignal((s) => s + 1);
      setLastSyncTime(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Failed loading Sport Data:", err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
    if (!(typeof window !== "undefined" && (window as any).__INITIAL_ADS__)) {
      loadAds();
    }
  }, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      ws = new WebSocket(`${proto}://${window.location.host}/ws/live`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        reconnectTimer = window.setTimeout(connect, 4000);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          setLiveFeed((prev: any) => ({ ...(prev || {}), ...msg }));
          setLastSyncTime(new Date().toLocaleTimeString());
          if (msg.type === "STAKE_LIVE_SYNC") {
            setRefreshSignal((s) => s + 1);
          }
        } catch {
          // ignore malformed websocket payload
        }
      };
    };

    connect();
    return () => {
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const kpis = overview?.kpis || {
    real_players_indexed: 0,
    real_matches_indexed: 0,
    live_espn_matches: 0,
    live_polymarket_cricket: 0,
    signals_saved: 0,
    realized_pnl: 0,
    brier_score: null,
  };

  const liveMatches = liveFeed?.espn_live_matches || overview?.live_scores?.matches || [];
  const pmCricket = liveFeed?.polymarket_cricket || overview?.polymarket_cricket?.markets || [];
  const signals = overview?.signals || [];

  const settleSignal = async (id: string, status: string) => {
    await apiPost(`/api/signals/${id}/settle`, { status });
    loadData(true);
  };

  const switchTab = (nextTab: TabId) => {
    setResearchTarget(null);
    setTab(nextTab);
  };

  const openResearch = (target: DeepResearchTarget, fromTab: TabId) => {
    setResearchTarget({ target, returnTab: fromTab });
  };

  const navItems: Array<{ id: TabId; title: string; subtitle: string; icon: React.ReactNode }> = [
    { id: "home", title: "Home", subtitle: "Clean live showcase", icon: <Home size={17} strokeWidth={2.2} /> },
    { id: "picks", title: "Top Picks", subtitle: "80%+ & top value bets", icon: <ShieldCheck size={17} strokeWidth={2.2} /> },
    { id: "matches", title: "Live & Upcoming", subtitle: "All matches & markets", icon: <Trophy size={17} strokeWidth={2.2} /> },
    { id: "dashboard", title: "Overview", subtitle: "KPIs, Polymarket & log", icon: <BarChart3 size={17} strokeWidth={2.2} /> },
    { id: "check", title: "Check Any Bet", subtitle: "Custom Stake lookup", icon: <Crosshair size={17} strokeWidth={2.2} /> },
    { id: "predictor", title: "Fast Event AI", subtitle: "News + market forecast", icon: <Zap size={17} strokeWidth={2.2} /> },
    { id: "replay", title: "Real Match Replay", subtitle: "Ball-by-ball archive", icon: <History size={17} strokeWidth={2.2} /> },
    { id: "connections", title: "APIs & Sync", subtitle: "Stake key & Extension", icon: <Database size={17} strokeWidth={2.2} /> },
  ];

  const headings: Record<TabId, [string, string]> = {
    home: ["Sport Data", "Live"],
    picks: ["Top Value", "Picks"],
    matches: ["Live & Upcoming", "Matches"],
    dashboard: ["Cricket Quant", "Overview"],
    check: ["Check Any", "Bet Now"],
    predictor: ["Fast Event", "Predictor"],
    replay: ["Real Match", "Replay"],
    connections: ["Real Data", "& API Vault"],
  };

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerPos.current.x = e.clientX;
    pointerPos.current.y = e.clientY;
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      if (shellRef.current) {
        shellRef.current.style.setProperty("--mx", `${pointerPos.current.x}px`);
        shellRef.current.style.setProperty("--my", `${pointerPos.current.y}px`);
      }
    });
  };

  return (
    <div ref={shellRef} onPointerMove={handleShellPointerMove} className="obsidian-shell">
      <GlobalAdScriptsInjector ads={adsConfig} />
      <aside className="obsidian-sidebar">
        <div>
          <div
            style={{ display: "flex", alignItems: "center", gap: "11px", padding: "4px 8px 20px", cursor: "pointer" }}
            onClick={() => switchTab("home")}
          >
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                background: "rgba(16, 185, 129, 0.16)",
                border: "1px solid rgba(16, 185, 129, 0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#34d399",
                flexShrink: 0,
              }}
            >
              <Activity size={18} strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display" style={{ fontSize: "16px", fontWeight: 800, letterSpacing: "-0.02em", color: "#ffffff" }}>
                Sport Data
              </div>
              <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.06em", color: "#34d399" }}>
                REAL-TIME RESEARCH
              </div>
            </div>
          </div>

          <nav style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {navItems.map((item) => {
              const active = (researchTarget ? researchTarget.returnTab : tab) === item.id;
              return (
                <button
                  key={item.id}
                  title={item.subtitle}
                  className={`sidebar-item ${active ? "sidebar-item-active" : ""}`}
                  onClick={() => switchTab(item.id)}
                >
                  <span style={{ color: active ? "#34d399" : "#9ca3af", display: "inline-flex", flexShrink: 0 }}>{item.icon}</span>
                  <span style={{ color: active ? "#ffffff" : "#d4d4d8" }}>{item.title}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="obsidian-sidebar-meta" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <AdSlot
            enabled={Boolean(adsConfig?.enabled)}
            desktopHtml={adsConfig?.sidebar_banner_html}
            fallbackWidth={160}
            fallbackHeight={600}
            label="Partner"
            compact
            hideBelowPx={820}
          />
          <div className="glass-card-tight" style={{ padding: "13px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px" }}>
              <span style={{ color: "#d4d4d8", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Wifi size={13} color={wsConnected ? "#34d399" : "#fbbf24"} /> Feed Stream
              </span>
              <span className={`badge-pill ${wsConnected ? "badge-emerald" : "badge-amber"}`}>
                <span className="live-dot" style={{ background: wsConnected ? "#34d399" : "#fbbf24" }} />
                {wsConnected ? "LIVE" : "SYNC"}
              </span>
            </div>
            <div style={{ fontSize: "12px", color: "#9ca3af", marginTop: "8px", fontWeight: 600 }}>
              Players: <strong className="font-mono" style={{ color: "#ffffff" }}>{kpis.real_players_indexed}</strong>
              {" · "}Matches: <strong className="font-mono" style={{ color: "#ffffff" }}>{kpis.real_matches_indexed}</strong>
            </div>
            {lastSyncTime && (
              <div className="font-mono" style={{ fontSize: "10.5px", color: "#71717a", marginTop: "4px" }}>
                Synced {lastSyncTime}
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="obsidian-main">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div
            className="glass-card-tight"
            style={{
              padding: "6px 13px",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "12px",
              fontWeight: 600,
              color: "#e4e4e7",
              maxWidth: "100%",
            }}
          >
            <Radio size={13} color="#34d399" style={{ flexShrink: 0 }} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {liveMatches[0] ? `LIVE NOW: ${liveMatches[0].raw_title}` : "Connected to live cricket & official market feeds"}
            </span>
          </div>

          <button className="obs-btn obs-btn-ghost" onClick={() => loadData(true)} disabled={refreshing}>
            <RefreshCw size={14} color="#34d399" className={refreshing ? "spin-icon" : ""} />{" "}
            {refreshing ? "Refreshing..." : "Refresh All Data"}
          </button>
        </div>

        <h1 className="font-display" style={{ margin: "0 0 16px", fontSize: "28px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
          <span style={{ color: "#ffffff" }}>
            {researchTarget ? "Deep Research" : headings[tab][0]}{" "}
          </span>
          <span style={{ color: "#34d399", fontWeight: 800 }}>
            {researchTarget ? "Report" : headings[tab][1]}
          </span>
        </h1>

        <div style={{ marginBottom: "14px" }}>
          <AdSlot
            enabled={Boolean(adsConfig?.enabled)}
            desktopHtml={adsConfig?.top_banner_desktop_html}
            mobileHtml={adsConfig?.top_banner_mobile_html}
            fallbackWidth={728}
            fallbackHeight={90}
            label="Sponsored"
          />
        </div>

        <div key={researchTarget ? `res:${researchTarget.target.title}` : tab} className="anim-enter">
          {researchTarget ? (
            <>
              <DeepResearchView
                target={researchTarget.target}
                backLabel={
                  researchTarget.returnTab === "picks"
                    ? "Back to Top Picks"
                    : researchTarget.returnTab === "home"
                    ? "Back to Home"
                    : "Back to Markets"
                }
                onBack={() => setResearchTarget(null)}
                onSignalSaved={() => loadData(true)}
              />
              <div style={{ marginTop: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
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
          ) : (
            <>
              {tab === "home" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div
                    className="glass-card"
                    style={{
                      padding: "12px 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "#a1a1aa" }}>
                      Live Cricket Analytics &amp; Featured Partners
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        className="obs-btn"
                        style={{ padding: "6px 12px", fontSize: "12px" }}
                        onClick={() => switchTab("picks")}
                      >
                        <ShieldCheck size={13} color="#34d399" />
                        <span>Top Picks</span>
                        <ArrowRight size={12} />
                      </button>
                      <button
                        className="obs-btn"
                        style={{ padding: "6px 12px", fontSize: "12px" }}
                        onClick={() => switchTab("matches")}
                      >
                        <Trophy size={13} color="#fbbf24" />
                        <span>Live Matches</span>
                      </button>
                    </div>
                  </div>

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

                  <SmartlinkBar
                    enabled={Boolean(adsConfig?.enabled)}
                    url={adsConfig?.smartlink_url}
                    label={adsConfig?.smartlink_label}
                  />
                </div>
              )}

              {tab === "picks" && (
                <HomeSection
                  refreshSignal={refreshSignal}
                  adsConfig={adsConfig}
                  onOpenResearch={(target) => openResearch(target, "picks")}
                  onOpenMatches={() => switchTab("matches")}
                />
              )}

              {tab === "matches" && (
                <MatchExplorer
                  refreshSignal={refreshSignal}
                  liveCapturedMatches={liveFeed?.stake_captured_matches}
                  liveFeed={liveFeed}
                  onOpenResearch={(target) => openResearch(target, "matches")}
                />
              )}

              {tab === "dashboard" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                  <div className="glass-card" style={{ padding: "18px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#d4d4d8", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <CalendarClock size={14} color="#34d399" /> Live Cricket Matches
                      </div>
                      <div className="font-mono" style={{ fontSize: "30px", fontWeight: 700, color: "#ffffff" }}>{kpis.live_espn_matches}</div>
                      <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#34d399", marginTop: "2px" }}>ESPNcricinfo Live RSS</div>
                    </div>
                    <CandlestickMicro />
                  </div>

                  <div className="glass-card" style={{ padding: "18px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#d4d4d8", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <Compass size={14} color="#ffffff" /> Polymarket Cricket
                      </div>
                      <div className="font-mono" style={{ fontSize: "30px", fontWeight: 700, color: "#ffffff" }}>{kpis.live_polymarket_cricket}</div>
                      <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#d4d4d8", marginTop: "2px" }}>Official CLOB Markets</div>
                    </div>
                    <SparklineMicro color="#34d399" />
                  </div>

                  <div className="glass-card" style={{ padding: "18px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#d4d4d8", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <Database size={14} color="#ffffff" /> Real Players Indexed
                      </div>
                      <div className="font-mono" style={{ fontSize: "30px", fontWeight: 700, color: "#ffffff" }}>{kpis.real_players_indexed}</div>
                      <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#9ca3af", marginTop: "2px" }}>{kpis.real_matches_indexed} real matches</div>
                    </div>
                    <DotMatrixMicro />
                  </div>

                  <div className="glass-card" style={{ padding: "18px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#d4d4d8", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <Award size={14} color="#fbbf24" /> Saved Bet Checks
                      </div>
                      <div className="font-mono" style={{ fontSize: "30px", fontWeight: 700, color: "#ffffff" }}>{kpis.signals_saved}</div>
                      <div style={{ fontSize: "11.5px", fontWeight: 700, color: kpis.realized_pnl >= 0 ? "#34d399" : "#fb7185", marginTop: "2px" }}>
                        Net P&amp;L: {kpis.realized_pnl >= 0 ? "+" : ""}₹{kpis.realized_pnl}
                      </div>
                    </div>
                    <EqualizerMicro />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "16px" }}>
                  <div className="glass-card" style={{ padding: "20px" }}>
                    <div style={{ fontSize: "16px", fontWeight: 700, marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
                      <BarChart3 size={17} color="#34d399" /> Official Polymarket Cricket Odds
                    </div>
                    <RealPolymarketBarChart markets={pmCricket} />
                  </div>

                  <div className="glass-card" style={{ padding: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px" }}>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 700, color: "#d4d4d8" }}>Model Calibration Score</div>
                      <div className="font-mono" style={{ fontSize: "28px", fontWeight: 700, marginTop: "6px", color: "#ffffff" }}>
                        {kpis.brier_score !== null ? `${((1 - kpis.brier_score) * 100).toFixed(1)}%` : "No settled bets yet"}
                      </div>
                      <div style={{ fontSize: "12px", color: "#9ca3af", marginTop: "6px" }}>
                        Settle saved bets below to track verified probability calibration.
                      </div>
                    </div>
                    <RingGauge valuePct={kpis.brier_score !== null ? (1 - kpis.brier_score) * 100 : 0} />
                  </div>
                </div>

                <div className="glass-card" style={{ padding: "20px", overflowX: "auto" }}>
                  <div style={{ fontSize: "16px", fontWeight: 700, marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <History size={17} color="#34d399" /> Your Saved Bet Log
                  </div>
                  {signals.length === 0 ? (
                    <div style={{ fontSize: "13.5px", color: "#9ca3af" }}>
                      No saved bets yet. Open any match or market to analyze &amp; save signals.
                    </div>
                  ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                      <thead>
                        <tr style={{ color: "#9ca3af", textAlign: "left", borderBottom: "1px solid rgba(255,255,255,0.12)", fontSize: "12px", fontWeight: 700 }}>
                          <th style={{ padding: "10px 8px" }}>Bet Selection</th>
                          <th style={{ padding: "10px 8px" }}>Fair Chance</th>
                          <th style={{ padding: "10px 8px" }}>Odds</th>
                          <th style={{ padding: "10px 8px" }}>Edge</th>
                          <th style={{ padding: "10px 8px" }}>Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {signals.map((s: any) => (
                          <tr key={s.signal_id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                            <td style={{ padding: "11px 8px", fontWeight: 700, color: "#ffffff" }}>{s.selection}</td>
                            <td style={{ padding: "11px 8px", fontWeight: 700 }} className="font-mono">{(s.model_prob * 100).toFixed(1)}%</td>
                            <td style={{ padding: "11px 8px", fontWeight: 700, color: "#ffffff" }} className="font-mono">{s.offered_odds}</td>
                            <td style={{ padding: "11px 8px", fontWeight: 700, color: s.edge_pct > 0 ? "#34d399" : "#fb7185" }} className="font-mono">
                              {s.edge_pct > 0 ? "+" : ""}{s.edge_pct}%
                            </td>
                            <td style={{ padding: "11px 8px" }}>
                              {s.status === "OPEN" ? (
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <button className="obs-btn" style={{ padding: "4px 10px", fontSize: "12px", color: "#6ee7b7" }} onClick={() => settleSignal(s.signal_id, "WON")}>
                                    <CheckCircle2 size={13} /> Won
                                  </button>
                                  <button className="obs-btn" style={{ padding: "4px 10px", fontSize: "12px", color: "#fda4af" }} onClick={() => settleSignal(s.signal_id, "LOST")}>
                                    <XCircle size={13} /> Lost
                                  </button>
                                </div>
                              ) : (
                                <span className={`badge-pill font-mono ${s.pnl >= 0 ? "badge-emerald" : "badge-slate"}`}>
                                  {s.status} ({s.pnl >= 0 ? "+" : ""}₹{s.pnl})
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

              {tab === "check" && <CheckBetPanel onSignalSaved={() => loadData(true)} />}
              {tab === "predictor" && <FastEventPredictorPanel />}
              {tab === "replay" && <RealMatchReplayPanel archiveMatches={overview?.archive_matches || []} />}
              {tab === "connections" && (
                <ConnectionsPanel
                  providerStatus={overview?.provider_status || []}
                  onSynced={() => {
                    loadData(true);
                    loadAds();
                  }}
                />
              )}

              {tab !== "home" && tab !== "picks" && tab !== "connections" && (
                <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <SmartlinkBar
                    enabled={Boolean(adsConfig?.enabled)}
                    url={adsConfig?.smartlink_url}
                    label={adsConfig?.smartlink_label}
                  />
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                    <AdSlot
                      enabled={Boolean(adsConfig?.enabled)}
                      desktopHtml={adsConfig?.mid_content_banner_html || adsConfig?.in_feed_native_html}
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
                </div>
              )}
            </>
          )}
        </div>

        <div style={{ marginTop: "20px" }}>
          <AdSlot
            enabled={Boolean(adsConfig?.enabled)}
            desktopHtml={adsConfig?.bottom_banner_desktop_html}
            mobileHtml={adsConfig?.bottom_banner_mobile_html}
            fallbackWidth={728}
            fallbackHeight={90}
            label="Sponsored"
          />
        </div>
      </main>
    </div>
  );
}

export default App;
