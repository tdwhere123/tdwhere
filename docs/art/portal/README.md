# 从正方体进入房间

[四段镜头](/workspace/Portal/Passage.mp4) · [单文件首页](/workspace/Portal/Home.html) · [含站内项目页的本地预览包](/workspace/Portal/Site.zip)

沿用[首页](../window/README.md)的全景、排版、交互与[四间](../cube-four/README.md)的模型和灯光。正式站首页和线上部署保持原状。

## 看镜头

水平拖动选择房间，点击一面靠近。再点开口或上方项目名进入。途中按 Esc、往回滚或轻点画面，镜头会原路退回。浏览器后退恢复进入前的角度、距离和花期。系统设置减少动态时直接打开链接。视频从各房间第二次点击时的机位开始，仅收录房间内外的连续运镜，不含界面和目标页。

| 房间 | 推进时间 | 视线 |
| --- | --- | --- |
| Alaya | 2.55 秒 | 向椅子左侧偏移，压低视线，直到水面里那盏灯进入画面中心 |
| Exodus | 2.36 秒 | 从座椅之间向前，越过杯子，台灯从左下方退出，窗上的画铺满视野 |
| SENTINEL | 2.12 秒 | 越过桌沿和键盘，靠近仍在扫动的绿色波形 |
| do-it | 2.28 秒 | 从工作台左侧靠近正在咬合的两只齿轮 |

斜看时先花最多半秒对齐开口，抵达后停留约 0.14 秒。镜头在房间模型的世界坐标中移动。开口的四条边和倒角留在原地，家具与远景的相对位置随视线变化。开口之外的空间完全退出屏幕后，跳过边框绘制。水面使用相机的镜像视图。近景光照仍来自原有的三视点 Cycles 光照采样，家具背后原本被遮挡的局部使用补色。窗外是动态画作。

## 看完整衔接

解压 Site.zip 后在 Site 目录运行 `python3 preview.py`，访问终端显示的本机地址。集成版用原站构建的 Alaya、SENTINEL、do-it 三个页面。仅在同一来源的项目跳转中临时保存一帧，在正文挂载后用 560 毫秒淡出。若存储不可用则直接显示目标页。Exodus 暂用原 GitHub 仓库地址。单文件首页使用原来的线上地址，浏览器跨站导航后由目标站点接管。外链和远程字体需要联网。

## 复现

仓库根目录执行以下命令。环境包含 Node.js、Chromium、FFmpeg 和 Python 3。

```sh
mkdir -p /workspace/Portal
npm run build -- --outDir /workspace/Portal/Site/tdwhere
cd docs/art/portal
node build.mjs
node site.mjs
node verify.mjs
node journey.mjs
node integration.mjs
node film.mjs
```

- verify 检查四个宽高比下的初始构图、开口内穿越、前后景视差和中断回退。
- journey 在本机拦截外链，验证进入、取消、后退和减少动态，不验证远端服务。
- integration 让 Alaya 走完整的点击和交接流程，再分别向另外两个目标页注入测试帧，检查正文出现与过渡层移除。外部网络请求被拦截。
- capture 可按 ROOMS、TIMES、PHONE 单独输出关键帧。film 逐帧运行真实场景，再将画面编码为无声视频。软件光栅化耗时与真机帧率无关。
