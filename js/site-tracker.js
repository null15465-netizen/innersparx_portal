/**
 * InnerSparx 轻量全站安全访问日志与活动埋点（零第三方依赖，仅 INSERT-only 写入 Supabase）
 * 自动记录：页面访问、环境软硬件指纹、社媒来源、复制事件、停留时长与滚动深度、外链/站内点击；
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

  function getWebGLRenderer() {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) return "";
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const r = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        if (r) return String(r).trim().slice(0, 120);
      }
      const fallback = gl.getParameter(gl.RENDERER);
      return fallback ? String(fallback).trim().slice(0, 120) : "";
    } catch (_) {
      return "";
    }
  }

  function detectSourceApp(ref, ua) {
    const r = String(ref || "").toLowerCase();
    const u = String(ua || "").toLowerCase();
    if (/xhslink\.com|xiaohongshu\.com/.test(r) || /discover\/|xhs|xiaohongshu/.test(u)) return "小红书";
    if (/micromessenger/.test(u) || /weixin\.qq\.com|mp\.weixin\.qq\.com/.test(r)) return "微信";
    if (/weibo\.com|weibo\.cn/.test(r) || /\bweibo\b/.test(u)) return "微博";
    if (/douban\.com/.test(r) || /com\.douban/.test(u)) return "豆瓣";
    if (/zhihu\.com/.test(r) || /zhihuhybrid|osee2unifiedrelease/.test(u)) return "知乎";
    if (/tieba\.baidu\.com/.test(r) || /\btieba\b/.test(u)) return "百度贴吧";
    if (/bilibili\.com|b23\.tv/.test(r) || /biliapp/.test(u)) return "B站";
    if (/douyin\.com|iesdouyin\.com/.test(r) || /aweme|bytedancewebview/.test(u)) return "抖音";
    if (/\bqq\/|mqqbrowser/.test(u) || /qzone\.qq\.com|im\.qq\.com/.test(r)) return "QQ";
    if (/t\.co\/|twitter\.com|x\.com/.test(r)) return "X/Twitter";
    if (/google\./.test(r)) return "Google";
    if (/bing\.com/.test(r)) return "Bing";
    if (/baidu\.com/.test(r)) return "百度搜索";
    if (/sogou\.com|so\.com|duckduckgo\.com/.test(r)) return "搜索引擎";
    if (r) {
      try {
        const h = new URL(ref).host;
        if (h && h !== location.host) return "外站(" + h + ")";
      } catch (_) {}
    }
    return "";
  }

  function fnv1aHex(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i) & 0xff;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return (
      ((h1 >>> 0).toString(16).padStart(8, "0")) +
      ((h2 >>> 0).toString(16).padStart(8, "0")).slice(0, 4)
    );
  }

  function collectBaseEnv() {
    const ua = navigator.userAgent || "";
    const screenStr = window.screen ? (window.screen.width + "x" + window.screen.height) : "";
    const dpr = Number((window.devicePixelRatio || 1).toFixed(2));
    const vpStr = (window.innerWidth || 0) + "x" + (window.innerHeight || 0);
    const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : null;
    const mem = typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : null;
    const touch = typeof navigator.maxTouchPoints === "number" ? navigator.maxTouchPoints : 0;
    const lang = navigator.language || "";
    const langs = Array.isArray(navigator.languages) ? navigator.languages.slice(0, 4).join(",") : lang;
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (_) {}
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    const gpu = getWebGLRenderer();

    let net = "";
    try {
      const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c) {
        const parts = [];
        if (c.type && c.type !== "unknown") parts.push(c.type);
        if (c.effectiveType) parts.push(c.effectiveType);
        net = parts.join("/");
      }
    } catch (_) {}

    const sourceApp = detectSourceApp(document.referrer || "", ua);
    // 仅基于稳定硬件特征生成跨无痕/跨网络关联指纹（不含窗口大小与网络类型）
    const fpRaw = [
      screenStr, dpr, cores ?? "", mem ?? "", touch, tz, platform, gpu, lang
    ].join("|");
    const fp = "fp_" + fnv1aHex(fpRaw);

    return {
      lang: lang,
      langs: langs,
      tz: tz,
      screen: screenStr,
      dpr: dpr,
      vp: vpStr,
      cores: cores,
      mem: mem,
      touch: touch,
      platform: String(platform).slice(0, 40),
      gpu: gpu,
      net: net,
      source_app: sourceApp,
      fp: fp,
      model: "",
      os_ver: "",
    };
  }

  const visitorId = getOrCreateStorageId(window.localStorage, "isx_vid", "v");
  const sessionId = getOrCreateStorageId(window.sessionStorage, "isx_sid", "s");
  const deviceType = detectDevice();
  const baseEnv = collectBaseEnv();
  const pageEnterTs = Date.now();
  let maxScrollPct = 0;
  let leaveSent = false;
  let copyCount = 0;

  function computeScrollPct() {
    try {
      const doc = document.documentElement;
      const body = document.body;
      const scrollTop = window.pageYOffset || doc.scrollTop || (body ? body.scrollTop : 0) || 0;
      const viewH = window.innerHeight || doc.clientHeight || 0;
      const fullH = Math.max(doc.scrollHeight || 0, body ? body.scrollHeight || 0 : 0, 1);
      return Math.min(100, Math.max(0, Math.round(((scrollTop + viewH) / fullH) * 100)));
    } catch (_) {
      return 0;
    }
  }

  maxScrollPct = computeScrollPct();
  window.addEventListener(
    "scroll",
    function () {
      const p = computeScrollPct();
      if (p > maxScrollPct) maxScrollPct = p;
    },
    { passive: true }
  );

  function sendEvent(eventType, opts) {
    try {
      const o = opts || {};
      const mergedMeta = Object.assign(
        {
          fp: baseEnv.fp,
          source_app: baseEnv.source_app || undefined,
        },
        o.meta && typeof o.meta === "object" ? o.meta : {}
      );
      Object.keys(mergedMeta).forEach(function (k) {
        if (mergedMeta[k] === undefined || mergedMeta[k] === "") delete mergedMeta[k];
      });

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
        meta: mergedMeta,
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

  // 1. 页面访问埋点（尝试快速读取 UA-CH 机型与系统版本，最多等待 120ms 不阻塞）
  function sendPageview() {
    sendEvent("pageview", { meta: Object.assign({}, baseEnv) });
  }

  if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === "function") {
    let done = false;
    const timer = setTimeout(function () {
      if (!done) {
        done = true;
        sendPageview();
      }
    }, 120);
    navigator.userAgentData
      .getHighEntropyValues(["model", "platformVersion"])
      .then(function (hints) {
        if (hints) {
          if (hints.model) baseEnv.model = String(hints.model).slice(0, 60);
          if (hints.platformVersion) baseEnv.os_ver = String(hints.platformVersion).slice(0, 40);
        }
      })
      .catch(function () {})
      .finally(function () {
        if (!done) {
          done = true;
          clearTimeout(timer);
          sendPageview();
        }
      });
  } else {
    sendPageview();
  }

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

  // 3. 复制正文/邮箱行为捕获（防范搬运挂人）
  document.addEventListener("copy", function () {
    if (copyCount >= 8) return;
    let selected = "";
    try {
      selected = String(window.getSelection ? window.getSelection() : "").replace(/\s+/g, " ").trim();
    } catch (_) {}
    if (!selected) return;
    copyCount += 1;
    const hasEmail = /@|gmail\.com|null15465/i.test(selected);
    sendEvent("copy_text", {
      target_text: selected.slice(0, 160),
      meta: {
        copy_len: selected.length,
        copied_email: hasEmail,
      },
    });
  });

  // 4. 页面离开时上报停留时长与最大阅读深度
  function sendLeaveOnce() {
    if (leaveSent) return;
    const dwellSec = Math.round((Date.now() - pageEnterTs) / 1000);
    if (dwellSec < 2) return;
    leaveSent = true;
    sendEvent("page_leave", {
      meta: {
        dwell_sec: dwellSec,
        scroll_pct: maxScrollPct,
      },
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") sendLeaveOnce();
  });
  window.addEventListener("pagehide", sendLeaveOnce);
})();
