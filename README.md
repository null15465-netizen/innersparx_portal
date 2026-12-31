# InnerSparx

个人站点源码，线上地址：[https://innersparx.xyz](https://innersparx.xyz)，托管于 GitHub Pages。

## 五大核心栏目与目录结构

1. **`resources.html`（end gender apartheid 阿富汗妇女权益维护专站）**：支持阿富汗妇女与女童权益的核验组织、教育捐助与国际请愿直达。
2. **`articles.html` 与 `articles/`（BrumalSpark防侵犯专栏）**：站内独立长文归档与阅读页（文章索引位于 `articles/articles.json`，本地化配图位于 `img/articles/`）。
3. **`scales.html` 与 `scale.html`（心理测量平台）**：内置全部 46 项在线标准化心理自评与他评量表（题库位于 `data/scales/`，其中 21 项标注「DSM-5-TR 收录」并归档 68 份 APA 原版 PDF 于 `docs/dsm5tr-measures/`）。前端引擎 `js/scale-scorers.js` 支持单页作答、漏题定位跳转、匿名选填、离线 HTML/CSV 导出；`js/scale-cache.js` 提供本地历史回看；`js/scale-db.js` 以仅写入 RLS 策略直连写入 Supabase 46 张独立量表表，`.github/workflows/supabase-keepalive.yml` 负责定时保活。
4. **`horizons.html` 与 `horizons/`（Proximal Horizons 近界地平线科普专栏）**：跨学科心理学与系统科学每日长文归档，包含参考文献、`温故` 回顾卡片与 `思考 / 显示答案` 交互开关。
5. **`manuals.html`（临床精神障碍诊疗手册收录）**：分别整理 DSM-5 / DSM-5-TR 与 ICD-11（CDDR）诊断标准官方出处、章目导读与开放评估入口。

## 共享资源与工具

- `css/workstation.css` 与 `js/workstation-shell.js`：全站零依赖统一工作台样式与导航壳层（深墨绿默认深色 + 清爽浅色双主题切换、可折叠左侧目录栏、上下文「页面详情」大纲、居中主内容区）。
- `js/site-tracker.js`：基础安全访问日志脚本。
- `scripts/sync_wechat_article.py`：专栏文章同步与归档重建脚本（支持 `--rebuild-only`）。
- `favicon.ico`、`favicon-32x32.png`、`favicon.svg`、`apple-touch-icon.png`、`404.html`、`robots.txt`、`sitemap.xml`、`CNAME`：站点图标、自定义 404 页、SEO 配置与域名绑定。

## 部署与维护约定

- 推送到 `main` 分支后，GitHub Pages 自动构建发布（通常 1–3 分钟生效）。
- 修改 `css/workstation.css` 或 `js/workstation-shell.js` 时需同步递增页面中的 `?v=` 参数以穿透 600 秒强缓存。
- 全站中文、零 emoji、UTF-8 LF、零隐私泄露，所有 `target="_blank"` 均含 `rel="noopener noreferrer"`；不修改 `CNAME`、不删除 `img/` 文件。
