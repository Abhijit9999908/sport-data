import React, { useState } from "react";

export const CandlestickMicro: React.FC = () => {
  const bars = [
    { x: 6, y: 14, h: 16, wY: 8, wH: 28 },
    { x: 18, y: 10, h: 20, wY: 4, wH: 32 },
    { x: 30, y: 18, h: 12, wY: 12, wH: 24 },
    { x: 42, y: 8, h: 22, wY: 3, wH: 34 },
  ];
  return (
    <svg width="56" height="40" viewBox="0 0 56 40" className="opacity-90">
      {bars.map((b, i) => (
        <g key={i}>
          <line x1={b.x + 3} y1={b.wY} x2={b.x + 3} y2={b.wY + b.wH} stroke="rgba(255,255,255,0.28)" strokeWidth="1.7" />
          <rect
            x={b.x}
            y={b.y}
            width="6"
            height={b.h}
            rx="3"
            fill={i === 1 || i === 3 ? "url(#amoledGrad)" : "rgba(255,255,255,0.28)"}
          />
        </g>
      ))}
      <defs>
        <linearGradient id="amoledGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export const SparklineMicro: React.FC<{ color?: string }> = ({ color = "#34d399" }) => (
  <svg width="64" height="38" viewBox="0 0 64 38">
    <defs>
      <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity="0.32" />
        <stop offset="100%" stopColor={color} stopOpacity="0" />
      </linearGradient>
    </defs>
    <path
      d="M2 28 C12 27, 16 14, 26 20 C35 26, 41 11, 50 15 C56 17, 59 9, 62 7 L62 36 L2 36 Z"
      fill="url(#sparkFill)"
    />
    <path
      d="M2 28 C12 27, 16 14, 26 20 C35 26, 41 11, 50 15 C56 17, 59 9, 62 7"
      fill="none"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

export const EqualizerMicro: React.FC = () => {
  const heights = [10, 16, 26, 34, 22, 14, 28, 12];
  return (
    <svg width="58" height="38" viewBox="0 0 58 38">
      {heights.map((h, i) => (
        <rect
          key={i}
          x={i * 7 + 2}
          y={(38 - h) / 2}
          width="3.5"
          height={h}
          rx="1.75"
          fill={i === 3 ? "#fbbf24" : i === 2 || i === 4 ? "#ffffff" : "rgba(255,255,255,0.25)"}
        />
      ))}
    </svg>
  );
};

export const DotMatrixMicro: React.FC = () => {
  const dots: Array<{ r: number; c: number; active: boolean; bright?: boolean }> = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      const active = r + c >= 5;
      dots.push({ r, c, active, bright: r === 3 && c === 4 });
    }
  }
  return (
    <svg width="56" height="40" viewBox="0 0 56 40">
      {dots.map((d, i) => (
        <circle
          key={i}
          cx={d.c * 8 + 6}
          cy={d.r * 7 + 6}
          r={d.bright ? 3.2 : 2.2}
          fill={d.bright ? "#34d399" : d.active ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.16)"}
        />
      ))}
    </svg>
  );
};

export const RingGauge: React.FC<{ valuePct: number }> = ({ valuePct }) => {
  const r = 24;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(Math.max(valuePct, 0), 100);
  const dash = (clamped / 100) * c;
  return (
    <svg width="68" height="68" viewBox="0 0 64 64" style={{ flexShrink: 0 }}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="url(#ringGrad)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
        transform="rotate(-90 32 32)"
      />
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export const RealPolymarketBarChart: React.FC<{
  markets: Array<{ question: string; yes_prob: number; volume_24h: number; yes_decimal_odds: number }>;
}> = ({ markets }) => {
  if (!markets || markets.length === 0) {
    return (
      <div style={{ padding: "36px 12px", textAlign: "center", color: "#9ca3af", fontSize: "13.5px", fontWeight: 600 }}>
        No live Polymarket cricket markets returned right now.
      </div>
    );
  }
  const top = markets.slice(0, 6);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "11px", marginTop: "8px" }}>
      {top.map((m, i) => {
        const pct = Math.round(m.yes_prob * 1000) / 10;
        return (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", gap: "10px", fontWeight: 600 }}>
              <span style={{ color: "#ffffff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {m.question}
              </span>
              <span className="font-mono" style={{ color: "#34d399", fontWeight: 700, flexShrink: 0 }}>
                {pct}% ({m.yes_decimal_odds}x)
              </span>
            </div>
            <div style={{ height: "7px", borderRadius: "999px", background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.max(pct, 4)}%`,
                  height: "100%",
                  borderRadius: "999px",
                  background: "linear-gradient(90deg, #10b981, #ffffff)",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const RealReplayChart: React.FC<{
  steps: Array<{ over: number; score: string; model_win_prob: number }>;
}> = ({ steps }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!steps || steps.length < 2) {
    return null;
  }
  const w = 720;
  const h = 215;
  const padX = 42;
  const padY = 22;

  const getX = (i: number) => padX + (i / Math.max(steps.length - 1, 1)) * (w - padX * 2);
  const getY = (val: number) => padY + (1 - val) * (h - padY * 2);

  const coords = steps.map((s, i) => [getX(i), getY(s.model_win_prob)]);
  let d = `M ${coords[0][0]} ${coords[0][1]}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const [x0, y0] = coords[i];
    const [x1, y1] = coords[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
  }
  const area = `${d} L ${coords[coords.length - 1][0]} ${h - padY} L ${coords[0][0]} ${h - padY} Z`;
  const idx = hoverIdx !== null ? hoverIdx : steps.length - 1;
  const pt = steps[idx];

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto" }}>
        <defs>
          <linearGradient id="replayFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((v, i) => (
          <g key={i}>
            <line x1={padX} y1={getY(v)} x2={w - padX} y2={getY(v)} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 5" />
            <text x={4} y={getY(v) + 4} fill="#9ca3af" fontSize="11" fontWeight="600" fontFamily="JetBrains Mono">
              {Math.round(v * 100)}%
            </text>
          </g>
        ))}
        <path d={area} fill="url(#replayFill)" />
        <path d={d} fill="none" stroke="#ffffff" strokeWidth="2.5" />
        <circle cx={getX(idx)} cy={getY(pt.model_win_prob)} r="5" fill="#34d399" stroke="#ffffff" strokeWidth="2" />
        {steps.map((_, i) => (
          <rect
            key={i}
            x={getX(i) - 12}
            y={0}
            width={24}
            height={h}
            fill="transparent"
            style={{ cursor: "crosshair" }}
            onMouseEnter={() => setHoverIdx(i)}
          />
        ))}
      </svg>
      {pt && (
        <div
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "#ffffff",
            display: "flex",
            justifyContent: "space-between",
            padding: "8px 12px",
            background: "#0b0c10",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "10px",
          }}
        >
          <span>
            Over {pt.over} · Real Score: <strong className="font-mono">{pt.score}</strong>
          </span>
          <span className="font-mono" style={{ color: "#34d399", fontWeight: 700 }}>
            Model Win Chance: {(pt.model_win_prob * 100).toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  );
};

export const SurvivalCurveChart: React.FC<{
  curve: Array<{ runs: number; prob_at_least: number }>;
  line: number;
}> = ({ curve, line }) => {
  const w = 520;
  const h = 168;
  const padX = 34;
  const padY = 20;
  const maxRuns = Math.max(...curve.map((c) => c.runs), 100);
  const getX = (r: number) => padX + (r / maxRuns) * (w - padX * 2);
  const getY = (p: number) => padY + (1 - p) * (h - padY * 2);
  const d = curve.map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(pt.runs)} ${getY(pt.prob_at_least)}`).join(" ");
  const lineX = getX(Math.min(line, maxRuns));

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto" }}>
      <line x1={lineX} y1={padY} x2={lineX} y2={h - padY} stroke="#fbbf24" strokeDasharray="4 4" strokeWidth="1.8" />
      <path d={d} fill="none" stroke="#34d399" strokeWidth="2.8" />
      {curve.map((pt, i) => (
        <circle key={i} cx={getX(pt.runs)} cy={getY(pt.prob_at_least)} r="3.2" fill="#ffffff" stroke="#000000" strokeWidth="1.2" />
      ))}
      <text x={Math.min(lineX + 6, w - 95)} y={padY + 12} fill="#fcd34d" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono">
        Line {line}
      </text>
      <text x={padX} y={h - 2} fill="#9ca3af" fontSize="11" fontWeight="600">0 runs</text>
      <text x={w - padX - 52} y={h - 2} fill="#9ca3af" fontSize="11" fontWeight="600">100 runs</text>
    </svg>
  );
};
