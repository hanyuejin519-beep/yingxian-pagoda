# 千年回响 · 应县木塔旅游形象的投射与感知

[打开作品](https://hanyuejin519-beep.github.io/yingxian-pagoda/) · [一木成塔](https://hanyuejin519-beep.github.io/yingxian-pagoda/#assembly) · [双层知识图谱](https://hanyuejin519-beep.github.io/yingxian-pagoda/#graph)

报道里的木塔，和游客记住的一样吗？10,927 条携程点评组成了开场的木塔。从一条写到“明五暗四”的点评进入三维模型，看斗栱与榫卯怎样被写成来应县的理由，再对照 2024—2026 年的 63 篇专题与 9,363 条同期去重点评。

「知识图谱」展示五个专题，并可通过原文索引查阅 802 条关系证据。点评取自分年抽读和专题增补的 325 条，详情见站内研究方法。

## 发布与更新

GitHub Pages 从 `main` 分支的 `/docs` 目录发布。修改后将更新提交并推送到该分支，等待 Pages 构建完成即可。保持仓库名和发布目录不变可以沿用分享链接。

| 路径 | 用途 |
| --- | --- |
| `docs/index.html` | 众声成塔、塔之形、塔之声、投射与感知、知识图谱和游览启示 |
| `docs/museum/art/` 和 `docs/museum/form/` | 插画、摄影及结构分层图 |
| `docs/museum/live/` | 塔之形内嵌的 WebGL 模型与控制脚本 |
| `docs/museum/interior.html` 和 `docs/museum/scene/` | 一木成塔、完整三维展厅、模型分片和实景对照图 |

## 本地预览

在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1 --directory docs`，然后用支持 WebGL 的新版浏览器打开 [本地预览](http://127.0.0.1:8000/)。展厅需要通过 HTTP 或 HTTPS 读取模型分片。
