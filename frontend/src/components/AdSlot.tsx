import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";

export interface AdUnitsConfig {
  enabled: boolean;
  head_verification_html: string;
  global_scripts_html: string;
  top_banner_desktop_html: string;
  top_banner_mobile_html: string;
  sidebar_banner_html: string;
  in_feed_native_html: string;
  mid_content_banner_html: string;
  mid_content_secondary_html?: string;
  bottom_banner_desktop_html: string;
  bottom_banner_mobile_html: string;
  smartlink_url: string;
  smartlink_label: string;
  custom_floating_html: string;
  ads_txt_content: string;
  admin_protected?: boolean;
}

// Global promise queue prevents `window.atOptions` collisions across multiple concurrent banner slots
let adExecutionQueue: Promise<void> = Promise.resolve();

function enqueueAdTask(task: () => Promise<void>): void {
  adExecutionQueue = adExecutionQueue
    .catch(() => {})
    .then(() => task())
    .catch(() => {});
}

function useBelowWidth(maxWidthPx: number): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(`(max-width: ${maxWidthPx}px)`).matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${maxWidthPx}px)`);
    const onChange = (ev: MediaQueryListEvent) => setMatches(ev.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [maxWidthPx]);

  return matches;
}

function useIsMobile(): boolean {
  return useBelowWidth(767);
}

function loadScriptSequentially(parent: HTMLElement, oldScript: HTMLScriptElement): Promise<void> {
  return new Promise((resolve) => {
    const fresh = document.createElement("script");
    for (const attr of Array.from(oldScript.attributes)) {
      fresh.setAttribute(attr.name, attr.value);
    }
    if (oldScript.textContent) {
      fresh.textContent = oldScript.textContent;
    }

    if (fresh.src) {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      fresh.onload = done;
      fresh.onerror = done;
      setTimeout(done, 1500);
      parent.appendChild(fresh);
    } else {
      parent.appendChild(fresh);
      resolve();
    }
  });
}

function hasScriptWithSrc(src: string): boolean {
  return Array.from(document.querySelectorAll("script[src]")).some((el) => el.getAttribute("src") === src);
}

async function mountExecutableHtml(
  container: HTMLElement,
  rawHtml: string,
  skipExistingSrc = false
): Promise<void> {
  container.innerHTML = "";
  const tpl = document.createElement("template");
  tpl.innerHTML = rawHtml;
  const nodes = Array.from(tpl.content.childNodes);

  const scripts: HTMLScriptElement[] = [];

  // Mount DOM containers (like Native Banner's <div id="container-...">) FIRST so scripts always find them
  for (const node of nodes) {
    if (node.nodeName.toLowerCase() === "script") {
      scripts.push(node as HTMLScriptElement);
    } else {
      const clone = node.cloneNode(true) as HTMLElement;
      if (clone.querySelectorAll) {
        for (const innerScript of Array.from(clone.querySelectorAll("script"))) {
          scripts.push(innerScript);
          innerScript.remove();
        }
      }
      container.appendChild(clone);
    }
  }

  for (const sc of scripts) {
    const src = sc.getAttribute("src");
    if (skipExistingSrc && src && hasScriptWithSrc(src)) {
      continue;
    }
    await loadScriptSequentially(container, sc);
  }

  if (rawHtml.includes("adsbygoogle")) {
    try {
      const w = window as any;
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // AdSense script not ready yet
    }
  }
}

function detectBannerSize(html: string, fallbackW: number, fallbackH: number): { width: number; height: number } {
  const wMatch = html.match(/['"]?width['"]?\s*[:=]\s*(\d+)/i);
  const hMatch = html.match(/['"]?height['"]?\s*[:=]\s*(\d+)/i);
  return {
    width: wMatch ? Math.min(Math.max(Number(wMatch[1]), 120), 1200) : fallbackW,
    height: hMatch ? Math.min(Math.max(Number(hMatch[1]), 40), 900) : fallbackH,
  };
}

export const GlobalAdScriptsInjector: React.FC<{ ads?: AdUnitsConfig | null }> = ({ ads }) => {
  const injectedHeadRef = useRef<string>("");
  const injectedGlobalRef = useRef<string>("");
  const injectedCustomRef = useRef<string>("");

  useEffect(() => {
    if (!ads?.enabled) return;
    const headHtml = (ads.head_verification_html || "").trim();
    if (!headHtml || injectedHeadRef.current === headHtml) return;
    injectedHeadRef.current = headHtml;

    const host = document.createElement("div");
    host.setAttribute("data-sportdata-head-ads", "1");
    document.head.appendChild(host);
    if (/\batOptions\b/i.test(headHtml)) {
      enqueueAdTask(() => mountExecutableHtml(host, headHtml, true));
    } else {
      mountExecutableHtml(host, headHtml, true).catch(() => {});
    }

    return () => {
      host.remove();
      injectedHeadRef.current = "";
    };
  }, [ads?.enabled, ads?.head_verification_html]);

  useEffect(() => {
    if (!ads?.enabled) return;
    const combined = (ads.global_scripts_html || "").trim();
    if (!combined || injectedGlobalRef.current === combined) return;
    injectedGlobalRef.current = combined;

    const host = document.createElement("div");
    host.setAttribute("data-sportdata-global-ads", "1");
    document.body.appendChild(host);
    if (/\batOptions\b/i.test(combined)) {
      enqueueAdTask(() => mountExecutableHtml(host, combined, true));
    } else {
      mountExecutableHtml(host, combined, true).catch(() => {});
    }

    return () => {
      host.remove();
      injectedGlobalRef.current = "";
    };
  }, [ads?.enabled, ads?.global_scripts_html]);

  useEffect(() => {
    if (!ads?.enabled) return;
    const custom = (ads.custom_floating_html || "").trim();
    if (!custom || injectedCustomRef.current === custom) return;
    injectedCustomRef.current = custom;

    const host = document.createElement("div");
    host.setAttribute("data-sportdata-custom-ads", "1");
    document.body.appendChild(host);
    enqueueAdTask(() => mountExecutableHtml(host, custom, true));

    return () => {
      host.remove();
      injectedCustomRef.current = "";
    };
  }, [ads?.enabled, ads?.custom_floating_html]);

  return null;
};

export const AdSlot: React.FC<{
  enabled?: boolean;
  desktopHtml?: string;
  mobileHtml?: string;
  fallbackWidth?: number;
  fallbackHeight?: number;
  label?: string;
  compact?: boolean;
  hideBelowPx?: number;
}> = ({
  enabled = true,
  desktopHtml = "",
  mobileHtml = "",
  fallbackWidth = 728,
  fallbackHeight = 90,
  label = "Sponsored",
  compact = false,
  hideBelowPx,
}) => {
  const isMobile = useIsMobile();
  const isHiddenNarrow = useBelowWidth(hideBelowPx ?? -1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeHtml = useMemo(() => {
    if (!enabled || (hideBelowPx !== undefined && isHiddenNarrow)) return "";
    const d = (desktopHtml || "").trim();
    const m = (mobileHtml || "").trim();
    return (isMobile ? m || d : d || m).trim();
  }, [enabled, desktopHtml, mobileHtml, isMobile, hideBelowPx, isHiddenNarrow]);

  const dims = useMemo(
    () => detectBannerSize(activeHtml, isMobile ? Math.min(fallbackWidth, 320) : fallbackWidth, fallbackHeight),
    [activeHtml, isMobile, fallbackWidth, fallbackHeight]
  );

  useEffect(() => {
    if (!activeHtml || !containerRef.current) return;
    const el = containerRef.current;
    let cancelled = false;
    const usesAtOptions = /\batOptions\b/i.test(activeHtml);
    if (usesAtOptions) {
      enqueueAdTask(async () => {
        if (cancelled) return;
        await mountExecutableHtml(el, activeHtml, false);
      });
    } else {
      mountExecutableHtml(el, activeHtml, false).catch(() => {});
    }
    return () => {
      cancelled = true;
      el.innerHTML = "";
    };
  }, [activeHtml]);

  if (!activeHtml) return null;

  return (
    <div
      className="glass-card-tight"
      style={{
        padding: compact ? "8px 10px" : "10px 14px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        overflow: "hidden",
        width: "100%",
      }}
    >
      <div
        style={{
          alignSelf: "flex-start",
          fontSize: "10px",
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#52525b",
        }}
      >
        {label}
      </div>
      <div
        ref={containerRef}
        style={{
          width: "100%",
          minHeight: `${Math.min(dims.height, 250)}px`,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          flexWrap: "wrap",
          overflowX: "auto",
        }}
      />
    </div>
  );
};

export const SmartlinkBar: React.FC<{ enabled?: boolean; url?: string; label?: string }> = ({
  enabled = true,
  url = "",
  label = "",
}) => {
  const cleanUrl = (url || "").trim();
  if (!enabled || !cleanUrl) return null;
  return (
    <a
      href={cleanUrl}
      target="_blank"
      rel="noreferrer noopener sponsored"
      className="glass-card glass-clickable"
      style={{
        padding: "12px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        textDecoration: "none",
        borderColor: "rgba(52, 211, 153, 0.3)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
        <Sparkles size={15} color="#34d399" />
        <span style={{ fontSize: "13px", fontWeight: 700, color: "#f4f4f5" }}>
          {(label || "").trim() || "Featured Partner Offer & Live Sports Promotions"}
        </span>
      </div>
      <span
        className="badge-pill badge-emerald"
        style={{ fontSize: "11.5px", display: "inline-flex", alignItems: "center", gap: "5px", flexShrink: 0 }}
      >
        <span>Open</span>
        <ExternalLink size={12} />
      </span>
    </a>
  );
};
