# InnerSparx 个人工作站

个人工作站网站，线上地址：[https://innersparx.xyz](https://innersparx.xyz)，由 GitHub Pages 托管，域名注册在阿里云。

## 页面与目录结构

- `index.html`：首页。五大代表色块入口卡（按序为：墨松绿·量表聚合、午夜藏青·资料收录、主题深紫·Brumal Spark专栏、斗争暗红·End gender apartheid、悼念冥灰黑·Nepal disaster relief），以及量表聚合、资料收录（DSM-5 与 ICD-11 分项展示）与 Brumal Spark专栏内容区。
- `scales.html` 与 `scale.html`：在线标准化心理测量工具目录与站内原生测评页（`scale.html?scale=<KEY>`）。全部 46 项量表题库置于 `data/scales/`（按 11 大临床与心理维度统一归类，其中 21 项带有「DSM-5-TR 收录」标签并采用 APA 官方授权中文成人译本），纯前端计分引擎（`js/scale-scorers.js`）支持全单页作答、漏答自动定位高亮、匿名选填、PROMIS T 分换算、PID-5 25 特质面反向计分、离线 HTML/CSV 导出；完成测评后自动通过 `js/scale-cache.js` 缓存于用户当前设备的浏览器本地存储（支持目录页回看「本设备近期测评记录」、卡片「已完成」标记、`?view=last` 直达上次报告及一键单条/清空删除）；结果同时通过 `js/scale-db.js` 以仅写入 RLS 策略分别直连写入 Supabase 云端 46 张按 11 大分类编号命名的独立量表表（`scale_01_*` 至 `scale_11_*`），并由 `.github/workflows/supabase-keepalive.yml` 每 3 天自动保活。
- `docs/dsm5tr-measures/`：APA 官网 DSM-5-TR 在线评估量表全部 68 份官方英文原版 PDF 分类归档与 `manifest.json` 索引。
- `articles.html` 与 `articles/`：站内原创长文 Brumal Spark专栏归档、独立阅读页与文章索引 `articles/articles.json`。
- `manuals.html`：资料收录页，分别整理 DSM-5 / DSM-5-TR 与 ICD-11（CDDR）诊断标准官方出处、分类导读与开放评估资源索引。
- `resources.html`：End gender apartheid 白底行动链接直达页，纯静态。
- `nepal-aid.html`：2026 年 8·26 尼泊尔热索瓦—西藏吉隆泥石流中英双语白底援助导航页（聚合官方寻人、DNA 比对、领保、MHPSS、民间寻人站、维基百科科研数据源与开源协作链接，零隐私采集）。
- `scripts/sync_wechat_article.py`：文章同步与归档重建工具。
- `img/`：门户封面图（含 `card-4.jpg`，源自 BBC News 2026 年尼泊尔灾情直播报道并已标注出处）与专栏文章本地化配图（`img/articles/`）。
- `favicon.svg`、`404.html`、`robots.txt`、`sitemap.xml`、`CNAME`：站点图标、自定义 404 页、搜索引擎配置与域名绑定文件（勿修改或删除 `CNAME`）。

## 部署

- 推送到 `main` 分支后，GitHub Pages 自动发布，一般 1–3 分钟生效。
- 本地看到旧页面时先硬刷新（Ctrl+Shift+R）或开无痕窗口验证。

## 内容与安全约定

- 全站中文、禁 emoji；深墨绿黑（`#0a0e0c`）+ 米白（`#f1ede1`）+ 鼠尾草绿（`#93a99b`/`#a8bfae`）+ 华文中宋（`resources.html` 与 `nepal-aid.html` 保持白底极简高可读排版）。
- 所有 `target="_blank"` 外链必须包含 `rel="noopener noreferrer"`。
- 全部公开页面严禁包含个人隐私信息（真实身份、学校、城市、个人医疗/用药记录等）。
- 全部页面与原创文章版权归作者所有；本仓库为私有项目，未经作者许可不得复制或分发。
- 注：本仓库因使用 GitHub Pages（免费版）而保持公开可见；若想隐藏源码，需迁移托管平台或升级 GitHub Pro。
