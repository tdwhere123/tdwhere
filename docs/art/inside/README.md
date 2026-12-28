# 房间与项目首屏

[交互版](/workspace/Inside/Home.html) · [运镜与页面衔接](/workspace/Inside/Passage.mp4) · [工坊顶面前后对照](/workspace/Inside/Roof.jpg)

本轮基于[上一版](../portal/README.md)修订。首页、三维资产和项目内容都编进 Home.html。保留正式站点入口、旧样片和旧的独立交付物。桌面和手机支持 WebGL 2 时，可旋转、靠近、再次点击开口或项目名。进场途中按 Esc、轻点画面或向回滚动可原路退回。进入正文后可点击左上角箭头或用浏览器后退。减少动态模式直接切换到内容。手记、关于和后续站外链接需要网络。

## 当前站点入口

网站根路径加载 [枕水](../rest/README.md)。Studio.tsx 将全屏场景和阅读页的样式、镜头及键盘事件隔开。Vite 通过 scripts/studio.ts 处理 shell.html，模型、纹理和交互工作区分别加载。旧海面仍可在 `/painting` 打开。首页和项目页按部署目录解析链接，开发环境使用 `/`，生产预览使用 `/tdwhere/`。

在支持 WebGL 2 的浏览器中，从第二个房间进入夜车，再滚动到工作区。点左上角返回，镜头应回到同一个房间。禁用 WebGL 时显示同一场景的静态图和四个项目链接。两种模式都能从手记和关于回到首页。独立下载版仍由 build.mjs 打包。

## 检查到的画面问题

- 竖屏推进时，工坊大窗上缘直接通向环境贴图。structure.js 在三维房间中添加顶板、窗楣、檐口、侧墙延伸和横梁，按窗向计算明暗。对照图左边是旧镜头，右边为修订后。两张均为 390 × 844 视口、路径进度 45%，轨迹与视野也有调整。
- 三个 Cycles 视点的颜色采样会把前景的亮色混到被遮挡的物体上。现在靠近时检查邻近的四个深度样本，越过遮挡的采样降权。夜车的桌面近景逐渐切换为木纹与灯光着色。工坊、控制室的机位稍早停下，保留齿轮和屏幕的边界。
- Alaya 水里看向树冠的角度较陡，原贴图被拉成竖条。改用角度映射并减小水面扰动，保留光源、窗和桌椅的反射。
- 三维房间沿用[四间](../cube-four/README.md)的网格与光照。照明仍是烘焙光色和程序材质的混合，原视点都看不到的区域只有近似颜色。共享着色器在 cube-blue 和 cube-four 内，重新生成历史样片也会使用新着色器。

## 交接

镜头尚余 0.38 秒时开始显露正文，用 1.14 秒完成。handoff.js 和 transition.js 共享进度，按房间选择灯影扩散、夜车镜头交接、扫描线向两边展开或侧光扫过。视角保持在同一个三维场景中，直到页面覆盖视口。正文挂载前进度不会越过交接点。退出时反向播放并卸载阅读页面。夜车在镜头停稳后交给滚动控制。Alaya 与 do-it 在首屏右边留下房间的局部影像。

独立阅读层由 bundle.mjs 编译。它复用仓库的 Alaya、Exodus、SENTINEL 和 do-it React 页面，带轻量返回导航。Exodus 的产品介绍参考[项目 README](https://github.com/tdwhere123/Exodus#readme)，保留 GitHub 链接。这个首屏供本地样片试读。独立样片没有部署到线上。

## 复现和验证

从本目录执行。Node.js 依赖沿用仓库安装，检查使用 Chromium 与 FFmpeg。

```sh
mkdir -p /workspace/Inside
node build.mjs
node verify.mjs
node journey.mjs
PHONE=1 ROOMS=3 TIMES=.45,.59,1 node capture.mjs
node film.mjs
```

- verify 检查四个宽高比下的开口、视差、逆向行程和正文就绪前的等待。
- journey 在本机 HTTP 下检查触屏模拟、四间房进入和后退、Alaya 页内跳转、减少动态、do-it 交接时按 Esc 和完整进出。
- film 以固定时间步进三维镜头并截取实际阅读层，预览首屏时使用浏览器的减少动态模式以固定原项目的独立画布。短片不代表设备帧率。
- 本轮验证使用 Chromium 软件渲染。未测实体手机、外部链接可达性和长时间 GPU 性能。受当前受管浏览器设置影响，直接用 file 协议打开未验证，可用本地 HTTP 服务预览。

## Exodus 项目页

[单页](/workspace/Exodus11/Exodus.html) · [从枕水进入](/workspace/Exodus11/Home.html) · [审批结果](/workspace/Exodus9/Summary.png) · [工作区](/workspace/Exodus9/Project.png) · [评审与文稿](/workspace/Exodus9/Review.png) · [手机排版](/workspace/Exodus9/MobileProject.png)

项目列表和夜车的阅读层共用 `src/atelier/pages/Exodus.tsx`。主站路径为 `/exodus`。三维样片可用 `Home.html#exodus` 从夜车开始。

- 项目定位、客户端和启动方法参考 [Exodus README](https://github.com/tdwhere123/Exodus)。[产品决定](https://github.com/tdwhere123/Exodus/blob/main/.do-it/specs/product.md)区分了持久身份与二期的 Alaya 记忆接入。[会话行为](https://github.com/tdwhere123/Exodus/blob/main/.do-it/specs/conversations.md)说明 Room 收件人、由 Bot 派发 Worker、从已完成回合分叉等规则。页面不宣称全部平台已完成验收。
- 车窗中的画作收至演示外围。第一组是 Mira 的主会话和事项列表，第二组由 Ren 提交匿名汇总的审批，第三组是论文讨论群和文件浏览器。访客可以打开事项、分支、Worker 和文件，手机可点产品右上角的工作台图标查看右侧窗口。
- [构建与同步说明](./exodus-desk/README.md)记录 [ExodusAppWorkspace](https://github.com/tdwhere123/Exodus/blob/0bb8ea17c96dac66947de9e720ca153926ddce07/apps/web/src/shell/ExodusAppWorkspace.tsx) 的版本、组件与数据适配。上游更新 Bot 后，用 npm run sync:exodus 指定对应源码目录重建。
- 《雨声与词语回忆》是虚构的研究案例。对话、预实验记录和论文仅作界面演示。没有模型请求或文件写入。
- 点击夜车时，`passage.js` 把视点带到座位。嵌入的阅读页通过 iframe 上的 `drawTrain` 使用父页面现有的场景和 WebGL 上下文。直接打开单页或主站路由时，`solo-train.js` 按需加载同一组网格、材质和光照。`exodus.webp` 仅供项目列表和加载时使用。
- 向下滚动两屏完成转场。`train-view.js` 从座位朝窗玻璃推进，同时抬高视点越过灯罩。窗外的海景和 `home-painted.webp` 是同一张图。接近玻璃时 `outside.js` 收敛流动、暗角和取景比例。`src/atelier/exodus/passage.ts` 以相同的投影尺寸接手，叠加现有笔触高度图和纸纹，按页面实际插图位置收小。画幅停稳后阅读页随普通滚动继续。向上滚回座位，再上滑滚轮或向下拉可回到方块。键盘 Tab 可选择直接阅读。减少动态或单页 WebGL 不可用时直接展示纸面。
- `verify.mjs` 检查四种屏幕比例下的座位和玻璃投影。`exodus.mjs` 用实际点击和滚动检查视点、插图、事项、分支、Worker、群聊、放大收起、文件树与 Markdown 阅读、切换语言与后退。受限于软件渲染，连续慢帧时暂停静止视点的自动刷新，保留滚动控制。
- 手写标题取自本项目的 Homemade Apple 字体，字形子集与授权见 `src/assets/projects/exodus-title.woff` 和 `public/exodus-title-license.txt`。主站保留原有三个水下场景，项目列表把 Exodus 排在 Alaya 后。枕水首页沿用四个房间。

从本目录构建单页和包含全部房间的独立文件，两个文件写在同一目录下。

```sh
mkdir -p /workspace/Exodus11
node build.mjs --rest /workspace/Exodus11/Home.html --exodus
node verify.mjs
OUT=/workspace/Exodus11 node exodus.mjs
OUT=/workspace/Exodus11 node journey.mjs
```
