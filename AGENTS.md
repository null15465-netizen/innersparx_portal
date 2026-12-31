# AGENTS.md - InnerSparx

## 项目说明

这是 `innersparx.xyz` 个人网站的静态源码（GitHub Pages）。修改任何页面后，按下方固定提交流程推送至 `main` 即可自动发布上线。

## 硬性规则

1. 全站使用中文，禁止任何 emoji（包括可能被移动端渲染为彩色图标的 Unicode Emoji 字符，如 `U+25B6`）。
2. 统一视觉体系（由 `css/workstation.css` 与 `js/workstation-shell.js` 驱动，零外部 CDN/字体）：
   - 双主题（默认深墨绿多层实色，顶栏一键切换清爽灰白浅色，`<head>` 内联防闪跳脚本读取 `isx_theme` 与 `isx_sidebar`）；
   - 结构区 `0px` 纯直角 + `1px` 对齐细线，交互控件统一 `2px` 微圆角，主内容区 `.ws-main` 始终水平居中；
   - 界面/导航/量表/手册/专站用系统无衬线字体，专栏与近界地平线长文正文用克制宋体，数字与日期用等宽字体；
   - 左侧固定 `256px` 目录栏（可折叠，移动抽屉），上半区突出标题 `InnerSparx` 下按严格顺序排列 5 大主题，下半区同层级标题 `页面详情` 展示当前页上下文大纲；
   - `end gender apartheid 阿富汗妇女权益维护专站` 使用满足 WCAG AA 对比度的高对比正红/深红语义强调色；
   - 每次修改共享 `css/workstation.css` 或 `js/workstation-shell.js` 时，务必同步递增全站 18 页及 `scripts/sync_wechat_article.py` 中的 `?v=` 查询参数以避免 GitHub Pages 600 秒缓存分裂。
3. 提交流程固定为：
   ```
   git add .
   git commit -m "描述改动内容"
   git pull origin main --rebase
   git push -u origin main
   ```
4. 不修改 `CNAME` 文件；不删除 `img/` 目录下的图片文件（允许原地压缩优化）。
5. 所有公开页面严禁出现个人真实姓名、学校、城市、个人病史、用药记录、日记等隐私信息；所有 `target="_blank"` 外链必须包含 `rel="noopener noreferrer"`；所有文本文件保持 UTF-8 LF 换行。

## 5 大主题与站内结构

1. `end gender apartheid 阿富汗妇女权益维护专站`：`resources.html`
2. `BrumalSpark防侵犯专栏`：`articles.html`、`articles/<slug>.html`、`articles/articles.json`、配图 `img/articles/<slug>/`
3. `心理测量平台`：`scales.html`、`scale.html?scale=<KEY>`、46 项题库 `data/scales/`、计分与本地缓存及只写 Supabase 客户端 `js/scale-scorers.js` / `js/scale-cache.js` / `js/scale-db.js`、68 份 APA 原版 PDF `docs/dsm5tr-measures/`
4. `Proximal Horizons 近界地平线科普专栏`：`horizons.html`、`horizons/day-*.html`、`horizons/horizons.json`（每篇含参考文献、`温故` 卡片与 `思考 / 显示答案` 开关）
5. `临床精神障碍诊疗手册收录`：`manuals.html`（DSM-5/DSM-5-TR 与 ICD-11 分列）

- Supabase 云端按 11 大临床分类建立 46 张独立量表数据表（`scale_01_*` 至 `scale_11_*`），严格仅允许匿名 `INSERT`，并由 `.github/workflows/supabase-keepalive.yml` 每 3 天调用只读 `keepalive_ping` RPC 保活。
- 全站所有页面末尾均加载 `js/site-tracker.js`（安全访问日志，页脚明示）。

## 公众号文章同步规范

当用户提供微信公众号文章链接（`https://mp.weixin.qq.com/s/...`）要求同步到个站时，执行：

```bash
python scripts/sync_wechat_article.py --url "<文章链接>"
```

脚本会自动抓取与清理正文、本地化图片到 `img/articles/<slug>/`、按统一工作台壳层生成独立阅读页 `articles/<slug>.html`（保留既有 `sort_order`），并更新 `articles/articles.json`、`articles.html` 与 `index.html`。
