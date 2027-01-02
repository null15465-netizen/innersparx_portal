"""微信公众号文章站内专栏同步脚本（InnerSparx 个人门户）。

用法：
  1. 同步一篇微信文章（自动抓取正文与图片、生成独立专栏页并更新首页与归档页）：
     python scripts/sync_wechat_article.py --url "https://mp.weixin.qq.com/s/xxxx"
  2. 仅试抓验证（不写入任何文件）：
     python scripts/sync_wechat_article.py --url "https://mp.weixin.qq.com/s/xxxx" --dry-run
  3. 自定义 slug、摘要、标签或发布日期：
     python scripts/sync_wechat_article.py --url "..." --slug "my-article" --summary "一句话摘要" --tag "原创专栏" --date "2026-12-01"
  4. 仅根据 articles/articles.json 重新排序并渲染首页卡片区与 articles.html：
     python scripts/sync_wechat_article.py --rebuild-only
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import html
import http.client
import json
import re
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request
import zlib
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

PORTAL_ROOT = Path(__file__).resolve().parent.parent
ARTICLES_DIR = PORTAL_ROOT / "articles"
ARTICLES_JSON = ARTICLES_DIR / "articles.json"
ARTICLES_ARCHIVE_HTML = PORTAL_ROOT / "articles.html"
INDEX_HTML = PORTAL_ROOT / "index.html"
IMG_ARTICLES_DIR = PORTAL_ROOT / "img" / "articles"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)

# 剔除 emoji、连接符、变体选择符、键帽组合、易被移动端渲染为彩色图标的几何/时钟/星标字符（遵循全站禁 emoji 规范）
EMOJI_RE = re.compile(
    "["
    "\U0001F100-\U0001F1FF"
    "\U0001F300-\U0001F6FF"
    "\U0001F700-\U0001F77F"
    "\U0001F780-\U0001F7FF"
    "\U0001F800-\U0001F8FF"
    "\U0001F900-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\u231A\u231B"
    "\u23E9-\u23F3"
    "\u23F8-\u23FA"
    "\u25AA\u25AB\u25B6\u25C0"
    "\u25FB-\u25FE"
    "\u2600-\u26FF"
    "\u2700-\u27BF"
    "\u2B05-\u2B07\u2B1B\u2B1C\u2B50\u2B55"
    "\u200D"
    "\u20E3"
    "\uFE0F"
    "]+",
    flags=re.UNICODE,
)

BOILERPLATE_LINES = {
    "brumal spark",
    "凛冬火种",
    "看见深渊 是为了跨越深渊",
    "end",
    "凛冬火种团队出品",
}


def strip_emoji(text: str) -> str:
    return EMOJI_RE.sub("", text)


def _decode_js_escapes(raw: str) -> str:
    decoded = (
        raw.replace("\\x26", "&")
        .replace("\\x27", "'")
        .replace("\\x22", '"')
        .replace("\\x3c", "<")
        .replace("\\x3e", ">")
        .replace("\\/", "/")
        .replace("\\n", " ")
    )
    return html.unescape(decoded).strip()


def fetch_bytes(url: str, referer: str = "https://mp.weixin.qq.com/") -> tuple[bytes, str]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
            "Accept-Encoding": "gzip",
            "Referer": referer,
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        content_type = resp.headers.get("Content-Type", "")
        content_encoding = resp.headers.get("Content-Encoding", "").lower()
        truncated = False
        try:
            data = resp.read()
        except http.client.IncompleteRead as exc:
            data = exc.partial
            truncated = True
        if "gzip" in content_encoding:
            if truncated:
                decomp = zlib.decompressobj(16 + zlib.MAX_WBITS)
                try:
                    data = decomp.decompress(data) + decomp.flush()
                except zlib.error:
                    data = decomp.unconsumed_tail and data or decomp.decompress(b"")
            else:
                try:
                    data = gzip.decompress(data)
                except (EOFError, zlib.error):
                    decomp = zlib.decompressobj(16 + zlib.MAX_WBITS)
                    data = decomp.decompress(data)
        return data, content_type


def extract_meta(raw_html: str) -> dict[str, str]:
    def first_match(patterns: list[str]) -> str:
        for pat in patterns:
            m = re.search(pat, raw_html, flags=re.S | re.I)
            if m:
                val = _decode_js_escapes(m.group(1))
                if val:
                    return val
        return ""

    title = first_match([
        r'var\s+msg_title\s*=\s*["\'](.+?)["\']\.html\(false\)',
        r'var\s+msg_title\s*=\s*["\'](.+?)["\']',
        r'<meta\s+property=["\']og:title["\']\s+content=["\'](.+?)["\']',
        r'<h1[^>]*id=["\']activity-name["\'][^>]*>(.*?)</h1>',
    ])
    title = re.sub(r"<[^>]+>", "", title).strip()

    summary = first_match([
        r'var\s+msg_desc\s*=\s*htmlDecode\(["\'](.*?)["\']\)',
        r'var\s+msg_desc\s*=\s*["\'](.*?)["\']',
        r'<meta\s+property=["\']og:description["\']\s+content=["\'](.*?)["\']',
        r'<meta\s+name=["\']description["\']\s+content=["\'](.*?)["\']',
    ])

    author = first_match([
        r'var\s+nickname\s*=\s*htmlDecode\(["\'](.*?)["\']\)',
        r'var\s+nickname\s*=\s*["\'](.*?)["\']',
        r'<meta\s+name=["\']author["\']\s+content=["\'](.*?)["\']',
    ]) or "徐四"

    ct = first_match([
        r'var\s+ct\s*=\s*["\'](\d{10})["\']',
        r'create_time\s*:\s*["\']?(\d{10})["\']?',
    ])
    tz_bj = timezone(timedelta(hours=8))
    if ct.isdigit():
        publish_date = datetime.fromtimestamp(int(ct), tz=tz_bj).strftime("%Y-%m-%d")
    else:
        publish_date = datetime.now(tz_bj).strftime("%Y-%m-%d")

    return {
        "title": strip_emoji(title),
        "summary": strip_emoji(summary),
        "author": strip_emoji(author),
        "date": publish_date,
    }


def extract_js_content_html(raw_html: str) -> str:
    """提取 <div id="js_content" ...>...</div> 内部 HTML。"""
    start_m = re.search(r'<div[^>]*\bid=["\']js_content["\'][^>]*>', raw_html, flags=re.I)
    if not start_m:
        return ""
    pos = start_m.end()
    depth = 1
    tag_re = re.compile(r"<(/?)div\b[^>]*>", flags=re.I)
    for m in tag_re.finditer(raw_html, pos):
        if m.group(1) == "/":
            depth -= 1
            if depth == 0:
                return raw_html[pos:m.start()]
        else:
            depth += 1
    return ""


class _Node:
    def __init__(self, tag: str, attrs: dict[str, str] | None = None, text: str = "") -> None:
        self.tag = tag
        self.attrs = attrs or {}
        self.text = text
        self.children: list[_Node] = []


class WechatContentSanitizer(HTMLParser):
    """将微信正文 HTML 清洗为干净语义 HTML，并记录所有待下载图片 URL。"""

    BLOCK_TAGS = {
        "p", "h1", "h2", "h3", "h4", "blockquote", "ul", "ol", "li",
        "hr", "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td", "pre",
    }
    CONTAINER_TAGS = {"div", "section"}
    INLINE_TAGS = {"strong", "b", "em", "i", "br", "a", "code"}
    VOID_TAGS = {"br", "hr", "img", "meta", "link", "input", "source", "wbr", "col", "area", "base", "embed", "param", "track"}
    SKIP_TAGS = {"script", "style", "iframe", "mpvoice", "mp-miniprogram", "qqmusic", "svg"}
    NOISY_ALT_RE = re.compile(r"(?:^_cgi-bin_|^微信图片_|^mmbiz|\.(?:png|jpe?g|gif|webp)$)", re.I)

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.root = _Node("root")
        self.stack: list[_Node] = [self.root]
        self.images: list[str] = []
        self.skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            if tag not in self.VOID_TAGS:
                self.skip_depth += 1
            return
        if self.skip_depth > 0:
            return

        attr_map = {k.lower(): (v or "") for k, v in attrs}
        node = _Node(tag, attr_map)
        self.stack[-1].children.append(node)
        if tag not in self.VOID_TAGS:
            self.stack.append(node)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        self.handle_starttag(tag_l, attrs)
        if tag_l not in self.VOID_TAGS:
            self.handle_endtag(tag_l)

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            if tag not in self.VOID_TAGS and self.skip_depth > 0:
                self.skip_depth -= 1
            return
        if self.skip_depth > 0 or tag in self.VOID_TAGS:
            return

        for idx in range(len(self.stack) - 1, 0, -1):
            if self.stack[idx].tag == tag:
                del self.stack[idx:]
                break

    def handle_data(self, data: str) -> None:
        if self.skip_depth > 0:
            return
        cleaned = strip_emoji(data)
        if cleaned:
            self.stack[-1].children.append(_Node("#text", text=cleaned))

    def _clean_alt(self, raw_alt: str) -> str:
        alt = strip_emoji(raw_alt).strip()
        if not alt or self.NOISY_ALT_RE.search(alt):
            return ""
        return alt

    def _render_inline(self, node: _Node) -> list[tuple[str, str]]:
        tag = node.tag
        if tag == "#text":
            return [("inline", html.escape(node.text))]

        if tag == "img":
            img_url = (node.attrs.get("data-src") or node.attrs.get("src") or "").strip()
            if img_url.startswith("//"):
                img_url = "https:" + img_url
            if img_url.startswith("http://") or img_url.startswith("https://"):
                idx = len(self.images) + 1
                self.images.append(img_url)
                alt = html.escape(self._clean_alt(node.attrs.get("alt", "")), quote=True)
                return [("block", f'<figure class="article-figure"><img src="__IMG_{idx}__" alt="{alt}" loading="lazy"></figure>')]
            return []

        if tag == "br":
            return [("inline", "<br>")]

        if tag == "hr":
            return [("block", "<hr>")]

        if tag in self.BLOCK_TAGS or tag in self.CONTAINER_TAGS:
            return [("block", self._render_block_node(node))]

        parts: list[tuple[str, str]] = []
        for child in node.children:
            parts.extend(self._render_inline(child))

        norm = {"b": "strong", "i": "em"}.get(tag, tag)
        if norm in ("strong", "em", "a", "code"):
            href = node.attrs.get("href", "").strip() if norm == "a" else ""
            if norm == "a" and not (href.startswith("http://") or href.startswith("https://")):
                return parts

            out: list[tuple[str, str]] = []
            inline_buf: list[str] = []

            def flush_inline() -> None:
                inner = "".join(inline_buf)
                inline_buf.clear()
                if not inner or re.fullmatch(r"(?:\s|&nbsp;|<br>)+", inner):
                    if "<br>" in inner:
                        out.append(("inline", inner))
                    return
                if norm == "a":
                    safe_href = html.escape(href, quote=True)
                    out.append(("inline", f'<a href="{safe_href}" target="_blank" rel="noopener noreferrer">{inner}</a>'))
                else:
                    out.append(("inline", f"<{norm}>{inner}</{norm}>"))

            for kind, chunk in parts:
                if kind == "block":
                    flush_inline()
                    out.append(("block", chunk))
                else:
                    inline_buf.append(chunk)
            flush_inline()
            return out

        return parts

    def _pack_children(self, children: list[_Node], wrap_orphan_in_p: bool) -> str:
        blocks: list[str] = []
        inline_buf: list[str] = []

        def flush_inline() -> None:
            inner = "".join(inline_buf)
            inline_buf.clear()
            inner = re.sub(r"^(?:\s|\xa0|&nbsp;|<br>)+", "", inner)
            inner = re.sub(r"(?:\s|\xa0|&nbsp;|<br>)+$", "", inner)
            inner = re.sub(r"(?:<br>\s*){3,}", "<br><br>", inner)
            if not inner:
                return
            plain_check = re.sub(r"<[^>]+>", "", inner).strip().lower()
            if plain_check in BOILERPLATE_LINES:
                return
            if wrap_orphan_in_p:
                blocks.append(f"<p>{inner}</p>")
            else:
                blocks.append(inner)

        for child in children:
            for kind, chunk in self._render_inline(child):
                if not chunk:
                    continue
                if kind == "block":
                    flush_inline()
                    blocks.append(chunk)
                else:
                    inline_buf.append(chunk)
        flush_inline()
        return "".join(blocks)

    def _render_block_node(self, node: _Node) -> str:
        tag = node.tag
        if tag in self.CONTAINER_TAGS:
            return self._pack_children(node.children, wrap_orphan_in_p=True)

        if tag == "hr":
            return "<hr>"

        if tag == "p":
            return self._pack_children(node.children, wrap_orphan_in_p=True)

        if tag == "pre":
            inner = self._pack_children(node.children, wrap_orphan_in_p=False)
            return f"<pre><code>{inner}</code></pre>" if inner else ""

        norm = "h2" if tag == "h1" else tag
        if norm in ("h2", "h3", "h4", "figcaption", "li", "th", "td"):
            inner = self._pack_children(node.children, wrap_orphan_in_p=False)
            if not inner and norm not in ("th", "td"):
                return ""
            return f"<{norm}>{inner}</{norm}>"

        if norm in ("blockquote", "ul", "ol", "figure", "table", "thead", "tbody", "tr"):
            wrap = norm == "blockquote"
            inner = self._pack_children(node.children, wrap_orphan_in_p=wrap)
            if not inner:
                return ""
            return f"<{norm}>{inner}</{norm}>"

        return self._pack_children(node.children, wrap_orphan_in_p=True)

    def get_html(self) -> str:
        raw = self._pack_children(self.root.children, wrap_orphan_in_p=True)
        raw = re.sub(r"<p>(?:\s|\xa0|&nbsp;|<br>)*</p>", "", raw)
        # 清理冗余嵌套或相邻 <strong>
        for _ in range(3):
            raw = re.sub(r"<strong>\s*<strong>(.*?)</strong>\s*</strong>", r"<strong>\1</strong>", raw, flags=re.S)
            raw = raw.replace("</strong><strong>", "")
        return raw.strip()


def guess_img_ext(img_url: str, content_type: str) -> str:
    parsed = urllib.parse.urlparse(img_url)
    qs = urllib.parse.parse_qs(parsed.query)
    wx_fmt = (qs.get("wx_fmt", [""])[0] or "").lower()
    if wx_fmt in ("jpg", "jpeg", "png", "webp", "gif"):
        return "jpg" if wx_fmt == "jpeg" else wx_fmt
    ct = content_type.lower()
    if "png" in ct:
        return "png"
    if "webp" in ct:
        return "webp"
    if "gif" in ct:
        return "gif"
    return "jpg"


def download_images(images: list[str], slug: str, body_html: str) -> tuple[str, int]:
    target_dir = IMG_ARTICLES_DIR / slug
    if not images:
        return body_html, 0

    target_dir.mkdir(parents=True, exist_ok=True)
    saved = 0
    for idx, img_url in enumerate(images, start=1):
        placeholder = f"__IMG_{idx}__"
        try:
            data, content_type = fetch_bytes(img_url)
            # 过滤极小的微信装饰分割线/占位像素图（< 2KB）
            if len(data) < 2048:
                body_html = re.sub(
                    rf'<figure class="article-figure">\s*<img src="{re.escape(placeholder)}"[^>]*>\s*</figure>',
                    "",
                    body_html,
                )
                continue
            ext = guess_img_ext(img_url, content_type)
            filename = f"{idx:02d}.{ext}"
            (target_dir / filename).write_bytes(data)
            rel_src = f"../img/articles/{slug}/{filename}"
            body_html = body_html.replace(placeholder, rel_src)
            saved += 1
        except Exception as exc:
            print(f"[WARN] 图片 {idx} 下载失败（{exc}），保留原链接。", file=sys.stderr)
            body_html = body_html.replace(placeholder, html.escape(img_url, quote=True))

    return body_html, saved


def make_slug(date_str: str, url: str, custom_slug: str | None) -> str:
    if custom_slug:
        cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", custom_slug.strip()).strip("-").lower()
        if cleaned:
            return cleaned
    short_hash = hashlib.sha1(url.encode("utf-8")).hexdigest()[:8]
    return f"{date_str}-{short_hash}"


def estimate_reading_minutes(body_html: str) -> int:
    """按中文 400 字/分、英文 200 词/分估算阅读时长，排除参考文献区块。"""
    main_part = re.split(r"(?:<h[23][^>]*>\s*参考文献|<strong>\s*参考文献)", body_html, maxsplit=1)[0]
    plain = re.sub(r"<[^>]+>", " ", main_part)
    cjk_chars = len(re.findall(r"[\u4e00-\u9fff]", plain))
    en_words = len(re.findall(r"[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*", plain))
    minutes = (cjk_chars / 400.0) + (en_words / 200.0)
    return max(1, round(minutes))


def _current_year() -> int:
    return datetime.now(timezone(timedelta(hours=8))).year


def render_article_page(meta: dict[str, str], body_html: str, include_source_link: bool = False) -> str:
    title_esc = html.escape(meta["title"])
    title_attr = html.escape(meta["title"], quote=True)
    summary_esc = html.escape(meta.get("summary", ""), quote=True)
    author_esc = html.escape(meta["author"])
    date_esc = html.escape(meta["date"])
    slug_esc = html.escape(meta.get("slug", ""), quote=True)
    canonical_url = f"https://innersparx.xyz/articles/{slug_esc}.html" if slug_esc else "https://innersparx.xyz/articles.html"
    read_min = estimate_reading_minutes(body_html)
    year = _current_year()

    source_block = ""
    if include_source_link and meta.get("source_url"):
        src_esc = html.escape(meta["source_url"], quote=True)
        source_block = (
            f'<div class="notice-box" style="margin-top:24px;">'
            f'<a href="{src_esc}" target="_blank" rel="noopener noreferrer">查看原始出处</a>'
            f"</div>"
        )

    return f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title_esc} - InnerSparx</title>
<meta name="description" content="{summary_esc}">
<link rel="canonical" href="{canonical_url}">
<meta property="og:title" content="{title_esc} - InnerSparx">
<meta property="og:description" content="{summary_esc}">
<meta property="og:url" content="{canonical_url}">
<meta property="og:type" content="article">
<link rel="icon" href="../favicon.ico" sizes="any">
<link rel="icon" href="../favicon-32x32.png" type="image/png" sizes="32x32">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<script>(function(){{try{{var t=localStorage.getItem('isx_theme');if(t==='light'||t==='dark'){{document.documentElement.setAttribute('data-theme',t);}}if(window.innerWidth>860&&localStorage.getItem('isx_sidebar')==='collapsed'){{document.documentElement.classList.add('sidebar-collapsed');}}}}catch(_){{}}}})();</script>
<link rel="stylesheet" href="../css/workstation.css?v=20270102c">
</head>
<body data-page="articles" data-root="../" data-crumb="BrumalSpark防侵犯专栏 / {title_attr}" data-topbar-link-href="../articles.html" data-topbar-link-label="全部文章">
<header class="topbar" id="wsTopbar"></header>
<aside class="sidebar" id="wsSidebar"></aside>
<div class="sidebar-backdrop" id="wsBackdrop"></div>

<div class="workspace">
  <main class="ws-main ws-main--reading">
    <article class="ws-article">
      <h1 class="article-title">{title_esc}</h1>
      <div class="article-meta">
        <span>作者：{author_esc}</span>
        <span>发布时间：{date_esc}</span>
        <span>预计阅读：约 {read_min} 分钟</span>
      </div>

      <div class="article-body">
        {body_html}
      </div>
      {source_block}

      <div class="article-nav">
        <a href="../index.html#brumalspark" class="btn btn--lg">返回首页专栏</a>
        <a href="../articles.html" class="btn btn--ghost btn--lg">浏览全部文章</a>
      </div>
    </article>
  </main>

  <footer class="ws-footer">
    <span>© {year} InnerSparx</span>
    <span>联系：<a href="mailto:null15465@gmail.com">null15465@gmail.com</a></span>
    <span>仅保留基础安全访问日志用于防范恶意攻击</span>
    <span>版权归作者所有，未经许可不得复制或分发</span>
  </footer>
</div>

<script src="../js/workstation-shell.js?v=20270102c" defer></script>
<script src="../js/site-tracker.js" defer></script>
</body>
</html>
"""


def _render_tags_html(tags: list[str] | None) -> str:
    clean = [str(t).strip() for t in (tags or []) if str(t).strip()]
    if not clean:
        return ""
    spans = "".join(f'<span class="article-tag">{html.escape(t)}</span>' for t in clean)
    return f'<span class="article-tags">{spans}</span>'


def render_archive_page(articles: list[dict[str, Any]]) -> str:
    year = _current_year()
    rows: list[str] = []
    for item in articles:
        href = item["href"]
        is_ext = href.startswith("http://") or href.startswith("https://")
        target_attr = ' target="_blank" rel="noopener noreferrer"' if is_ext else ""
        date_str = item.get("date", "")
        title_esc = html.escape(item["title"])
        title_attr = html.escape(item["title"], quote=True)
        href_esc = html.escape(href, quote=True)
        summary_esc = html.escape(item["summary"])
        tags_html = _render_tags_html(item.get("tags"))
        tags_line = f"\n            {tags_html}" if tags_html else ""
        rows.append(
            f'        <a class="list-row article-card-row" href="{href_esc}"{target_attr} data-date="{html.escape(date_str, quote=True)}" data-outline-item data-outline-href="{href_esc}" data-outline-label="{title_attr}">\n'
            f'          <div class="article-card-head">\n'
            f'            <div class="article-card-main">\n'
            f'              <span class="date-cell">{html.escape(date_str)}</span>\n'
            f'              <span class="row-title">{title_esc}</span>\n'
            f'            </div>{tags_line}\n'
            f'          </div>\n'
            f'          <div class="article-card-foot">\n'
            f'            <div class="sub-desc">{summary_esc}</div>\n'
            f'            <div class="action-group"><span class="btn btn--ghost">阅读</span></div>\n'
            f'          </div>\n'
            f'        </a>'
        )
    rows_html = "\n".join(rows)
    return f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>BrumalSpark防侵犯专栏 - InnerSparx</title>
<meta name="description" content="InnerSparx BrumalSpark防侵犯专栏归档，聚焦临床心理、创伤机制、职场安全与反性暴力科普。">
<link rel="canonical" href="https://innersparx.xyz/articles.html">
<meta property="og:title" content="BrumalSpark防侵犯专栏 - InnerSparx">
<meta property="og:description" content="InnerSparx BrumalSpark防侵犯专栏归档，聚焦临床心理、创伤机制、职场安全与反性暴力科普。">
<meta property="og:url" content="https://innersparx.xyz/articles.html">
<meta property="og:type" content="website">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" href="favicon-32x32.png" type="image/png" sizes="32x32">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<script>(function(){{try{{var t=localStorage.getItem('isx_theme');if(t==='light'||t==='dark'){{document.documentElement.setAttribute('data-theme',t);}}if(window.innerWidth>860&&localStorage.getItem('isx_sidebar')==='collapsed'){{document.documentElement.classList.add('sidebar-collapsed');}}}}catch(_){{}}}})();</script>
<link rel="stylesheet" href="css/workstation.css?v=20270102c">
</head>
<body data-page="articles" data-root="" data-crumb="BrumalSpark防侵犯专栏">
<header class="topbar" id="wsTopbar"></header>
<aside class="sidebar" id="wsSidebar"></aside>
<div class="sidebar-backdrop" id="wsBackdrop"></div>

<div class="workspace">
  <main class="ws-main">
    <div class="page-header">
      <h1>BrumalSpark防侵犯专栏</h1>
    </div>

    <section class="section-block" id="sec-articles-list">
      <div class="section-bar">
        <h2>全部文章</h2>
        <div class="sort-toggle-group" role="group" aria-label="文章时间排序">
          <button type="button" class="sort-btn active" data-sort="desc" aria-pressed="true">倒序（最新优先）</button>
          <button type="button" class="sort-btn" data-sort="asc" aria-pressed="false">正序（最早优先）</button>
        </div>
      </div>
      <div class="list-table" id="articlesList">
{rows_html}
      </div>
    </section>
  </main>

  <footer class="ws-footer">
    <span>© {year} InnerSparx</span>
    <span>联系：<a href="mailto:null15465@gmail.com">null15465@gmail.com</a></span>
    <span>仅保留基础安全访问日志用于防范恶意攻击</span>
    <span>版权归作者所有，未经许可不得复制或分发</span>
  </footer>
</div>

<script>
(function () {{
  var list = document.getElementById('articlesList');
  var btns = document.querySelectorAll('.sort-btn[data-sort]');
  if (!list || !btns.length) return;
  function applySort(order) {{
    var items = Array.prototype.slice.call(list.querySelectorAll('.article-card-row'));
    items.sort(function (a, b) {{
      var da = a.getAttribute('data-date') || '';
      var db = b.getAttribute('data-date') || '';
      return order === 'asc' ? da.localeCompare(db) : db.localeCompare(da);
    }});
    items.forEach(function (el) {{ list.appendChild(el); }});
    btns.forEach(function (btn) {{
      var on = btn.getAttribute('data-sort') === order;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }});
    if (window.InnerSparxShell && typeof window.InnerSparxShell.refreshOutline === 'function') {{
      window.InnerSparxShell.refreshOutline();
    }}
  }}
  btns.forEach(function (btn) {{
    btn.addEventListener('click', function () {{
      applySort(btn.getAttribute('data-sort'));
    }});
  }});
}})();
</script>
<script src="js/workstation-shell.js?v=20270102c" defer></script>
<script src="js/site-tracker.js" defer></script>
</body>
</html>
"""


def render_index_cards(articles: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    for item in articles[:1]:
        href = item["href"]
        is_ext = href.startswith("http://") or href.startswith("https://")
        target_attr = ' target="_blank" rel="noopener noreferrer"' if is_ext else ""
        date_str = item.get("date", "")
        href_esc = html.escape(href, quote=True)
        title_esc = html.escape(item["title"])
        summary_esc = html.escape(item.get("summary", ""))
        tags_html = _render_tags_html(item.get("tags"))
        tags_line = f"\n            {tags_html}" if tags_html else ""
        lines.append(
            f'        <a class="list-row article-card-row" href="{href_esc}"{target_attr}>\n'
            f'          <div class="article-card-head">\n'
            f'            <div class="article-card-main">\n'
            f'              <span class="date-cell">{html.escape(date_str)}</span>\n'
            f'              <span class="row-title">{title_esc}</span>\n'
            f'            </div>{tags_line}\n'
            f'          </div>\n'
            f'          <div class="article-card-foot">\n'
            f'            <div class="sub-desc">{summary_esc}</div>\n'
            f'            <div class="action-group"><span class="btn btn--ghost">阅读</span></div>\n'
            f'          </div>\n'
            f'        </a>'
        )
    return "\n".join(lines)


def update_index_html(articles: list[dict[str, Any]]) -> None:
    content = INDEX_HTML.read_text(encoding="utf-8")
    cards_html = render_index_cards(articles)
    marker_re = re.compile(
        r"(<!-- ARTICLES_START -->).*?(<!-- ARTICLES_END -->)",
        flags=re.S,
    )
    if marker_re.search(content):
        new_content = marker_re.sub(
            lambda m: f"{m.group(1)}\n{cards_html}\n        {m.group(2)}",
            content,
            count=1,
        )
    else:
        raise RuntimeError("未能在 index.html 中找到 <!-- ARTICLES_START --> 标记。")
    INDEX_HTML.write_text(new_content, encoding="utf-8", newline="\n")


def sort_articles(articles: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # 默认按发布时间倒序排列（最新优先），首页自动展示最新一篇
    return sorted(articles, key=lambda x: x.get("date", ""), reverse=True)


def load_articles() -> list[dict[str, Any]]:
    if not ARTICLES_JSON.is_file():
        return []
    return json.loads(ARTICLES_JSON.read_text(encoding="utf-8"))


def save_articles(articles: list[dict[str, Any]]) -> None:
    ARTICLES_DIR.mkdir(parents=True, exist_ok=True)
    ARTICLES_JSON.write_text(
        json.dumps(articles, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="同步微信公众号文章为 InnerSparx 站内独立专栏")
    parser.add_argument("--url", help="微信公众号文章链接（https://mp.weixin.qq.com/s/...）")
    parser.add_argument("--slug", help="自定义文章文件名（不含 .html）")
    parser.add_argument("--summary", help="自定义卡片摘要（默认取文章摘要）")
    parser.add_argument("--tag", default="原创专栏", help="卡片分类标签，默认：原创专栏")
    parser.add_argument("--date", help="自定义发布日期（YYYY-MM-DD）")
    parser.add_argument("--include-source-link", action="store_true", help="是否在文末附带原始出处外链")
    parser.add_argument("--dry-run", action="store_true", help="仅测试抓取与解析，不写入文件")
    parser.add_argument("--rebuild-only", action="store_true", help="仅按 articles.json 排序并重建首页卡片和归档页")
    args = parser.parse_args()

    if args.rebuild_only:
        articles = sort_articles(load_articles())
        save_articles(articles)
        ARTICLES_ARCHIVE_HTML.write_text(render_archive_page(articles), encoding="utf-8", newline="\n")
        update_index_html(articles)
        print(f"[OK] 已按日期排序并重建归档页与首页卡片（共 {len(articles)} 篇）。")
        return 0

    if not args.url:
        print("[ERROR] 请提供 --url 或使用 --rebuild-only。", file=sys.stderr)
        return 1

    try:
        raw_bytes, _ = fetch_bytes(args.url)
        raw_html = raw_bytes.decode("utf-8", errors="replace")
    except Exception as exc:
        print(f"[ERROR] 抓取页面失败：{exc}", file=sys.stderr)
        return 1

    meta = extract_meta(raw_html)
    if args.date:
        meta["date"] = args.date.strip()
    content_html = extract_js_content_html(raw_html)
    if not meta["title"] or not content_html:
        print("[ERROR] 未能解析到文章标题或正文（可能触发了微信验证页，请改用浏览器或本地 HTML 同步）。", file=sys.stderr)
        return 1

    sanitizer = WechatContentSanitizer()
    sanitizer.feed(content_html)
    clean_body = sanitizer.get_html()

    summary = strip_emoji(args.summary.strip()) if args.summary else meta["summary"]
    if not summary:
        plain = re.sub(r"<[^>]+>", "", clean_body)
        summary = re.sub(r"\s+", " ", plain).strip()[:64] + "……"

    slug = make_slug(meta["date"], args.url, args.slug)
    meta["slug"] = slug
    meta["summary"] = summary
    meta["tag"] = strip_emoji(args.tag)
    meta["source_url"] = args.url

    if args.dry_run:
        plain_len = len(re.sub(r"<[^>]+>", "", clean_body))
        print(f"[DRY-RUN OK] 标题：{meta['title']}")
        print(f"             日期：{meta['date']} | 作者：{meta['author']}")
        print(f"             正文字符数：{plain_len} | 图片数：{len(sanitizer.images)}")
        print(f"             摘要：{summary}")
        print(f"             预计保存：articles/{slug}.html")
        return 0

    body_with_local_imgs, saved_imgs = download_images(sanitizer.images, slug, clean_body)
    ARTICLES_DIR.mkdir(parents=True, exist_ok=True)
    article_path = ARTICLES_DIR / f"{slug}.html"
    article_path.write_text(
        render_article_page(meta, body_with_local_imgs, include_source_link=args.include_source_link),
        encoding="utf-8",
        newline="\n",
    )

    articles = load_articles()
    record = {
        "slug": slug,
        "title": meta["title"],
        "summary": summary,
        "date": meta["date"],
        "author": meta["author"],
        "href": f"articles/{slug}.html",
        "mirrored": True,
    }
    if args.include_source_link:
        record["source_url"] = args.url

    replaced = False
    for i, existing in enumerate(articles):
        if existing.get("slug") == slug or (existing.get("source_url") and existing.get("source_url") == args.url):
            if "tags" in existing:
                record["tags"] = existing["tags"]
            articles[i] = record
            replaced = True
            break
    if not replaced:
        articles.insert(0, record)

    articles = sort_articles(articles)
    save_articles(articles)
    ARTICLES_ARCHIVE_HTML.write_text(render_archive_page(articles), encoding="utf-8", newline="\n")
    update_index_html(articles)

    print(f"[OK] 已同步文章：{meta['title']}")
    print(f"     页面：articles/{slug}.html（已本地化图片 {saved_imgs} 张）")
    print("     已更新：articles/articles.json、articles.html、index.html")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
