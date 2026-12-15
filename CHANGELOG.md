# InnerSparx Portal 变更日志

本文件基于 Git 历史整理项目演进与架构重构记录。

## [2026-12-15] Supabase 46 项量表按 11 大分类独立分表重构与历史数据迁移
- **新建 46 张分类有序独立量表表**：在 Supabase `psy_scale_db` 中按 11 大临床维度前缀为全部 46 项量表各自建表（`scale_01_dsm5_l1_adult` 至 `scale_11_eis`），统一结构为 `id / created_at / submit_time / user_id / raw_answers (jsonb) / total_score / severity`，并全部附加中文分类表注释、`created_at` 降序索引与仅允许匿名 `INSERT` 且带长度/类型校验的严格 RLS 策略（Security Advisor 0 项新表告警）。
- **无损迁移 44 条历史记录并清理 6 张旧表**：将原 `phq9_records`（23 条，其中 1 条误入的 GAD-7 记录已自动归位至 `scale_03_gad7`）、`gad7_records`（8 条）、`scl90_records`（4 条）、`sds_records`（1 条）、`sas_records`（2 条）与 `general_scale_records`（6 条）共 44 条历史记录完整迁移至对应新表；同步更新监控 RPC `get_site_monitor_feed` 汇总全部 46 张新表后，安全删除上述 6 张旧表。
- **前端数据库路由升级（`js/scale-db.js`）**：新增 `SCALE_TABLE_MAP` 与 `resolveScaleTable()` 将 46 项量表及旧别名 `PROMIS-Dep-8a` 精准路由至对应独立表，并通过线上匿名写入与防读取（HTTP 401）实测验证。

## [2026-12-15] 全部五篇专栏文章统一 GB/T 1.1 多级序号、署名与排版规范
- **统一国标多级序号体系**：全部 5 篇专栏文章统一采用 GB/T 1.1 /《心理学报》多级阿拉伯数字编号（一级 `1` 配左侧 3px 鼠尾草绿竖线、二级 `1.1` 配淡绿次级竖线与缩进字阶、三级 `1.1.1` 样式预留），清晰区分正文章节与附录（「声明」「参考文献」采用 `.section-appendix` 无序号轻分隔线样式）。
- **清理冗余行与统一作者/组件**：移除《强直性不动》开头的 `BRUMAL SPARK.` 与 `看见深渊，是为了跨越深渊` 两行；全部 5 篇文章顶部元信息、文末署名栏与 `articles/articles.json` 统一作者为「徐四」；将新两篇的阅读预警、图片图注、规范 `[1]`–`[4]` 参考文献块（`.article-refs`）与样式表彻底统一，并同步更新 `scripts/sync_wechat_article.py` 模板。

## [2026-12-15] Brumal Spark专栏新增两篇创伤机制科普并按主题脉络排序
- **收录两篇站内原创专栏文章**：同步《强直性不动：当身体替你按下暂停》（`articles/tonic-immobility-trauma.html`，本地化配图 4 张）与《记忆碎片化：为什么受害者会记不清细节？》（`articles/memory-fragmentation-trauma.html`，本地化配图 6 张），清理残留外源 `alt` 并补充 `sitemap.xml` 收录。
- **按文章类别脉络纯排序（不展示分类标签）**：在 `articles/articles.json`、`articles.html` 与 `index.html` 中统一将全部 5 篇专栏文章按「性侵害事发前识别（熟人强奸）→ 事发时生理反应（强直性不动）→ 事发后神经编码（记忆碎片化）→ 援助者次级创伤防护（替代性创伤）→ 临床女性医护职场安全前沿（APA2026快报）」顺序排列，同时修复 `scripts/sync_wechat_article.py` 独立文章页 `../js/site-tracker.js` 相对路径、首页卡片 `<h3>` 层级与主题排序保持逻辑。

## [2026-12-15] 首页五大色块专属底纹与量表预览区精简
- **五大主卡统一精细木刻版画暗纹**：为其余四张色块主卡绘制并优化了与「Brumal Spark专栏」紫色版画同等精细排线密度的黑白木刻/铜版画底纹（`img/wm-scales.jpg` 心理测量题板/圆规/沙漏、`img/wm-archive.jpg` 典籍书架/展开古卷/羽毛笔、`img/wm-afghan.jpg` 法律之剑/正义天平/崩裂锁链、`img/wm-nepal.jpg` 崩裂雪峰/山洪泥石流/枯树），统一采用 `mix-blend-mode: screen` 与柔和边缘渐隐融入五大代表色块，在保持高细节质感的同时确保白色标题清晰可读。
- **首页量表预览区精简为单行三卡**：将 `#scales` 缩减为「DSM-5-TR 一级跨诊断症状自评量表 (成人版)」「SCL-90 症状自评量表」与「浏览全部量表」三张代表卡片，并将 `.tilt-grid` 调整为 `auto-fit` 使单行卡片均匀铺满视觉宽度。

## [2026-12-15] 首页五大主卡统一为秩序色块并重排顺序
- **去繁就简为五大代表色块**：将首页五张主卡由实景/插图统一改版为同款分层渐变光泽色块，按光谱与象征语义有序过渡：沉稳墨松绿（量表聚合）→ 沉稳午夜藏青（资料收录）→ 公众号主题深紫（Brumal Spark专栏）→ 斗争暗绯红（End gender apartheid）→ 悼念冥灰黑（Nepal disaster relief），并保留柔和 3D 倾斜与鼠标跟随柔光；原 `img/` 目录下图片按约定全部保留未删除。
- **全页内容秩序统一**：同步调整首页右上角导航、首屏五大主卡与下方板块顺序为「量表聚合 → 资料收录 → Brumal Spark专栏 → End gender apartheid → Nepal disaster relief」。

## [2026-12-15] 首页五大主卡改版、资料收录重构与 Brumal Spark专栏更名
- **抹去心理学与精神医学知识脉络**：下线 `knowledge.html`，移除全站导航、首页与 `sitemap.xml` 中的「知识网络」入口。
- **「资料收录」升级为独立门户大卡并拆分 DSM / ICD**：将原「知识整理与诊断手册」更名为「资料收录」，新增古石刻神庙拱门大卡（`img/card-archive.jpg`），全站右上角导航同步更新为「资料收录」；首页「资料收录」区拆分为 DSM-5 与 ICD-11 两张独立卡片，并从 `manuals.html` 移除二者差异对比表。
- **更名「Brumal Spark专栏」并更换紫色版画大卡**：全站导航、首页大卡、归档页及同步脚本统一更名为「Brumal Spark专栏」；首页专栏大卡背景更换为紫色版画插图（`img/card-brumalspark.jpg`），在不改变字体与白色字色的前提下通过局部深紫暗角遮罩与柔和投影保证清晰可读。
- **精简阿富汗与尼泊尔公益入口**：移除首页下拉区的「End gender apartheid」与「尼泊尔灾后援助」二级卡片区，由门户主卡直达对应页面；首页右上角导航同步改为英文「Nepal disaster relief」。

## [2026-12-15] 本地缓存、提交竞态与无障碍边界细节修复
- **本地缓存与提交链路加固（`scale.html`、`js/scale-cache.js`、`js/scale-db.js`）**：提交时对量表键、配置与作答数组做快照并校验 `loadSeq`，防止云端写入等待期间切换量表导致串写或覆盖新量表界面，并在 `loadScale` 同步重置提交按钮状态；新增 `getUsableCachedRecord()` 逐题校验缓存分值是否匹配当前题本合法选项，避免题库更新或损坏记录生成异常报告；`saveLocalResult()` 拒绝空数组或含 `null`/非数值的未完成作答，并在新旧键名（`PROMIS-Dep-8a`/`PROMIS-Dep-8b`）并存时按 `savedAt` 保留较新记录；无痕模式或存储受限时明确提示用户及时导出；`?view=last` 在无可用缓存或非法量表键下优雅回退并清理参数，`popstate` 完整同步前进/后退的 `?view=last` 报告视图；`saveScaleRecord()` 增加 15 秒 `AbortController` 请求超时防止网络卡死。
- **目录检索与键盘无障碍优化（`scales.html`、`scale.html`、`index.html`）**：`scales.html` 关键词检索仅索引卡片静态文本，避免动态注入的「已完成」与上次严重度摘要干扰搜索；删除单条/清空本地记录与清除缓存提示后自动将键盘焦点转移至相邻按钮、检索框或重测按钮，避免焦点丢失；`index.html` 第三、四张英文主卡补齐 `lang="en"` 并在 `<br>` 后保留空格，优化读屏器断词与语种朗读。

## [2026-12-13] 测评结果本设备本地缓存与上次报告快速回看
- **新增浏览器本地缓存模块 `js/scale-cache.js`**：零依赖 ES Module，使用 `localStorage`（键名 `innersparx_scale_results_v1`）按量表保存当前设备的最近一次作答数组与核心摘要（自动兼容旧键 `PROMIS-Dep-8a` -> `PROMIS-Dep-8b`，并在隐私模式或存储受限时静默降级）。
- **测评页 `scale.html` 自动缓存与免重做回看**：每次提交测评时自动写入本设备本地缓存；下次打开同一量表若检测到已有缓存，将在顶部显示「本设备已保存您上次的评估结果」提示条，点击「查看上次评估报告」或经 `?scale=<KEY>&view=last` 访问即可直接由前端计分引擎重现完整临床报告并支持导出离线 HTML/CSV（零云端重复写入），同时提供「重新测试」与「清除本量表本地缓存」操作。
- **目录页 `scales.html` 本设备测评记录与状态同步**：当本设备存在本地记录时，在目录顶部展示「本设备近期测评记录」面板（按时间倒序展示得分、严重度、「查看上次报告」直达链接、单条删除与二次确认「清空全部本地记录」），并同步在对应量表卡片上展示「已完成」徽标与上次日期/结果摘要（支持浏览器返回 `pageshow` 与跨标签 `storage` 实时刷新）。

## [2026-12-13] 全站 26 项深度审计细节修复与无障碍/导出加固
- **修复核心功能与埋点缺陷**：将 `scale.html` 误置于离线导出模板中的 `site-tracker.js` 移至测评页 `<script type="module">` 之前；修复 `assembleExportCsvRows()` 误过滤 16 项 DSM-5-TR 量表 CSV 明细表头的问题并补全子维度 `csvCell` 转义；修正 `404.html`（`/js/site-tracker.js` + OG 元标签）及 `scripts/sync_wechat_article.py` 根目录 `articles.html` 埋点路径、移除未使用 `tag_esc` 并取消重跑图片时的 `rmtree` 覆盖；为 `loadScale()` 增加 `AbortController` + 请求序号竞态防护、`pushState`/`popstate` 浏览器前进后退同步、非法 `?scale=` 参数回落提示以及本地「重新测试」零重复请求重置；为 `site-tracker.js` 与 `scale-db.js` 增加本地预览环境（`localhost`/`127.0.0.1`/`file:`）默认静默保护。
- **统一命名、文案、数值与题库细节**：依据 APA 原版 PDF 核验结果将 `PROMIS-Dep-8a` 更名为 `PROMIS-Dep-8b`（保留旧键名自动别名兼容）；统一 `BPRS` 名称为「简明精神病评定量表 (BPRS 18 项版)」、更新 `scale.html` 描述为 46 项、补全 `manuals.html` DSM-5 第 21 章英文名、同步 `nepal-aid.html` 外交部英文口径与 `resources.html` Learn Afghanistan 间歇维护备注、校准 3 篇专栏文章预计阅读时长；统一 `SCL-90` 主表 `gsi`/`psdi` 为 `.toFixed(2)`；统一 6 份 DSM-5-TR 中文题库标点/括号/空格与同族选项用词，清理 `catalog.json` 遗留字段及全站 CRLF 换行符。
- **完善离线报告、移动端与无障碍体验**：为离线 HTML 报告补齐 `viewport`、完整报告样式类、高对比度白底打印规则及绝对路径二级量表链接；统一全站标题层级（`articles.html` 卡片 `<h2>`、报告分节 `<h2>` 与单 `<h1>`）、修正 `<fieldset>/<legend>` 嵌套结构、移除大块 `aria-live` 过度播报并补齐焦点转移、优化手机端单行横滑导航与 10 字选项纵排阈值、补全 `knowledge.html`/`scales.html` `aria-pressed`、统一全站导航顺序与 `sitemap.xml` 字段风格。

## [2026-12-13] 收录 20 项 DSM-5-TR 授权中文成人自评量表与全站 46 项统一重分类
- **归档全部 68 份 APA DSM-5-TR 官方 PDF**：从 APA 官方评估页面完整下载 7 大类 68 份 PDF 至 `docs/dsm5tr-measures/` 并生成元数据索引 `manifest.json` 与 `README.md`。
- **录入 20 项成人自评量表（严格采用 APA 官方授权中文成品译本）**：采用北京师范大学王建平教授团队与北京大学钟杰副教授团队「DSM-5 在线量表修订项目小组」APA 官方授权中文译本，零自译录入 20 项去重成人自评量表（`DSM5-L1-Adult`、`PROMIS-Dep-8a`、`PROMIS-Ang-5a`、`ASRM`、`PROMIS-Anx-7a`、`PHQ-15`、`PROMIS-Sleep-8b`、`FOCI-B`、`NIDA-ASSIST`、6 项成人焦虑/恐惧障碍严重度量表、`NSESSS-PTSD`、`NSESSS-ASD`、`DES-B`、`PID-5-BF`、`PID-5-Full` 220 题）；`WHODAS 2.0` 因 WHO 明确限制电子化且无公开免费官方简体中文完整文本，按原版 PDF 留存于 `docs/dsm5tr-measures/04-disability-whodas/`。
- **扩展 5 类专用前端计分引擎**：在 `js/scale-scorers.js` 新增 DSM-5 Level 1 13 领域最高分与二级跳转指引、PROMIS 4 套官方 T 分查表、DSM-5 0–4 五级均分严重度、NIDA-ASSIST 10 类物质逐项独立筛查以及 PID-5 完整版 16 反向题 + 25 特质面 + APA 三元组 5 维度计分。
- **46 项量表统一重分类与 DSM-5-TR 标签/源地址**：打破 DSM 独立分区，将全部 46 项量表重整为 11 个临床与人格维度分类；为全部 21 项来自 DSM-5-TR 官网的量表（含既有 `PHQ-9`）统一添加「DSM-5-TR 收录」徽标、`scales.html` 一键筛选按钮，以及 `scale.html` 顶部与报告页脚的 APA 官方源地址与原版 PDF 链接。

## [2026-12-13] 26 项心理量表原生迁入主站与数据库安全加固
- **彻底告别 Streamlit 休眠与跨站跳转**：在主站新增原生测评页 `scale.html`、题库目录 `data/scales/`（`catalog.json` + 26 份量表 JSON）、零依赖 ES Module 计分引擎 `js/scale-scorers.js` 与只写数据库客户端 `js/scale-db.js`；将 `index.html` 与 `scales.html` 全部 26 项入口切换为站内直达 `scale.html?scale=<KEY>`。
- **核心作答体验升级**：全部量表采用单页展开配吸顶实时进度条；点击「提交问卷」存在漏答时自动平滑滚动至第一道未答题并脉冲高亮，同时提供「定位下一道未答题」快捷按钮；被试编号改为选填，留空自动记为「匿名」。
- **Supabase 全表安全加固与自动保活**：将云端 6 张活跃量表表统一收紧为「仅允许匿名 `INSERT`，禁止外部 `SELECT/UPDATE/DELETE`」，已退役 `pss_records` 彻底锁定仅后台可见；新增只读 `keepalive_ping()` RPC 并配置 `.github/workflows/supabase-keepalive.yml` 每 3 天自动保活。

## [2648259] - 2026-12-13 文献核验与全站细节检修
- **修正专栏文献引用**：经 CrossRef 核验，更正 `articles/apa2026-psychiatric-safety.html` 参考文献 `[7]` 的页码与 DOI（`23(1): 296`，`DOI: 10.1186/s12982-026-01577-y`）。
- **清理遗留元数据与路由细节**：移除 `articles/articles.json` 中遗留的 `mp.weixin.qq.com` `source_url` 与旧版 `tag` 字段并同步调整 `scripts/sync_wechat_article.py`；将 `404.html` 改为根相对路径 `/...` 以兼容深层路径 404；统一 `index.html` 5 项量表入口的 `?scale=` 大写规范键名并将顶部导航折行/横滑断点放宽至 `960px`。
- **修复交互与无障碍细节**：修复 `knowledge.html` 检索无结果时下方「跨领域关联笔记」未同步隐藏的问题；完善 `nepal-aid.html` 国内座机国际区号 `+86`、补充美国领保境外直拨专线 `+1-202-501-4444`、将 TPO Nepal 主链接指向官网 `https://tponepal.org/` 并明确 NDRRMA 7 日异议窗口表述；为 `nepal-aid.html`、`resources.html` 补齐 Open Graph 元标签，同步更新 `AGENTS.md`。

## [fd41318] - 2026-12-13
- **新增「尼泊尔灾后援助」板块与第 4 张首屏大卡**：新增高清处理封面图 `img/card-4.jpg`（标注源自 BBC News）、将首页扩充为 4 卡布局（第 4 卡仅保留主标题，无多余副标题与小字标签）、新增 `nepal-aid.html` 白底中英双语极简援助导航页（整合官方寻人/DNA/领保、维基百科及 USGS/GFZ/INGV 等数据源、MHPSS 心理热线、民间寻人站及开源协作渠道），并同步更新 `sitemap.xml` 与 `README.md`。

## [d66af96] - 2026-12-13
- **全站文案精简与版权统一**：去掉首页「选择你的入口」及主卡片/小卡片零碎编号与词语块标注；专栏卡片与归档仅保留日期；将「专业心理测量矩阵」等改写为更朴实简洁的「在线标准化心理测量工具」；全站 10 个页面（含 `404.html`、`resources.html`）与公众号同步脚本统一版权声明。

## [54ff578] - 2026-12-12
- **精简量表矩阵至 26 项全可在线作答量表**：按用户确认下线 5 项不能作答的官方渠道说明卡（`MMPI-2`、`MMPI-2-RF`、`EPQ`、`BarOn-EQi`、`Raven-SPM`）及替代量表 `OEJTS`、`PID-5-BF`；同步简化「大五人格量表 (Big Five)」「霍兰德职业兴趣测验 (RIASEC)」「九型人格量表 (Enneagram)」名称，并将对应分类整理为「情绪智力」。

## [60d5616] - 2026-12-12

### 重大改版与新增板块
- **全面视觉与无障碍修复（BUG 1-4, 10-26）**：修复移动端汉堡/横向导航折行遮挡、卡片字阶、`rel="noopener noreferrer"`、语义化标题层级（`h2`/`h3`）、`404.html`、`favicon.svg`、`robots.txt`、`sitemap.xml` 与空状态回退处理。
- **独立门户专栏重写**：彻底移除所有 `mp.weixin.qq.com` 外部跳转链接及微信排版尾注，将 3 篇历史文章（《熟人强奸：心理操控如何一步步吞噬你的边界》《精神科患者安全研究新视野与 APA 2026 前瞻》《临床与咨询中的替代性创伤防护》）按门户深墨绿/米白统一风格重构为站内独立专栏页，同步更新 `articles.json` 与 `scripts/sync_wechat_article.py`。
- **下线已完成调研项目**：从首页与量表矩阵撤除“精神科医护调查问卷（PSS）”入口。
- **新增个人知识网络（`knowledge.html`）**：系统化梳理心理学、精神医学、心理测量学与计算科学（NLP/AI 交叉）五大学科集群共 24 项核心知识节点，严格脱敏，不包含任何个人身份或隐私信息。
- **新增 DSM-5 与 ICD-11 诊断分类参考（`manuals.html`）**：整理 DSM-5 全 22 章结构索引、APA 官方免费评估工具入口、WHO ICD-11 官方浏览器与 2024 CDDR（`CC BY-NC-SA 3.0 IGO`）官方下载出处及跨体系对比。
- **量表矩阵升级至 33 项（`scales.html`）**：完整对齐量表平台 `data/catalog.json`，新增八大分类导航按钮、施测模式筛选（自评/临床他评/官方渠道）与实时关键词检索。

## [8fa7cb8] - 2026-12-01
- 按私有项目要求更新 `README.md` 与 `AGENTS.md`，明确版权声明与仓库可见性规范。

## [da01033] & [052f9b8] - 2026-11-29
- 新增阿富汗女性权益行动页 `resources.html`（保持白底高可读性极简排版）并更新首页暗红入口卡片。

## [0552c16] & [31c6d3a] - 2026-08-06
- 接入精神科医护调查问卷（PSS）入口，并在首页补充技术支持联系信息。

## [6f6fcc0] - 2026-08-05
- 个人门户深墨绿黑视觉改版，首页三卡布局与量表页风格统一。

## [b761278] & [0234e5e] - 2026-08-01 至 2026-07-31
- 补充《替代性创伤》《熟人强奸》等 BrumalSpark 专栏内容入口。

## [8b5b4dd] - 2026-07-24
- 重构首页模块顺序，开辟独立 `scales.html` 次级页面并配置 URL 参数分流；全面清理页面 emoji。

## [034a699] - 2026-07-21
- 配置自定义域名 `CNAME`（`innersparx.xyz`）并初始化静态站点基础结构。
