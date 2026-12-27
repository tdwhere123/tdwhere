# tdwhere 三维首页研究

当前版本在 [inside](inside/README.md)。这份样片包含花枝与水面、四个可转动的房间、可逆的进场镜头和项目阅读页。正式站入口仍在 `src/atelier`。Alaya、SENTINEL 和 do-it 共用正式站的项目组件，Exodus 是独立样片中的介绍页。

在仓库根目录用 Node.js 22 或更高版本构建单文件预览。

```sh
npm ci
mkdir -p .manual-test/inside
node docs/art/inside/build.mjs "$PWD/.manual-test/inside/Home.html"
node docs/art/inside/verify.mjs
python3 -m http.server 3000 --bind 127.0.0.1 --directory .manual-test/inside
```

访问 [本地样片](http://127.0.0.1:3000/Home.html)。需要 WebGL 2，外链需要网络。横拖换面，点击靠近，再点一次进入。途中按 Esc 可原路返回。

- [水与投影](water-and-projection.md) 和 [项目笔记](portfolio-notes.md) 记录设计讨论。
- [夜水](cube-blue/README.md)、[四间](cube-four/README.md)、[首页交互](window/README.md) 和 [进场镜头](portal/README.md) 记录模型、灯光、资产来源和各轮实验。
- 研究目录之间共用资产，构建时保留目录结构。历史文档中 `/workspace/` 开头的链接指向制作环境中的渲染、录像或工程文件。仓库保存构建样片需要的资源。
