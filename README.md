# 千年回响 · 应县木塔旅游形象的投射与感知

[打开作品](https://hanyuejin519-beep.github.io/yingxian-pagoda/) · [一木成塔](https://hanyuejin519-beep.github.io/yingxian-pagoda/#assembly) · [双层知识图谱](https://hanyuejin519-beep.github.io/yingxian-pagoda/#graph)

一座木塔，报道怎么写，游客又记住了什么？《千年回响》丹青长卷版从 10,927 条携程点评组成的光点木塔开始，比较 2024—2026 年的 63 篇应县木塔专题报道与 9,363 条同期去重评论。

沿着水彩斗拱与佛宫寺山水长卷，滚动阅读报道和游客原句。进入知识图谱，可查阅 353 个节点、456 组关系与 802 条引文。图谱中的点评来自分年抽读和专题增补的 325 条样本，各项分析口径见站内数据档案。插图为艺术示意。

## 发布与更新

GitHub Pages 从 `main` 分支的 `/docs` 目录发布。修改后将更新提交并推送到该分支，等待 Pages 构建完成即可。保持仓库名和发布目录不变可以沿用分享链接。

| 路径 | 用途 |
| --- | --- |
| `docs/index.html` | 塔下众声、报道里的塔、游客眼中、用词对照、知识图谱和走进木塔 |
| `docs/museum/art/` 和 `docs/museum/form/` | 插画、摄影及结构分层图 |
| `docs/museum/live/` | 塔之形内嵌的 WebGL 模型与控制脚本 |
| `docs/museum/interior.html` 和 `docs/museum/scene/` | 一木成塔、完整三维展厅、模型分片和实景对照图 |

## 本地预览

在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1 --directory docs`，然后用支持 WebGL 的新版浏览器打开 [本地预览](http://127.0.0.1:8000/)。展厅需要通过 HTTP 或 HTTPS 读取模型分片。
