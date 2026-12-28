# 拾月野人

首页和碰爪校园的入口页由 GitHub Pages 托管。碰爪校园的登录、API 与 PostgreSQL 由独立后端承载。运行 `node server.mjs` 可以在 `http://127.0.0.1:4173` 预览，含使用 SQLite 保存的留言。需要 Node.js 24。

要把留言接到公开站点，将 `server.mjs` 部署到有持久化磁盘的 Node.js 服务。在服务环境中设置：

- `HOST=0.0.0.0`，以及托管方提供的 `PORT`。
- `GUESTBOOK_DATA` 指向持久化数据目录。
- `GUESTBOOK_ORIGIN=https://emin2008cym.github.io`。
- `GUESTBOOK_ADMIN_SECRET` 设置为站主单独保存的随机口令。

在 `index.html` 的 head 中加入 `<meta name="guestbook-api" content="https://你的留言服务/api/comments">`。使用页面上的「站主管理」输入口令后可删除留言。请勿把管理口令写进 HTML 或提交到仓库。

「日落唱片」当前使用原创无歌词配乐。「碰爪校园」当前显示登录服务状态，正式服务可用后将该入口接到现有应用的登录页。两款光标的原版云试玩入口在「体验产品」。服务可用时把 `index.html` 的 `cloud-play-url` 填为云端 HTTPS 入口。网页按产品附加 `app=cat` 或 `app=liang`。云端负责分配独立 Windows 会话，入口暂缺时产品卡显示未开放。桌面商品仍可从小店前往。
