# tdwhere 首页交互样片

[独立 HTML](/workspace/Quiet/Home.html) · [桌面全景](/workspace/Quiet/Home.png) · [手机全景](/workspace/Quiet/Phone-Home.png)

沿用[四间](../cube-four/README.md)的三维房间、花枝和水面。此目录只制作首页和交互，保留现有正式站点、项目内容和旧样片。HTML 内嵌网格、材质、字体和加载时显示的全景。查看场景需要 WebGL 2，访问项目和文章需要网络。

## 交互

- 远看时，顶部只有手写签名。水平拖动或左右方向键旋转，正方体保持在原来的距离。底部居中保留「手记」与「关于」，字号为 14 至 15 像素。Tab 键仍可逐一聚焦项目链接。
- 点正方体的一面会将该面转正并靠近。点签名靠近当前面。滚轮、上下滑动、双指和上下方向键改变距离，滚动本身不打开链接。
- 签名使用较细的手写笔画。近看时，顶部切换成当前项目的名字。再点房间或名字进入项目。点左上角箭头、近景空白处或按 Esc 退远。
- 全景下，花冠可以触发落花和新一轮开放。木干与「关于」通往同一地址。点正方体的倒影或「手记」打开博客。水面其他位置可以留下涟漪。
- 水面与房间自动播放。全景的花枝在盛放状态停留 22 秒，然后自然落花、再次开放。系统偏好减少动态时默认停止自动播放，点击花朵切换花期静帧。没有 WebGL 2 时保留文字链接。
- 站内页面沿用仓库声明的 GitHub Pages 基址，Exodus 采用项目资料中的 GitHub 仓库。独立样片在离开时保存当前面的角度、距离和花期，供浏览器后退时使用。过场在切换地址前结束。当前没有把目标页面打包进样片。

## 构建与验证

在此目录运行，依赖仓库中的 three、esbuild、puppeteer-core 和系统 Chromium。

```sh
mkdir -p /workspace/Quiet
node build.mjs
node check.mjs
PHONE=1 node check.mjs
node journey.mjs
```

check.mjs 以 1080 × 780 和 390 × 844 两种尺寸测试，使用减少动态模式便于复现机位。journey.mjs 在本机拦截出站导航，以空白目标页测试 URL 交接和返回状态。不验证线上内容可用性。软件光栅化的帧率不代表真机性能。

## 资源

- [Homemade Apple](https://fonts.google.com/specimen/Homemade+Apple) 用在签名和大小写混排的项目名。[DM Mono](https://fonts.google.com/specimen/DM+Mono) 用在全大写标题。两份字体来自 Google Fonts。
- 中文沿用原站的 [LXGW WenKai](https://www.npmjs.com/package/lxgw-wenkai-webfont)，取 1.7.0 中的 117 和 118 两个字库分片。
- 图标沿用 Lucide。字体、图标及 Three.js 的许可随 HTML 一并交付。场景资产出处见四间、夜水与花枝的文档。
