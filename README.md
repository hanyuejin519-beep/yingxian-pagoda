# 千年回响 · 应县木塔

从木塔的形制和保护记录出发，对照媒体报道与游客评论，看看一座木塔在人们心中留下了怎样的印象。

五章依次为「塔之形」「塔之危」「塔之声」「塔之感」「塔之问」。第一章可以旋转、分层观察木塔，也可以进入完整的三维展厅。

## 发布与更新

GitHub Pages 从 `main` 分支的 `/docs` 目录发布。修改后将更新提交并推送到该分支，等待 Pages 构建完成即可。保持仓库名和发布目录不变可以沿用分享链接。

| 路径 | 用途 |
| --- | --- |
| `docs/index.html` | 封面、五章正文、图表、样式及交互逻辑 |
| `docs/records.html` | 保护档案 |
| `docs/museum/art/` 和 `docs/museum/form/` | 插画、摄影及结构分层图 |
| `docs/museum/live/` | 第一章内嵌的 WebGL 模型与控制脚本 |
| `docs/museum/interior.html` 和 `docs/museum/scene/` | 完整三维展厅、模型分片和实景对照图 |

## 本地预览

在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1 --directory docs`，然后用支持 WebGL 的新版浏览器打开 [本地预览](http://127.0.0.1:8000/)。展厅需要通过 HTTP 或 HTTPS 读取模型分片。
