# AGENTS.md - InnerSparx 个人网站

## 项目说明

这是 innersparx.xyz 个人网站的静态源码（GitHub Pages）。修改任何页面后，按"提交流程"推送即可上线。

## 硬性规则

1. 全站使用中文，禁止任何 emoji。
2. 视觉统一：深墨绿黑背景、米白文字、华文中宋字体；暗红色卡片专用于 End gender apartheid 入口。
3. 提交流程固定为：
   ```
   git add .
   git commit -m "描述改动内容"
   git pull origin main --rebase
   git push -u origin main
   ```
4. 不修改 `CNAME` 文件；不删除 `img/` 目录下的图片。
5. `resources.html` 与 `nepal-aid.html` 是白底极简链接页（后者为中英双语公益援助导航），增删链接直接编辑其中列表即可，不引入前端框架。

6. 所有公开页面严禁出现个人真实姓名、学校、城市、个人病史、用药记录、日记等隐私信息；`target="_blank"` 外链必须包含 `rel="noopener noreferrer"`。

## 提醒

- 专栏文章已完全独立于公众号排版与域名：不再保留指向 `mp.weixin.qq.com` 的跳转链接，所有文章均以深墨绿黑 + 米白 + 华文中宋风格存于 `articles/<slug>.html`，配图存于 `img/articles/<slug>/`。
- 全部 46 项量表已原生内置于主站 `scale.html?scale=<KEY>`（按 11 大临床与人格维度统一归类，其中 21 项标注「DSM-5-TR 收录」并附 APA 官方源地址链接；题库位于 `data/scales/`，前端计分、本地结果缓存与只写 Supabase 客户端位于 `js/scale-scorers.js`、`js/scale-cache.js` 与 `js/scale-db.js`；68 份 APA 官方原版 PDF 归档于 `docs/dsm5tr-measures/`），不再跳转到外部 Streamlit 应用。
- Supabase 云端已按 11 大临床分类为全部 46 项量表分别建立 46 张独立数据表（`scale_01_*` 至 `scale_11_*`），统一采用仅允许匿名 `INSERT` 且带字段完整性校验的严格 RLS 策略（禁止外部 `SELECT/UPDATE/DELETE`），并由 `.github/workflows/supabase-keepalive.yml` 每 3 天调用只读 `keepalive_ping` RPC 保活。

## 公众号文章同步规范

当用户提供微信公众号文章链接（`https://mp.weixin.qq.com/s/...`）要求同步到个站时，执行：

```bash
python scripts/sync_wechat_article.py --url "<文章链接>"
```

脚本会自动：
1. 抓取文章标题、发布日期、摘要与正文，剔除 emoji 与微信冗余内联样式；
2. 将正文图片下载到 `img/articles/<slug>/` 并改写为本地相对路径（防盗链与防失效）；
3. 按深墨绿黑 + 米白 + 华文中宋书香风格生成独立站内阅读页 `articles/<slug>.html`；
4. 更新 `articles/articles.json`、`articles.html` 归档页与 `index.html` 的 `#brumalspark` 卡片区。

同步完成并检查无误后，按上方固定 Git 提交流程推送到 `main` 上线。
