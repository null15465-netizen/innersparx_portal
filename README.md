# InnerSparx 个人网站

个人工作站网站，线上地址：[https://innersparx.xyz](https://innersparx.xyz)，由 GitHub Pages 托管，域名注册在阿里云。

## 页面结构

- `index.html`：首页。三大门户卡：量表聚合、公众号特辑、End gender apartheid 行动直达站；下方为量表卡片、文章卡片与个人手记区块。
- `scales.html`：量表聚合次级页，分类卡片跳转到量表平台的直达链接（`?scale=...`）。
- `resources.html`：End gender apartheid 白底链接直达页，纯静态，增删链接直接编辑本文件。
- `img/`：门户卡片图片。
- `CNAME`：域名绑定文件（innersparx.xyz），勿删除。

## 部署

- 推送到 `main` 分支后，GitHub Pages 自动发布，一般 1-3 分钟生效。
- 本地看到旧页面时先硬刷新（Ctrl+Shift+R）或开无痕窗口验证。

## 内容约定

- 全站中文、禁 emoji；深墨绿黑底 + 米白字 + 华文中宋。
- 公众号文章与全部页面内容为作者原创，版权归作者；本仓库为私有项目，未经作者许可不得复制或分发。
- 注：本仓库因使用 GitHub Pages（免费版）而保持公开可见；网站内容本身即公网可访问，若想彻底隐藏仓库，需迁移 Pages 托管或升级 GitHub Pro。
