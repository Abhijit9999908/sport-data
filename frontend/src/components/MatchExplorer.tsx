import React, { useEffect, useRef, useState } from "react";
import { apiGet, apiPost } from "../api";
import { DeepResearchTarget } from "./DeepResearchView";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart2,
  Calculator,
  CalendarClock,
  ExternalLink,
  Flame,
  Layers,
  Radio,
  RefreshCw,
  Search,
  Star,
  Timer,
  Users,
} from "lucide-react";

interface OutcomeBtn {
  label: string;
  odds: number | null;
  fair_prob?: number;
  fair_odds?: number;
  side?: string;
  line?: number | null;
  opposing_odds?: number | null;
}

interface MatchMarketCard {
  market_name: string;
  category: string;
  market_type?: string;
  player_name?: string;
  source_label?: string;
  stake_bet_url?: string;
  outcomes: OutcomeBtn[];
}

interface UnifiedMatch {
  id: string;
  title: string;
  competition: string;
  source: "Stake Official" | "Stake Captured" | "Polymarket" | "Cricbuzz" | "ESPNcricinfo";
  has_official_odds: boolean;
  status: "LIVE" | "UPCOMING";
  start_time: string;
  score_summary?: string;
  tournament_id?: string;
  match_id?: string;
  url?: string;
  markets: MatchMarketCard[];
}

function formatTimeCountdown(isoStr: string, nowMs: number): string {
  if (!isoStr) return "Live / Scheduled";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  const diffMs = dt.getTime() - nowMs;
  const formatted = dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (diffMs <= 0) return `Started · ${formatted}`;
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return hrs > 24 ? `${formatted} (in ${Math.floor(hrs / 24)}d)` : `${formatted} (in ${hrs}h ${mins}m)`;
}

function normalizeTeamKey(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/central districts/g, "central stags")
    .replace(/\bauckland\b(?!\s+aces)/g, "auckland aces")
    .replace(/\bwellington\b(?!\s+firebirds)/g, "wellington firebirds")
    .replace(/\botago\b(?!\s+volts)/g, "otago volts")
    .replace(/\(.*?\)|,\s*\d+.*$/g, "");
  const parts = clean
    .split(/\bvs\.?\b|\bv\b|@/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)
    .sort();
  return parts.join("|");
}

function buildDirectStakeBetUrl(match: UnifiedMatch, marketName: string): string {
  if (match.source === "Polymarket" && match.url) {
    return match.url;
  }
  const base =
    match.url && match.url.includes("stake.")
      ? match.url.split("#")[0]
      : `https://stake.jp/sports/search?query=${encodeURIComponent(match.title)}`;
  return marketName ? `${base}#:~:text=${encodeURIComponent(marketName)}` : base;
}

function inferMarketPayload(match: UnifiedMatch, market: MatchMarketCard, outcome: OutcomeBtn, stakeBetUrl: string) {
  const mLower = market.market_name.toLowerCase();
  const oLower = outcome.label.toLowerCase();
  const outIdx = Math.max(0, market.outcomes.indexOf(outcome));
  const isDnb = mLower.includes("draw no bet");
  const isSingleOver = /\bover\s+\d+\b/i.test(market.market_name);
  const isTopBatter = mLower.includes("top batter") || mLower.includes("top batsman");
  const isToss = mLower.includes("toss");
  const isPlayerTotal =
    !isDnb &&
    !isSingleOver &&
    !isTopBatter &&
    !isToss &&
    (market.market_type === "PLAYER_RUNS" ||
      mLower.includes("total") ||
      mLower.includes("runs") ||
      oLower.includes("over") ||
      oLower.includes("under"));
  const lineMatch = (market.market_name + " " + outcome.label).match(/(\d+\.\d)/);
  const line = outcome.line ?? (lineMatch ? parseFloat(lineMatch[1]) : 19.5);
  const side =
    outcome.side ||
    (oLower.includes("under")
      ? "UNDER"
      : oLower.includes("over")
      ? "OVER"
      : outIdx === 1
      ? "AWAY"
      : "HOME");

  const resolvedMarketType =
    market.market_type ||
    (isDnb
      ? "DRAW_NO_BET"
      : isTopBatter
      ? "TEAM_TOP_BATTER"
      : isSingleOver
      ? "SINGLE_OVER_RUNS"
      : isPlayerTotal
      ? "PLAYER_RUNS"
      : "MATCH_WINNER");

  const cleanedMarketPlayer = market.market_name
    .replace(/^(1st|2nd)\s+innings\s*-\s*/i, "")
    .replace(/\s*\b(total\s*runs|total|runs)\b.*$/i, "")
    .trim();
  const commaName = cleanedMarketPlayer.match(/([A-Z][a-zA-Z'-]+,\s*[A-Z][a-zA-Z\s'-]+)/);
  const playerName =
    resolvedMarketType === "PLAYER_RUNS"
      ? market.player_name ||
        (commaName ? commaName[1].trim() : cleanedMarketPlayer) ||
        outcome.label.replace(/(over|under|\d+\.\d)/gi, "").trim()
      : null;

  const validOfferedOdd = outcome.odds && outcome.odds > 1.01 ? outcome.odds : outcome.fair_odds && outcome.fair_odds > 1.01 ? outcome.fair_odds : 1.8;
  const oppOutcome = market.outcomes.find((o) => o !== outcome);
  const validOppOdd =
    outcome.opposing_odds && outcome.opposing_odds > 1.01
      ? outcome.opposing_odds
      : oppOutcome?.odds && oppOutcome.odds > 1.01
      ? oppOutcome.odds
      : null;

  return {
    match_title: match.title,
    competition: match.competition,
    format:
      match.competition.toLowerCase().includes("plunket") ||
      match.title.toLowerCase().includes("plunket") ||
      match.title.toLowerCase().includes("test")
        ? "FC"
        : "T20",
    market_type: resolvedMarketType,
    selection: `${market.market_name} — ${outcome.label}`,
    player_name: playerName,
    side,
    line: ["PLAYER_RUNS", "SESSION_RUNS", "INNINGS_TOTAL", "OVERS_6", "FOW_RUNS", "SINGLE_OVER_RUNS"].includes(resolvedMarketType)
      ? line
      : null,
    offered_odds: validOfferedOdd,
    opposing_odds: validOppOdd,
    bookmaker: match.has_official_odds ? match.source : "Fair Value Check",
    stake_bet_url: stakeBetUrl,
    include_live_news: true,
  };
}

function getCategoryIcon(cat: string) {
  switch (cat) {
    case "Popular":
      return <Flame size={14} />;
    case "Innings":
      return <BarChart2 size={14} />;
    case "Overs":
      return <Timer size={14} />;
    case "Players":
      return <Users size={14} />;
    case "Specials":
      return <Star size={14} />;
    default:
      return <Layers size={14} />;
  }
}

export const MatchExplorer: React.FC<{
  refreshSignal: number;
  liveCapturedMatches?: any[];
  liveFeed?: any;
  onOpenResearch: (target: DeepResearchTarget) => void;
}> = ({ refreshSignal, liveCapturedMatches, liveFeed, onOpenResearch }) => {
  const [schedule, setSchedule] = useState<any>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState<boolean>(true);
  const [selectedTournament, setSelectedTournament] = useState("plunket-shield");
  const [stakeMatchesData, setStakeMatchesData] = useState<any>(null);
  const [matchSearch, setMatchSearch] = useState("");
  const [stakeSearchResult, setStakeSearchResult] = useState<any>(null);
  const [searchingStake, setSearchingStake] = useState(false);
  const [filterMode, setFilterMode] = useState<"ALL" | "OFFICIAL_ODDS" | "LIVE" | "UPCOMING">("ALL");
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [activeMatch, setActiveMatch] = useState<UnifiedMatch | null>(null);
  const [matchBoardMeta, setMatchBoardMeta] = useState<any>(null);
  const [marketCat, setMarketCat] = useState<string>("All");
  const [loadingMatchBets, setLoadingMatchBets] = useState(false);
  const [stakeMatchError, setStakeMatchError] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastMarketsSyncMs, setLastMarketsSyncMs] = useState<number | null>(null);
  const [movedOdds, setMovedOdds] = useState<Record<string, "up" | "down">>({});
  const prevOddsRef = useRef<Record<string, number>>({});

  const diffAndTrackOdds = (markets: MatchMarketCard[]) => {
    const nextMap: Record<string, number> = {};
    const diffs: Record<string, "up" | "down"> = {};
    for (const m of markets) {
      for (const out of m.outcomes || []) {
        const val = out.odds ?? out.fair_odds;
        if (typeof val !== "number") continue;
        const k = `${m.market_name}::${out.label}`;
        nextMap[k] = val;
        const prevVal = prevOddsRef.current[k];
        if (typeof prevVal === "number" && Math.abs(val - prevVal) >= 0.009) {
          diffs[k] = val > prevVal ? "up" : "down";
        }
      }
    }
    prevOddsRef.current = nextMap;
    if (Object.keys(diffs).length > 0) {
      setMovedOdds(diffs);
    }
    setLastMarketsSyncMs(Date.now());
  };

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 3000);
    return () => window.clearInterval(id);
  }, []);

  // Merge WebSocket live feed into Level 1 schedule immediately
  useEffect(() => {
    if (!liveFeed) return;
    setSchedule((prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        espn_matches: liveFeed.espn_live_matches ?? prev.espn_matches,
        cricbuzz_matches: liveFeed.cricbuzz_matches ?? prev.cricbuzz_matches,
        polymarket_events: liveFeed.polymarket_events ?? prev.polymarket_events,
        stake_captured_matches: liveFeed.stake_captured_matches ?? prev.stake_captured_matches,
        stake_api_matches: liveFeed.stake_api_matches ?? prev.stake_api_matches,
      };
    });
  }, [liveFeed]);

  // Apply Chrome Extension live market pushes immediately to open match (matching URL or team names)
  useEffect(() => {
    if (!activeMatch || !liveCapturedMatches?.length) return;
    const activeKey = normalizeTeamKey(activeMatch.title);
    const updated = liveCapturedMatches.find(
      (cm) =>
        (activeMatch.url && cm.match_url === activeMatch.url) ||
        (activeKey && normalizeTeamKey(cm.match_title || "") === activeKey)
    );
    if (updated?.markets?.length && (activeMatch.source === "Stake Captured" || activeMatch.source === "Stake Official")) {
      diffAndTrackOdds(updated.markets);
      setActiveMatch((prev) =>
        prev
          ? {
              ...prev,
              status: updated.status === "LIVE" ? "LIVE" : prev.status,
              markets: updated.markets,
            }
          : prev
      );
    }
  }, [liveCapturedMatches, activeMatch?.id]);

  // Apply WebSocket Polymarket odds ticks immediately if viewing a Polymarket match
  useEffect(() => {
    if (!activeMatch || activeMatch.source !== "Polymarket" || !liveFeed?.polymarket_events?.length) return;
    const pe = liveFeed.polymarket_events.find((ev: any) => ev.event_id === activeMatch.id);
    if (!pe?.markets?.length) return;
    const pmCards: MatchMarketCard[] = pe.markets.map((m: any) => ({
      market_name: m.group_item_title || m.question,
      category: m.question.toLowerCase().includes("toss") || m.question.toLowerCase().includes("six") ? "Specials" : "Popular",
      market_type: "MATCH_WINNER",
      source_label: "Official Polymarket CLOB",
      stake_bet_url: pe.slug ? `https://polymarket.com/event/${pe.slug}` : undefined,
      outcomes: (m.outcomes || ["Yes", "No"]).map((outName: string, idx: number) => ({
        label: outName,
        odds: m.outcome_odds?.[idx] || 2.0,
        opposing_odds: m.outcome_odds?.[1 - idx] || null,
        side: idx === 0 ? "HOME" : "AWAY",
      })),
    }));
    diffAndTrackOdds(pmCards);
    setActiveMatch((prev) => (prev ? { ...prev, markets: pmCards } : prev));
  }, [liveFeed?.polymarket_events, activeMatch?.id]);

  // Real-time silent polling for the currently open match
  const refreshActiveMatchLive = async (forceRefresh = false) => {
    if (!activeMatch) return;
    if (activeMatch.source === "Stake Official" && activeMatch.tournament_id && activeMatch.match_id) {
      try {
        const res = await apiGet<any>(
          `/api/stake/match-bets?tournament_id=${encodeURIComponent(activeMatch.tournament_id)}&match_id=${encodeURIComponent(
            activeMatch.match_id
          )}&live=true${forceRefresh ? "&force=true" : ""}`
        );
        const cards: MatchMarketCard[] = res.cards || [];
        if (res.warning) {
          const minsOld = res.cached_age_seconds ? `${Math.round(res.cached_age_seconds / 60)}m old · ` : "";
          setStakeMatchError(`${minsOld}${res.warning}`);
        } else {
          setStakeMatchError("");
        }
        if (cards.length > 0) {
          diffAndTrackOdds(cards);
          setActiveMatch((prev) =>
            prev
              ? {
                  ...prev,
                  status: res.is_live ? "LIVE" : prev.status,
                  url: res.stake_url || prev.url,
                  markets: cards,
                }
              : prev
          );
          return;
        }
      } catch {
        // Keep currently rendered markets if background live poll fails transiently
      }
      return;
    }

    if (activeMatch.source === "Cricbuzz" || activeMatch.source === "ESPNcricinfo") {
      try {
        const board = await apiPost<any>("/api/match-markets-board", {
          match_title: activeMatch.title,
          competition: activeMatch.competition,
          format: activeMatch.title.toLowerCase().includes("plunket") || activeMatch.title.toLowerCase().includes("test") ? "FC" : "T20",
          match_url: activeMatch.url || null,
        });
        setMatchBoardMeta(board);
        if (board.markets?.length) {
          diffAndTrackOdds(board.markets);
          setActiveMatch((prev) => (prev ? { ...prev, markets: board.markets } : prev));
        }
      } catch {
        // Keep existing board during background live refresh
      }
    }
  };

  useEffect(() => {
    if (!activeMatch || !autoRefresh) return;
    const hasStakeKey = Boolean(schedule?.stake_has_key);
    const pollMs =
      activeMatch.source === "Stake Official"
        ? hasStakeKey
          ? activeMatch.status === "LIVE"
            ? 4000
            : 10000
          : 25000
        : activeMatch.status === "LIVE"
        ? 6000
        : 15000;
    const id = window.setInterval(() => refreshActiveMatchLive(false), pollMs);
    return () => window.clearInterval(id);
  }, [activeMatch?.id, activeMatch?.source, activeMatch?.status, autoRefresh, schedule?.stake_has_key]);

  const loadSchedule = async () => {
    setLoadingSchedule((prev) => (schedule ? prev : true));
    setScheduleError(null);
    try {
      const res = await apiGet<any>("/api/live-schedule");
      setSchedule(res);
    } catch (err: any) {
      setScheduleError(err?.message || "Failed to load live cricket schedule.");
    } finally {
      setLoadingSchedule(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [refreshSignal]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(loadSchedule, 20000);
    return () => clearInterval(id);
  }, [autoRefresh]);

  const fetchTournamentMatches = async (tid: string) => {
    setSelectedTournament(tid);
    try {
      const res = await apiGet<any>(`/api/stake/matches?tournament_id=${encodeURIComponent(tid)}`);
      setStakeMatchesData(res);
    } catch (err: any) {
      setStakeMatchesData({ error: err?.message || "Failed to load tournament matches.", matches: [] });
    }
  };

  const runStakeRealtimeSearch = async (qStr: string) => {
    setMatchSearch(qStr);
    if (!qStr.trim()) {
      setStakeSearchResult(null);
      return;
    }
    setSearchingStake(true);
    try {
      const res = await apiGet<any>(`/api/stake/search?q=${encodeURIComponent(qStr.trim())}`);
      setStakeSearchResult(res);
    } catch (err: any) {
      setStakeMatchesData({ error: err?.message || "Stake search failed.", matches: [] });
    } finally {
      setSearchingStake(false);
    }
  };

  const unifiedMatches: UnifiedMatch[] = [];
  const seenTeamKeys = new Set<string>();

  const capturedList = liveCapturedMatches?.length ? liveCapturedMatches : schedule?.stake_captured_matches || [];
  for (const cm of capturedList) {
    seenTeamKeys.add(normalizeTeamKey(cm.match_title || ""));
    unifiedMatches.push({
      id: `cap_${cm.match_url}`,
      title: cm.match_title,
      competition: cm.competition || "Stake Cricket",
      source: "Stake Captured",
      has_official_odds: true,
      status: cm.status === "LIVE" ? "LIVE" : "UPCOMING",
      start_time: cm.start_time || cm.captured_at || "",
      url: cm.match_url,
      markets: cm.markets || [],
    });
  }

  const stakeApiItems = stakeSearchResult?.stake_matches?.length
    ? stakeSearchResult.stake_matches
    : stakeMatchesData?.matches?.length
    ? stakeMatchesData.matches
    : schedule?.stake_api_matches || [];

  for (const sm of stakeApiItems) {
    const tid = sm.tournament_id || selectedTournament;
    const mName = sm.name || sm.id;
    seenTeamKeys.add(normalizeTeamKey(mName));
    unifiedMatches.push({
      id: `stake_${sm.id}`,
      title: mName,
      competition: tid.replace(/-/g, " ").toUpperCase(),
      source: "Stake Official",
      has_official_odds: true,
      status: sm.status === "live" ? "LIVE" : "UPCOMING",
      start_time: sm.startsAt || sm.startTime || "",
      score_summary: sm.has_cached_offers ? "Official Stake markets & player props loaded" : "Click to inspect official Stake markets",
      tournament_id: tid,
      match_id: sm.id,
      url: sm.stake_url || (sm.path ? `https://stake.jp${sm.path}` : undefined),
      markets: [],
    });
  }

  for (const pe of schedule?.polymarket_events || []) {
    const pmCards: MatchMarketCard[] = (pe.markets || []).map((m: any) => ({
      market_name: m.group_item_title || m.question,
      category: m.question.toLowerCase().includes("toss") || m.question.toLowerCase().includes("six") ? "Specials" : "Popular",
      market_type: "MATCH_WINNER",
      source_label: "Official Polymarket CLOB",
      stake_bet_url: pe.slug ? `https://polymarket.com/event/${pe.slug}` : undefined,
      outcomes: (m.outcomes || ["Yes", "No"]).map((outName: string, idx: number) => ({
        label: outName,
        odds: m.outcome_odds?.[idx] || 2.0,
        opposing_odds: m.outcome_odds?.[1 - idx] || null,
        side: idx === 0 ? "HOME" : "AWAY",
      })),
    }));
    unifiedMatches.push({
      id: pe.event_id,
      title: pe.title,
      competition: "Polymarket Cricket",
      source: "Polymarket",
      has_official_odds: true,
      status: "UPCOMING",
      start_time: pe.end_time || pe.start_time || "",
      score_summary: `Closes ${formatTimeCountdown(pe.end_time || "", nowMs)} · Vol $${Math.round(pe.volume_24h || 0).toLocaleString()}`,
      url: pe.slug ? `https://polymarket.com/event/${pe.slug}` : undefined,
      markets: pmCards,
    });
  }

  for (const cb of schedule?.cricbuzz_matches || []) {
    const tKey = normalizeTeamKey(cb.title || "");
    if (tKey && seenTeamKeys.has(tKey)) continue;
    if (tKey) seenTeamKeys.add(tKey);
    unifiedMatches.push({
      id: cb.match_id,
      title: cb.title,
      competition: "Cricbuzz Live/Upcoming",
      source: "Cricbuzz",
      has_official_odds: false,
      status: cb.status === "LIVE" ? "LIVE" : "UPCOMING",
      start_time: "",
      score_summary: cb.raw_title,
      url: cb.url,
      markets: [],
    });
  }

  for (const em of schedule?.espn_matches || []) {
    const tKey = normalizeTeamKey(em.match_name || em.raw_title || "");
    if (tKey && seenTeamKeys.has(tKey)) continue;
    if (tKey) seenTeamKeys.add(tKey);
    unifiedMatches.push({
      id: em.match_id,
      title: em.match_name || em.raw_title,
      competition: "ESPNcricinfo",
      source: "ESPNcricinfo",
      has_official_odds: false,
      status: em.is_live ? "LIVE" : "UPCOMING",
      start_time: "",
      score_summary: em.raw_title,
      url: em.url,
      markets: [],
    });
  }

  const qLower = matchSearch.trim().toLowerCase();
  const filteredMatches = unifiedMatches.filter((m) => {
    if (filterMode === "OFFICIAL_ODDS" && !m.has_official_odds) return false;
    if (filterMode === "LIVE" && m.status !== "LIVE") return false;
    if (filterMode === "UPCOMING" && m.status !== "UPCOMING") return false;
    if (qLower) {
      const hay = `${m.title} ${m.competition} ${m.score_summary || ""} ${m.source}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const openMatchMarkets = async (m: UnifiedMatch) => {
    prevOddsRef.current = {};
    setMovedOdds({});
    setActiveMatch(m);
    setMatchBoardMeta(null);
    setMarketCat("All");
    setStakeMatchError("");
    if (m.markets.length > 0) {
      diffAndTrackOdds(m.markets);
    }

    if (m.source === "Stake Official" && m.tournament_id && m.match_id) {
      setLoadingMatchBets(true);
      try {
        const res = await apiGet<any>(
          `/api/stake/match-bets?tournament_id=${encodeURIComponent(m.tournament_id)}&match_id=${encodeURIComponent(m.match_id)}&live=true`
        );
        if (res.warning) {
          const minsOld = res.cached_age_seconds ? `${Math.round(res.cached_age_seconds / 60)}m old · ` : "";
          setStakeMatchError(`${minsOld}${res.warning}`);
        } else if (res.error && (!res.cards || res.cards.length === 0)) {
          setStakeMatchError(res.error);
        }
        const cards: MatchMarketCard[] = res.cards || [];
        if (cards.length > 0) {
          diffAndTrackOdds(cards);
          setActiveMatch({ ...m, status: res.is_live ? "LIVE" : m.status, url: res.stake_url || m.url, markets: cards });
          setLoadingMatchBets(false);
          return;
        }
      } catch (err: any) {
        setStakeMatchError(err.message);
      } finally {
        setLoadingMatchBets(false);
      }
    }

    if (m.markets.length === 0) {
      setLoadingMatchBets(true);
      try {
        const board = await apiPost<any>("/api/match-markets-board", {
          match_title: m.title,
          competition: m.competition,
          format: m.title.toLowerCase().includes("plunket") || m.title.toLowerCase().includes("test") ? "FC" : "T20",
          match_url: m.url || null,
        });
        setMatchBoardMeta(board);
        diffAndTrackOdds(board.markets || []);
        setActiveMatch({ ...m, markets: board.markets || [] });
      } finally {
        setLoadingMatchBets(false);
      }
    }
  };

  const clickSpecificBet = (market: MatchMarketCard, outcome: OutcomeBtn) => {
    if (!activeMatch) return;
    const betUrl = market.stake_bet_url || buildDirectStakeBetUrl(activeMatch, market.market_name);
    const payload = inferMarketPayload(activeMatch, market, outcome, betUrl);
    onOpenResearch({
      title: `${market.market_name} — ${outcome.label}`,
      officialOdd: outcome.odds,
      source: activeMatch.has_official_odds ? activeMatch.source : "Model Fair Pricing (No Bookie Odd Connected)",
      stakeBetUrl: betUrl,
      payload,
    });
  };

  // ============================================================================
  // LEVEL 2: INSIDE A MATCH — ALL REAL MARKETS + DIRECT STAKE BET LINKS
  // ============================================================================
  if (activeMatch) {
    const shownMarkets = activeMatch.markets.filter((m) => marketCat === "All" || m.category === marketCat);
    const matchDirectUrl = buildDirectStakeBetUrl(activeMatch, "");

    return (
      <div className="glass-card" style={{ padding: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <button className="obs-btn" style={{ padding: "7px 14px", fontSize: "13px" }} onClick={() => setActiveMatch(null)}>
              <ArrowLeft size={15} /> Back to All Matches
            </button>
            <a
              href={matchDirectUrl}
              target="_blank"
              rel="noreferrer"
              className="obs-btn"
              style={{ textDecoration: "none", fontSize: "12.5px", borderColor: "rgba(52,211,153,0.45)", color: "#6ee7b7" }}
            >
              <ExternalLink size={14} /> Open Match on {activeMatch.source === "Polymarket" ? "Polymarket" : "Stake.jp"}
            </a>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              className={`pill-tab ${autoRefresh ? "pill-tab-active" : ""}`}
              style={{ fontSize: "12px", padding: "6px 12px" }}
              onClick={() => setAutoRefresh(!autoRefresh)}
            >
              {autoRefresh && <span className="live-dot" />}
              <span>
                {autoRefresh
                  ? `Live Auto-Sync${lastMarketsSyncMs ? ` · ${Math.max(0, Math.round((nowMs - lastMarketsSyncMs) / 1000))}s ago` : ""}`
                  : "Live Sync Paused"}
              </span>
            </button>
            <button className="obs-btn" style={{ padding: "6px 11px", fontSize: "12px" }} onClick={() => refreshActiveMatchLive(true)}>
              <RefreshCw size={13} /> Sync Now
            </button>
            <span className={`badge-pill font-mono ${activeMatch.has_official_odds ? "badge-emerald" : "badge-amber"}`}>
              {activeMatch.has_official_odds ? <Award size={13} /> : <Calculator size={13} />}
              <span>
                {activeMatch.has_official_odds
                  ? `OFFICIAL ${activeMatch.source.toUpperCase()} MARKET ODDS`
                  : "CRICBUZZ LIVE INFO + MODEL FAIR PRICING"}
              </span>
            </span>
          </div>
        </div>

        <h2 className="font-display" style={{ margin: "0 0 6px", fontSize: "24px", fontWeight: 800, color: "#ffffff" }}>
          {activeMatch.title}
        </h2>
        <div style={{ fontSize: "13px", fontWeight: 600, color: "#d4d4d8", marginBottom: "14px" }}>
          {activeMatch.competition} · {matchBoardMeta?.custom_status || formatTimeCountdown(activeMatch.start_time, nowMs)}{" "}
          {matchBoardMeta?.venue ? `· ${matchBoardMeta.venue}` : ""}
        </div>

        {matchBoardMeta && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", marginBottom: "16px" }}>
            <div className="glass-card-tight" style={{ padding: "10px 12px", fontSize: "12.5px" }}>
              <div style={{ color: "#9ca3af", fontWeight: 700, fontSize: "11.5px" }}>Live Score / Status</div>
              <div className="font-mono" style={{ color: "#ffffff", fontWeight: 700, marginTop: "3px" }}>
                {matchBoardMeta.live_innings?.length
                  ? matchBoardMeta.live_innings.map((inn: any) => `${inn.team || "Inn"} ${inn.runs}/${inn.wickets} (${inn.overs})`).join(" | ")
                  : matchBoardMeta.custom_status || "Pre-Match"}
              </div>
            </div>
            <div className="glass-card-tight" style={{ padding: "10px 12px", fontSize: "12.5px" }}>
              <div style={{ color: "#9ca3af", fontWeight: 700, fontSize: "11.5px" }}>Live Ground Weather</div>
              <div className="font-mono" style={{ color: "#34d399", fontWeight: 700, marginTop: "3px" }}>
                {matchBoardMeta.weather?.available
                  ? `${matchBoardMeta.weather.temperature_c}°C · ${matchBoardMeta.weather.humidity_pct}% hum · Wind ${matchBoardMeta.weather.wind_speed_kmh} km/h`
                  : "Unavailable"}
              </div>
            </div>
            <div className="glass-card-tight" style={{ padding: "10px 12px", fontSize: "12.5px" }}>
              <div style={{ color: "#9ca3af", fontWeight: 700, fontSize: "11.5px" }}>Pitch Swing &amp; Dew</div>
              <div style={{ color: "#f4f4f5", fontWeight: 600, marginTop: "3px" }}>{matchBoardMeta.weather?.summary || "Standard"}</div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", marginBottom: "18px" }}>
          {["All", "Popular", "Innings", "Overs", "Players", "Specials"]
            .filter((c) => c === "All" || activeMatch.markets.some((m) => m.category === c))
            .map((cat) => (
              <button key={cat} className={`pill-tab ${marketCat === cat ? "pill-tab-active" : ""}`} onClick={() => setMarketCat(cat)}>
                {getCategoryIcon(cat)}
                <span>{cat}</span>
              </button>
            ))}
        </div>

        {loadingMatchBets && (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
            {[0, 1, 2].map((sk) => (
              <div key={sk} className="skeleton-box" style={{ height: "86px" }} />
            ))}
          </div>
        )}
        {stakeMatchError && (
          <div className="glass-card-tight" style={{ padding: "12px", color: "#fcd34d", fontSize: "13px", fontWeight: 600, marginBottom: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={15} /> {stakeMatchError}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {shownMarkets.map((mkt, i) => {
            const betUrl = mkt.stake_bet_url || buildDirectStakeBetUrl(activeMatch, mkt.market_name);
            return (
              <div
                key={i}
                className="glass-card-tight stagger-card"
                style={{ padding: "15px 18px", animationDelay: `${Math.min(i, 10) * 26}ms` }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "11px", gap: "10px", flexWrap: "wrap" }}>
                  <div>
                    <span style={{ fontSize: "15px", fontWeight: 700, color: "#ffffff" }}>{mkt.market_name}</span>
                    {mkt.source_label && <div style={{ fontSize: "12px", fontWeight: 600, color: "#9ca3af", marginTop: "2px" }}>{mkt.source_label}</div>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <a
                      href={betUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="badge-pill badge-white"
                      style={{ textDecoration: "none", fontSize: "11px" }}
                    >
                      <ExternalLink size={11} />
                      <span>Go to Bet on {activeMatch.source === "Polymarket" ? "Polymarket" : "Stake"}</span>
                    </a>
                    <span className="badge-pill badge-slate" style={{ fontSize: "11px" }}>
                      {getCategoryIcon(mkt.category)}
                      <span>{mkt.category}</span>
                    </span>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "10px" }}>
                  {mkt.outcomes.map((out, j) => {
                    const moveDir = movedOdds[`${mkt.market_name}::${out.label}`];
                    return (
                      <button
                        key={j}
                        className="odds-pill-btn"
                        style={
                          moveDir === "up"
                            ? { borderColor: "rgba(52,211,153,0.55)", background: "rgba(16,185,129,0.08)" }
                            : moveDir === "down"
                            ? { borderColor: "rgba(251,113,133,0.5)", background: "rgba(244,63,94,0.07)" }
                            : undefined
                        }
                        onClick={() => clickSpecificBet(mkt, out)}
                      >
                        <div style={{ textAlign: "left" }}>
                          <div style={{ fontWeight: 700, color: "#ffffff" }}>{out.label}</div>
                          {out.fair_prob !== undefined && (
                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#34d399", marginTop: "2px" }} className="font-mono">
                              Fair {(out.fair_prob * 100).toFixed(1)}% ({out.fair_odds?.toFixed(2)})
                            </div>
                          )}
                        </div>
                        {out.odds !== null ? (
                          <span
                            className="odds-value-chip"
                            style={
                              moveDir === "up"
                                ? { color: "#34d399" }
                                : moveDir === "down"
                                ? { color: "#fda4af" }
                                : undefined
                            }
                          >
                            {moveDir === "up" ? "▲ " : moveDir === "down" ? "▼ " : ""}
                            {out.odds.toFixed(2)}
                          </span>
                        ) : (
                          <span
                            className="font-mono"
                            style={{
                              color: "#34d399",
                              fontSize: "12.5px",
                              fontWeight: 700,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              flexShrink: 0,
                            }}
                          >
                            Analyze <ArrowRight size={13} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // LEVEL 1: LIVE & UPCOMING MATCHES + STAKE SEARCH
  // ============================================================================
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div className="glass-card" style={{ padding: "18px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
          <div>
            <div style={{ fontSize: "16px", fontWeight: 800, color: "#ffffff", display: "flex", alignItems: "center", gap: "8px" }}>
              <Search size={17} color="#34d399" /> Real-Time Match Search &amp; Official Stake Markets
            </div>
            <div style={{ fontSize: "13px", fontWeight: 500, color: "#d4d4d8", marginTop: "3px" }}>
              Official Stake &amp; Polymarket odds appear first. Click any bet inside to open Deep Research or jump straight to Stake.
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ position: "relative" }}>
              <Search size={15} color="#9ca3af" style={{ position: "absolute", left: "12px", top: "11px" }} />
              <input
                className="obs-input"
                style={{ paddingLeft: "36px", width: "265px" }}
                placeholder="Search any match (e.g. Stags, Otago)..."
                value={matchSearch}
                onChange={(e) => runStakeRealtimeSearch(e.target.value)}
              />
            </div>
            <a
              href={matchSearch.trim() ? `https://stake.jp/sports/search?query=${encodeURIComponent(matchSearch.trim())}` : "https://stake.jp/sports/cricket"}
              target="_blank"
              rel="noreferrer"
              className="obs-btn"
              style={{ textDecoration: "none", fontSize: "13px" }}
            >
              <ExternalLink size={14} /> Open on Stake.jp
            </a>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            paddingTop: "12px",
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div style={{ fontSize: "13px", fontWeight: 600, color: "#d4d4d8" }}>
            {searchingStake
              ? "Searching Stake real-time..."
              : stakeSearchResult
              ? `Matched ${stakeSearchResult.stake_tournaments?.length || 0} Stake tournaments`
              : "Pick an official Stake Cricket tournament:"}
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <select className="obs-input" style={{ width: "245px" }} value={selectedTournament} onChange={(e) => setSelectedTournament(e.target.value)}>
              {(stakeSearchResult?.stake_tournaments?.length ? stakeSearchResult.stake_tournaments : schedule?.stake_tournaments || [{ id: "plunket-shield", name: "Plunket Shield" }]).map((t: any) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <button className="obs-btn obs-btn-primary" onClick={() => fetchTournamentMatches(selectedTournament)}>
              <RefreshCw size={14} /> Load Stake Matches
            </button>
          </div>
        </div>

        {stakeMatchesData?.error && (!stakeMatchesData?.matches || stakeMatchesData.matches.length === 0) && (
          <div style={{ marginTop: "10px", fontSize: "12.5px", fontWeight: 600, color: "#fcd34d", display: "flex", alignItems: "center", gap: "6px" }}>
            <AlertTriangle size={14} />
            <span>{stakeMatchesData.error}</span>
          </div>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
          {(["ALL", "OFFICIAL_ODDS", "LIVE", "UPCOMING"] as const).map((mode) => (
            <button key={mode} className={`pill-tab ${filterMode === mode ? "pill-tab-active" : ""}`} onClick={() => setFilterMode(mode)}>
              {mode === "ALL" && <Layers size={14} />}
              {mode === "OFFICIAL_ODDS" && <Award size={14} color={filterMode === mode ? "#000000" : "#34d399"} />}
              {mode === "LIVE" && <span className="live-dot" />}
              {mode === "UPCOMING" && <CalendarClock size={14} />}
              <span>
                {mode === "ALL"
                  ? `All Matches (${unifiedMatches.length})`
                  : mode === "OFFICIAL_ODDS"
                  ? "Official Stake / Polymarket Odds"
                  : mode === "LIVE"
                  ? "Live Now"
                  : "Upcoming & Start Times"}
              </span>
            </button>
          ))}
        </div>

        <button
          className={`pill-tab ${autoRefresh ? "pill-tab-active" : ""}`}
          style={{ fontSize: "12.5px" }}
          onClick={() => setAutoRefresh(!autoRefresh)}
        >
          <Radio size={13} color={autoRefresh ? "#059669" : "#9ca3af"} />
          <span>{autoRefresh ? "Real-Time Sync ON" : "Auto-Refresh"}</span>
        </button>
      </div>

      {scheduleError && !schedule ? (
        <div
          className="glass-card"
          style={{
            padding: "24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            flexWrap: "wrap",
            borderColor: "rgba(251, 113, 133, 0.35)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <AlertTriangle size={18} color="#fb7185" />
            <div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#ffffff" }}>Could not load live schedule</div>
              <div style={{ fontSize: "12.5px", color: "#a1a1aa", marginTop: "2px" }}>{scheduleError}</div>
            </div>
          </div>
          <button className="obs-btn obs-btn-primary" onClick={loadSchedule}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : loadingSchedule && !schedule ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: "14px" }}>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="skeleton-box" style={{ height: "190px" }} />
          ))}
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="glass-card" style={{ padding: "28px", textAlign: "center", color: "#d4d4d8", fontSize: "14px", fontWeight: 600 }}>
          No matches matched <strong>"{matchSearch}"</strong>.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: "14px", alignItems: "stretch" }}>
          {filteredMatches.map((m, idx) => (
            <div
              key={m.id}
              className="glass-card glass-clickable stagger-card"
              style={{
                padding: "16px 18px",
                display: "flex",
                flexDirection: "column",
                height: "100%",
                gap: "10px",
                animationDelay: `${Math.min(idx, 12) * 28}ms`,
              }}
              onClick={() => openMatchMarkets(m)}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", gap: "8px" }}>
                  <span className={`badge-pill ${m.has_official_odds ? "badge-emerald" : "badge-white"}`}>
                    {m.has_official_odds ? <Award size={12} /> : <Radio size={12} />}
                    <span>{m.source}</span>
                  </span>

                  <span className={`badge-pill font-mono ${m.status === "LIVE" ? "badge-emerald" : "badge-slate"}`}>
                    {m.status === "LIVE" ? (
                      <>
                        <span className="live-dot" />
                        <span>LIVE</span>
                      </>
                    ) : (
                      <>
                        <CalendarClock size={12} />
                        <span>UPCOMING</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="font-display" style={{ fontSize: "16px", fontWeight: 800, color: "#ffffff", marginBottom: "4px", lineHeight: 1.3 }}>
                  {m.title}
                </div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#71717a" }}>
                  {m.competition} · {formatTimeCountdown(m.start_time, nowMs)}
                </div>
              </div>

              <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
                {m.score_summary && (
                  <div className="glass-card-tight" style={{ padding: "9px 11px", fontSize: "12.5px", fontWeight: 600, color: "#f4f4f5" }}>
                    {m.score_summary}
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12.5px", fontWeight: 700, color: "#d4d4d8", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: m.has_official_odds ? "#34d399" : "#a1a1aa" }}>
                    {m.has_official_odds
                      ? m.markets.length > 0
                        ? `${m.markets.length} official markets`
                        : "View official markets & props"
                      : "View live squads & Fair Value"}
                    <ArrowRight size={13} />
                  </span>
                  {m.url && (
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="obs-btn"
                      style={{
                        textDecoration: "none",
                        fontSize: "11px",
                        padding: "4px 10px",
                        background: "#13151c",
                        borderColor: "rgba(255,255,255,0.2)",
                      }}
                    >
                      <ExternalLink size={11} />
                      <span>{m.source.includes("Stake") ? "Go to Stake" : m.source === "Polymarket" ? "Polymarket" : "Live"}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
