/**
 * InnerSparx 个人工作站统一壳层脚本（零外部依赖）
 * 统一管理：顶栏、深浅双主题切换、左侧固定目录栏（5 大主题 + 页面详情）、折叠与移动端抽屉、滚动高亮。
 */
(function () {
  "use strict";

  var THEME_KEY = "isx_theme";
  var SIDEBAR_KEY = "isx_sidebar";
  var MOBILE_BP = 860;

  var THEMES = [
    {
      id: "resources",
      match: ["resources"],
      label: "end gender apartheid 阿富汗妇女权益维护专站",
      href: "resources.html",
      afghan: true,
    },
    {
      id: "articles",
      match: ["articles"],
      label: "BrumalSpark防侵犯专栏",
      href: "articles.html",
      afghan: false,
    },
    {
      id: "scales",
      match: ["scales", "scale"],
      label: "心理测量平台",
      href: "scales.html",
      afghan: false,
    },
    {
      id: "horizons",
      match: ["horizons"],
      label: "Proximal Horizons 近界地平线科普专栏",
      href: "horizons.html",
      afghan: false,
    },
    {
      id: "manuals",
      match: ["manuals"],
      label: "临床精神障碍诊疗手册收录",
      href: "manuals.html",
      afghan: false,
    },
  ];

  function isMobile() {
    return window.innerWidth <= MOBILE_BP;
  }

  function getRootPrefix() {
    var r = document.body && document.body.dataset ? document.body.dataset.root : "";
    return r || "";
  }

  function getCurrentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function applyTheme(theme) {
    var next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch (_) {
      // ignore storage failure in private mode
    }
    var btn = document.getElementById("wsThemeBtn");
    if (btn) {
      btn.textContent = next === "dark" ? "浅色主题" : "深墨绿主题";
      btn.setAttribute("aria-label", next === "dark" ? "切换为浅色主题" : "切换为深墨绿主题");
    }
  }

  function setDesktopCollapsed(collapsed) {
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    try {
      window.localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "open");
    } catch (_) {
      // ignore
    }
    syncSidebarAria();
  }

  function setMobileOpen(open, restoreFocus) {
    document.body.classList.toggle("sidebar-open", open);
    syncSidebarAria();
    if (open) {
      var firstLink = document.querySelector("#wsSidebar a");
      if (firstLink) firstLink.focus();
    } else if (restoreFocus) {
      var btn = document.getElementById("wsSidebarBtn");
      if (btn) btn.focus();
    }
  }

  function syncSidebarAria() {
    var btn = document.getElementById("wsSidebarBtn");
    if (!btn) return;
    var expanded = isMobile()
      ? document.body.classList.contains("sidebar-open")
      : !(
          document.documentElement.classList.contains("sidebar-collapsed") ||
          document.body.classList.contains("sidebar-collapsed")
        );
    btn.setAttribute("aria-expanded", expanded ? "true" : "false");
  }

  function createHamburgerSvg() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("aria-hidden", "true");
    [4, 8, 12].forEach(function (y) {
      var line = document.createElementNS(ns, "line");
      line.setAttribute("x1", "2");
      line.setAttribute("y1", String(y));
      line.setAttribute("x2", "14");
      line.setAttribute("y2", String(y));
      svg.appendChild(line);
    });
    return svg;
  }

  function buildTopbar(root, crumbText, extraHref, extraLabel) {
    var header = document.getElementById("wsTopbar");
    if (!header) {
      header = document.createElement("header");
      header.id = "wsTopbar";
      header.className = "topbar";
      document.body.insertBefore(header, document.body.firstChild);
    }
    header.textContent = "";

    var left = document.createElement("div");
    left.className = "topbar-left";

    var toggleBtn = document.createElement("button");
    toggleBtn.id = "wsSidebarBtn";
    toggleBtn.type = "button";
    toggleBtn.className = "icon-btn";
    toggleBtn.title = "折叠 / 展开左侧目录栏";
    toggleBtn.setAttribute("aria-label", "折叠或展开左侧目录栏");
    toggleBtn.setAttribute("aria-controls", "wsSidebar");
    toggleBtn.appendChild(createHamburgerSvg());
    toggleBtn.addEventListener("click", function () {
      if (isMobile()) {
        setMobileOpen(!document.body.classList.contains("sidebar-open"), false);
      } else {
        var isCollapsed =
          document.documentElement.classList.contains("sidebar-collapsed") ||
          document.body.classList.contains("sidebar-collapsed");
        setDesktopCollapsed(!isCollapsed);
      }
    });
    left.appendChild(toggleBtn);

    var brand = document.createElement("a");
    brand.className = "brand-cell";
    brand.href = root + "index.html";
    brand.textContent = "InnerSparx";
    left.appendChild(brand);

    var crumb = document.createElement("div");
    crumb.id = "wsBreadcrumb";
    crumb.className = "breadcrumb";
    renderBreadcrumbContent(crumb, root, crumbText);
    left.appendChild(crumb);

    var right = document.createElement("div");
    right.className = "topbar-right";

    if (extraHref && extraLabel) {
      var extLink = document.createElement("a");
      extLink.className = "topbar-action";
      extLink.href = extraHref;
      extLink.textContent = extraLabel;
      right.appendChild(extLink);
    }

    var themeBtn = document.createElement("button");
    themeBtn.id = "wsThemeBtn";
    themeBtn.type = "button";
    themeBtn.className = "topbar-action";
    themeBtn.addEventListener("click", function () {
      applyTheme(getCurrentTheme() === "dark" ? "light" : "dark");
    });
    right.appendChild(themeBtn);

    header.appendChild(left);
    header.appendChild(right);
    applyTheme(getCurrentTheme());
  }

  var CRUMB_HREF_MAP = {
    "end gender apartheid 阿富汗妇女权益维护专站": "resources.html",
    "BrumalSpark防侵犯专栏": "articles.html",
    "心理测量平台": "scales.html",
    "Proximal Horizons 近界地平线科普专栏": "horizons.html",
    "临床精神障碍诊疗手册收录": "manuals.html",
  };

  function renderBreadcrumbContent(crumbEl, root, crumbText) {
    if (!crumbEl) return;
    crumbEl.textContent = "";
    if (!crumbText) return;

    var parts = String(crumbText)
      .split(" / ")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    parts.forEach(function (part, idx) {
      if (idx > 0) {
        var sep = document.createElement("span");
        sep.className = "breadcrumb-sep";
        sep.textContent = "/";
        crumbEl.appendChild(sep);
      }

      var isLast = idx === parts.length - 1;
      var mappedHref = !isLast ? CRUMB_HREF_MAP[part] : "";
      if (mappedHref) {
        var link = document.createElement("a");
        link.className = "breadcrumb-link";
        link.href = root + mappedHref;
        link.textContent = part;
        crumbEl.appendChild(link);
      } else {
        var span = document.createElement("span");
        if (isLast) {
          span.className = "breadcrumb-current";
        }
        span.textContent = part;
        crumbEl.appendChild(span);
      }
    });
  }

  function buildSidebar(root, pageId) {
    var aside = document.getElementById("wsSidebar");
    if (!aside) {
      aside = document.createElement("aside");
      aside.id = "wsSidebar";
      aside.className = "sidebar";
      var topbar = document.getElementById("wsTopbar");
      if (topbar && topbar.nextSibling) {
        document.body.insertBefore(aside, topbar.nextSibling);
      } else {
        document.body.appendChild(aside);
      }
    }
    aside.setAttribute("aria-label", "主导航");
    aside.textContent = "";

    // 上半区：InnerSparx（父级突出标题） + 5 大主题（子级较小字号）
    var navGroup = document.createElement("nav");
    navGroup.className = "nav-group";
    navGroup.setAttribute("aria-label", "主题目录");

    var homeHead = document.createElement("a");
    homeHead.className = "sidebar-parent-heading" + (pageId === "home" ? " active" : "");
    homeHead.href = root + "index.html";
    homeHead.textContent = "InnerSparx";
    if (pageId === "home") {
      homeHead.setAttribute("aria-current", "page");
    }
    navGroup.appendChild(homeHead);

    var navList = document.createElement("div");
    navList.className = "nav-list";

    THEMES.forEach(function (item) {
      var a = document.createElement("a");
      var isActive = item.match.indexOf(pageId) !== -1;
      var cls = "nav-item";
      if (item.afghan) cls += " nav-item--afghan";
      if (isActive) cls += " active";
      a.className = cls;
      a.href = root + item.href;
      if (isActive) a.setAttribute("aria-current", "page");

      var dot = document.createElement("span");
      dot.className = "nav-dot";
      dot.setAttribute("aria-hidden", "true");

      var txt = document.createElement("span");
      txt.className = "nav-item-text";
      txt.textContent = item.label;

      a.appendChild(dot);
      a.appendChild(txt);
      a.addEventListener("click", function () {
        if (isMobile()) setMobileOpen(false);
      });
      navList.appendChild(a);
    });

    navGroup.appendChild(navList);
    aside.appendChild(navGroup);

    // 下半区：页面详情（与 InnerSparx 使用完全同一突出层级）
    var ctxWrap = document.createElement("nav");
    ctxWrap.className = "nav-context";
    ctxWrap.setAttribute("aria-label", "页面详情导航");

    var ctxHead = document.createElement("div");
    ctxHead.className = "sidebar-parent-heading";
    ctxHead.textContent = "页面详情";
    ctxWrap.appendChild(ctxHead);

    var ctxList = document.createElement("div");
    ctxList.id = "wsContextList";
    ctxList.className = "ctx-list";
    ctxWrap.appendChild(ctxList);

    aside.appendChild(ctxWrap);

    var backdrop = document.getElementById("wsBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "wsBackdrop";
      backdrop.className = "sidebar-backdrop";
      aside.parentNode.insertBefore(backdrop, aside.nextSibling);
    }
    backdrop.onclick = function () {
      setMobileOpen(false, true);
    };
  }

  var spyTargets = [];
  var pinnedTargetId = "";
  var pinnedUntil = 0;

  function extractHeadingText(h) {
    if (!h) return "";
    var clone = h.cloneNode(true);
    var num = clone.querySelector(".sec-num");
    if (num) {
      var numText = num.textContent.replace(/\s+/g, " ").trim();
      num.remove();
      var restText = clone.textContent.replace(/\s+/g, " ").trim();
      return numText && restText ? numText + " " + restText : numText || restText;
    }
    return clone.textContent.replace(/\s+/g, " ").trim();
  }

  function isElementVisible(el) {
    if (!el) return false;
    if (el.offsetParent !== null) return true;
    var style = window.getComputedStyle(el);
    return style && style.display !== "none" && style.visibility !== "hidden" && el.getClientRects().length > 0;
  }

  function collectOutlineItems(customItems) {
    if (Array.isArray(customItems) && customItems.length > 0) {
      return customItems;
    }

    var explicit = document.querySelectorAll("[data-outline-item]");
    if (explicit.length > 0) {
      var list = [];
      explicit.forEach(function (el, idx) {
        if (!isElementVisible(el) && el.getAttribute("data-outline-always") !== "true") {
          // 跳过当前隐藏区块（如未打开的视图）
          return;
        }
        var label = el.getAttribute("data-outline-label") || "";
        if (!label) {
          var h = el.querySelector("h2, h3");
          label = h ? extractHeadingText(h) : el.textContent.trim();
        }
        var href = el.getAttribute("data-outline-href") || "";
        var targetId = el.id;
        if (!href && !targetId) {
          targetId = "sec-auto-" + (idx + 1);
          el.id = targetId;
        }
        list.push({
          label: label,
          targetId: href ? "" : targetId,
          href: href || "#" + targetId,
          sub: el.getAttribute("data-outline-sub") === "true",
          category: el.getAttribute("data-category") || "",
        });
      });
      if (list.length > 0) return list;
    }

    // 文章阅读页自动提取正文 h2 / h3 大纲
    var articleBody = document.querySelector(".article-body");
    if (articleBody) {
      var headings = articleBody.querySelectorAll("h2, h3");
      var out = [];
      headings.forEach(function (h, idx) {
        if (!h.id) {
          h.id = "sec-" + (idx + 1);
        }
        var text = extractHeadingText(h);
        if (!text) return;
        out.push({
          label: text,
          targetId: h.id,
          href: "#" + h.id,
          sub: h.tagName.toLowerCase() === "h3",
        });
      });
      if (out.length > 0) return out;
    }

    return [];
  }

  function renderOutline(customItems) {
    var ctxList = document.getElementById("wsContextList");
    if (!ctxList) return;
    ctxList.textContent = "";
    spyTargets = [];
    pinnedTargetId = "";
    pinnedUntil = 0;

    var items = collectOutlineItems(customItems);
    items.forEach(function (item, idx) {
      var a = document.createElement("a");
      a.className = "ctx-link" + (item.sub ? " ctx-link--sub" : "");
      a.href = item.href || (item.targetId ? "#" + item.targetId : "#");
      a.textContent = item.label;

      if (item.targetId) {
        a.dataset.targetId = item.targetId;
        if (idx === 0) a.classList.add("current");
        spyTargets.push({ id: item.targetId, link: a });
      }

      a.addEventListener("click", function (ev) {
        if (isMobile()) setMobileOpen(false);
        if (item.category) {
          window.dispatchEvent(
            new CustomEvent("isx:outline-category", { detail: { category: item.category } })
          );
        }
        if (item.targetId) {
          var target = document.getElementById(item.targetId);
          if (target) {
            ev.preventDefault();
            pinnedTargetId = item.targetId;
            pinnedUntil = Date.now() + 900;
            spyTargets.forEach(function (entry) {
              entry.link.classList.toggle("current", entry.id === pinnedTargetId);
            });
            target.scrollIntoView({ behavior: "smooth", block: "start" });
            if (window.history && window.history.replaceState) {
              try {
                window.history.replaceState(null, "", "#" + item.targetId);
              } catch (_) {}
            }
          }
        }
      });

      ctxList.appendChild(a);
    });

    updateScrollSpy();
  }

  var spyRaf = null;
  function updateScrollSpy() {
    if (!spyTargets.length) return;
    var visible = [];
    for (var i = 0; i < spyTargets.length; i += 1) {
      var el = document.getElementById(spyTargets[i].id);
      if (isElementVisible(el)) {
        visible.push({ idx: i, id: spyTargets[i].id, el: el });
      }
    }
    if (!visible.length) {
      spyTargets.forEach(function (entry) {
        entry.link.classList.remove("current");
      });
      return;
    }

    if (pinnedTargetId) {
      var pinnedVisible =
        Date.now() < pinnedUntil &&
        visible.some(function (v) {
          return v.id === pinnedTargetId;
        });
      if (pinnedVisible) {
        spyTargets.forEach(function (entry) {
          entry.link.classList.toggle("current", entry.id === pinnedTargetId);
        });
        return;
      }
      pinnedTargetId = "";
      pinnedUntil = 0;
    }

    var offset = 80;
    var activeIdx = visible[0].idx;
    var atBottom =
      window.scrollY > 0 &&
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) {
      activeIdx = visible[visible.length - 1].idx;
    } else {
      for (var j = 0; j < visible.length; j += 1) {
        var rect = visible[j].el.getBoundingClientRect();
        if (rect.top <= offset) {
          activeIdx = visible[j].idx;
        }
      }
    }
    spyTargets.forEach(function (entry, idx) {
      entry.link.classList.toggle("current", idx === activeIdx);
    });
  }

  function clearPinnedTarget() {
    if (pinnedTargetId) {
      pinnedTargetId = "";
      pinnedUntil = 0;
    }
  }

  function onScroll() {
    if (spyRaf) return;
    spyRaf = window.requestAnimationFrame(function () {
      spyRaf = null;
      updateScrollSpy();
    });
  }

  function init() {
    var ds = document.body ? document.body.dataset : {};
    var root = getRootPrefix();
    var pageId = ds.page || "home";
    var crumbText = ds.crumb || "";
    var extraHref = ds.topbarLinkHref || "";
    var extraLabel = ds.topbarLinkLabel || "";

    buildTopbar(root, crumbText, extraHref, extraLabel);
    buildSidebar(root, pageId);

    function syncResponsiveSidebar() {
      if (isMobile()) {
        document.documentElement.classList.remove("sidebar-collapsed");
        document.body.classList.remove("sidebar-collapsed");
      } else {
        document.body.classList.remove("sidebar-open");
        var shouldCollapse = false;
        try {
          shouldCollapse = window.localStorage.getItem(SIDEBAR_KEY) === "collapsed";
        } catch (_) {}
        document.documentElement.classList.toggle("sidebar-collapsed", shouldCollapse);
        document.body.classList.toggle("sidebar-collapsed", shouldCollapse);
      }
      syncSidebarAria();
    }

    syncResponsiveSidebar();

    renderOutline();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", clearPinnedTarget, { passive: true });
    window.addEventListener("touchmove", clearPinnedTarget, { passive: true });
    window.addEventListener("resize", syncResponsiveSidebar);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && document.body.classList.contains("sidebar-open")) {
        setMobileOpen(false, true);
      }
      if (
        ev.key === "ArrowDown" ||
        ev.key === "ArrowUp" ||
        ev.key === "PageDown" ||
        ev.key === "PageUp" ||
        ev.key === "Home" ||
        ev.key === "End" ||
        ev.key === " "
      ) {
        clearPinnedTarget();
      }
    });
  }

  window.InnerSparxShell = {
    refreshOutline: renderOutline,
    syncScrollSpy: function () {
      pinnedTargetId = "";
      pinnedUntil = 0;
      updateScrollSpy();
    },
    setBreadcrumb: function (text) {
      renderBreadcrumbContent(document.getElementById("wsBreadcrumb"), getRootPrefix(), text);
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
