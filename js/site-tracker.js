/**
 * InnerSparx 轻量全站活动埋点（零第三方依赖，仅 INSERT-only 写入 Supabase）
 * 自动记录：页面访问、站外跳转（含公益导航页出站去向）、站内关键点击；
 * 并暴露 window.InnerSparxTrack 供量表页上报打开、提交与报告导出事件。
 */
(function () {
  "use strict";

  const SUPABASE_URL = "https://vxnfgvgbldbavgtdkbwr.supabase.co";
  const SUPABASE_KEY = "sb_publishable_pAXXAcumSOXlakHjXlzHtw_XTy92maI";
  const ENDPOINT = SUPABASE_URL + "/rest/v1/site_events";

  function isLocalPreview() {
    try {
      const params = new URLSearchParams(location.search || "");
      if (params.get("track_local") === "1") return false;
      const host = (location.hostname || "").toLowerCase();
      return (
        location.protocol === "file:" ||
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "::1" ||
        host === ""
      );
    } catch (_) {
      return false;
    }
  }

  if (isLocalPreview()) {
    window.InnerSparxTrack = function () {};
    return;
  }

  function randomId(prefix) {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let out = prefix + "_";
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint8Array(8);
      window.crypto.getRandomValues(buf);
      for (let i = 0; i < buf.length; i++) out += chars[buf[i] % chars.length];
    } else {
      for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function getOrCreateStorageId(storage, key, prefix) {
    try {
      let id = storage.getItem(key);
      if (!id) {
        id = randomId(prefix);
        storage.setItem(key, id);
      }
      return id.slice(0, 64);
    } catch (_) {
      return randomId(prefix);
    }
  }

  function formatBeijingTime(date) {
    const bj = new Date((date || new Date()).getTime() + 8 * 3600 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return (
      bj.getUTCFullYear() + "-" + pad(bj.getUTCMonth() + 1) + "-" + pad(bj.getUTCDate()) + " " +
      pad(bj.getUTCHours()) + ":" + pad(bj.getUTCMinutes()) + ":" + pad(bj.getUTCSeconds())
    );
  }

  function detectDevice() {
    const ua = navigator.userAgent || "";
    if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return "Tablet";
    if (/Mobi|Android|iPhone|iPod/i.test(ua)) return "Mobile";
    return "Desktop";
  }

  function currentPagePath() {
    const p = (location.pathname || "/") + (location.search || "");
    return p.slice(0, 512);
  }

  const visitorId = getOrCreateStorageId(window.localStorage, "isx_vid", "v");
  const sessionId = getOrCreateStorageId(window.sessionStorage, "isx_sid", "s");
  const deviceType = detectDevice();

  function sendEvent(eventType, opts) {
    try {
      const o = opts || {};
      const payload = {
        event_time: formatBeijingTime(new Date()),
        event_type: eventType,
        visitor_id: visitorId,
        session_id: sessionId,
        page_path: (o.page_path || currentPagePath()).slice(0, 512),
        page_title: String(o.page_title || document.title || "").trim().slice(0, 200),
        target_url: o.target_url ? String(o.target_url).slice(0, 1000) : null,
        target_text: o.target_text ? String(o.target_text).replace(/\s+/g, " ").trim().slice(0, 160) : null,
        referrer: o.referrer !== undefined ? o.referrer : (document.referrer ? document.referrer.slice(0, 500) : null),
        device_type: deviceType,
        meta: o.meta && typeof o.meta === "object" ? o.meta : {},
      };

      fetch(ENDPOINT, {
        method: "POST",
        keepalive: true,
        headers: {
          apikey: SUPABASE_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(payload),
      }).catch(function () {});
    } catch (_) {
      // 静默忽略，不影响主站任何交互
    }
  }

  window.InnerSparxTrack = sendEvent;

  // 1. 页面访问埋点
  sendEvent("pageview", {
    meta: {
      lang: navigator.language || "",
      screen: (window.screen ? window.screen.width + "x" + window.screen.height : ""),
    },
  });

  // 2. 全局链接点击埋点（外链出站 + 站内导航）
  document.addEventListener(
    "click",
    function (ev) {
      const a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!a) return;
      const rawHref = (a.getAttribute("href") || "").trim();
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;

      let resolved;
      try {
        resolved = new URL(a.href, location.href);
      } catch (_) {
        return;
      }

      const label = (a.getAttribute("data-track-label") || a.textContent || a.getAttribute("aria-label") || "").trim();
      const isExternal =
        (resolved.protocol === "http:" || resolved.protocol === "https:") &&
        resolved.host !== location.host;

      if (isExternal) {
        sendEvent("outbound_click", {
          target_url: resolved.href,
          target_text: label || resolved.host,
          meta: { target_host: resolved.host },
        });
      } else if (resolved.protocol === "mailto:" || resolved.protocol === "tel:") {
        sendEvent("outbound_click", {
          target_url: resolved.href,
          target_text: label || resolved.href,
          meta: { protocol: resolved.protocol },
        });
      } else if (resolved.pathname !== location.pathname || resolved.search !== location.search) {
        sendEvent("nav_click", {
          target_url: resolved.pathname + resolved.search,
          target_text: label || resolved.pathname,
        });
      }
    },
    true
  );
})();
