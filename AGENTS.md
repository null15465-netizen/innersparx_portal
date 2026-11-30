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
5. resources.html 是白底极简链接页，增删链接直接编辑其中列表即可，不引入前端框架。

## 提醒

- 公众号文章链接指向 mp.weixin.qq.com，保持原样。
- 量表卡片链接指向 Streamlit 云端应用，带 `?scale=` 参数直达对应量表。
