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
  bottom_banner_desktop_html: string;
  bottom_banner_mobile_html: string;
  smartlink_url: string;
  smartlink_label: string;
  custom_floating_html: string;
  ads_txt_content: string;
  admin_protected?: boolean;
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 767px)").matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = (ev: MediaQueryListEvent) => setIsMobile(ev.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}

function appendExecutableHtml(container: HTMLElement, rawHtml: string): void {
  container.innerHTML = "";
  const tpl = document.createElement("template");
  tpl.innerHTML = rawHtml;
  const nodes = Array.from(tpl.content.childNodes);

  for (const node of nodes) {
    if (node.nodeName.toLowerCase() === "script") {
      const oldScript = node as HTMLScriptElement;
      const fresh = document.createElement("script");
      for (const attr of Array.from(oldScript.attributes)) {
        fresh.setAttribute(attr.name, attr.value);
      }
      if (oldScript.textContent) {
        fresh.textContent = oldScript.textContent;
      }
      container.appendChild(fresh);
    } else {
      const clone = node.cloneNode(true) as HTMLElement;
      container.appendChild(clone);
      if (clone.querySelectorAll) {
        for (const innerScript of Array.from(clone.querySelectorAll("script"))) {
          const fresh = document.createElement("script");
          for (const attr of Array.from(innerScript.attributes)) {
            fresh.setAttribute(attr.name, attr.value);
          }
          if (innerScript.textContent) {
            fresh.textContent = innerScript.textContent;
          }
          innerScript.parentNode?.replaceChild(fresh, innerScript);
        }
      }
    }
  }

  if (rawHtml.includes("adsbygoogle")) {
    try {
      const w = window as any;
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // AdSense script not loaded yet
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
  const injectedGlobalRef = useRef<string>("");
  const injectedCustomRef = useRef<string>("");

  useEffect(() => {
    if (!ads?.enabled) return;
    const combined = (ads.global_scripts_html || "").trim();
    if (!combined || injectedGlobalRef.current === combined) return;
    injectedGlobalRef.current = combined;

    const host = document.createElement("div");
    host.setAttribute("data-sportdata-global-ads", "1");
    document.body.appendChild(host);
    appendExecutableHtml(host, combined);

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
    appendExecutableHtml(host, custom);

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
}> = ({
  enabled = true,
  desktopHtml = "",
  mobileHtml = "",
  fallbackWidth = 728,
  fallbackHeight = 90,
  label = "Sponsored",
  compact = false,
}) => {
  const isMobile = useIsMobile();
  const inlineRef = useRef<HTMLDivElement | null>(null);

  const activeHtml = useMemo(() => {
    if (!enabled) return "";
    const d = (desktopHtml || "").trim();
    const m = (mobileHtml || "").trim();
    return (isMobile ? m || d : d || m).trim();
  }, [enabled, desktopHtml, mobileHtml, isMobile]);

  const useIsolatedFrame = useMemo(() => {
    if (!activeHtml) return false;
    return /\batOptions\b|document\.write|<iframe\b/i.test(activeHtml);
  }, [activeHtml]);

  const dims = useMemo(
    () => detectBannerSize(activeHtml, isMobile ? Math.min(fallbackWidth, 320) : fallbackWidth, fallbackHeight),
    [activeHtml, isMobile, fallbackWidth, fallbackHeight]
  );

  useEffect(() => {
    if (!activeHtml || useIsolatedFrame || !inlineRef.current) return;
    appendExecutableHtml(inlineRef.current, activeHtml);
    return () => {
      if (inlineRef.current) inlineRef.current.innerHTML = "";
    };
  }, [activeHtml, useIsolatedFrame]);

  if (!activeHtml) return null;

  const srcDoc = `<!doctype html><html><head><meta charset="utf-8"/><style>html,body{margin:0;padding:0;background:transparent;display:flex;justify-content:center;align-items:center;overflow:hidden;}</style></head><body>${activeHtml}</body></html>`;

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
      {useIsolatedFrame ? (
        <div style={{ width: "100%", display: "flex", justifyContent: "center", overflowX: "auto" }}>
          <iframe
            title={`ad-unit-${dims.width}x${dims.height}`}
            srcDoc={srcDoc}
            style={{
              width: `${dims.width}px`,
              maxWidth: "100%",
              height: `${dims.height}px`,
              border: "none",
              background: "transparent",
              display: "block",
            }}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-forms"
            loading="lazy"
          />
        </div>
      ) : (
        <div
          ref={inlineRef}
          style={{
            width: "100%",
            minHeight: `${Math.min(dims.height, 120)}px`,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        />
      )}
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
