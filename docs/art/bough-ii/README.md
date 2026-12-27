# 折枝 II

独立的三维审看样件，保留第一版的纯色背景、横向构图和右侧花簇。首页与正方体均未改动。

## 先看哪里

1. 全貌和背面用来判断轮廓。左侧保留向上翘起的劈裂和向下折断的细枝，中段收窄、扭转，到凸起的老节处分叉。花期结束后仍能辨认主干的走向。
2. 点「木纹」检查断口、剥皮和干裂。拖动环绕，右键或双指平移，滚轮或双指缩放。Esc 恢复全貌。
3. 点「花心」，拖动时间轴观察内外两层展开的先后，查看侧面遮挡。第一回点播放从花苞开始。花瓣散尽后还会留下花托、叶片和未开的花苞。

## 模型

- Three.js 右手系，Y 向上，正面朝 +Z。作者坐标以分米计，根节点缩放 0.1，盛开时宽约 54.6 厘米。比例取自画面判断，没有实物测量。
- `timber.js` 加载两组实物扫描网格。沿主轴改变弯度、粗细及截面扭转，用局部变形矩阵的逆转置传递法线，反转镜像枝条的三角形绕序，再按变形后的表面重建切线。树皮颜色用 sRGB，法线和遮蔽、粗糙度贴图用线性空间。主干颜色和法线保留 2K。
- `model.js` 将新枝和花梗的根部嵌入最近的木质表面。每花 6 至 14 瓣，15 朵花合计 135 片动态花瓣，另有 16 枚保留的小花苞。花形借鉴半重瓣梅花，含植物造型上的创作。花瓣曲面随瓣宽而变，借 UV 表现放射脉纹。每朵有 48 根带花药的花丝。
- Blossom 时长 16 秒，共 555 条轨道。两组形态键负责收拢和卷曲，变换轨道控制展开角、尺度和落瓣。脱落轨迹由重力、阻力和横向扰动生成。树身与叶片静止。未求解花瓣之间或花瓣与枝叶之间的接触，局部可能穿插。网格适合屏幕观看，枝条连接未经实体布尔合并。
- 浏览器用阴影贴图和花瓣背光近似。GLB 保留标准材质与动画，不带浏览器着色器、相机和灯光。短片使用离屏渲染。Blender 静帧用 Cycles 区域光及薄片透光材质，三种光照有差异。

## 复现

在仓库根目录安装锁文件中的依赖。以下命令在本目录执行。浏览器使用 Chromium，设置 CHROMIUM 可指定路径。导出与交互版相互独立。

```sh
node build.mjs bough-ii.html
node export.mjs bough-ii.glb
node inspect.mjs bough-ii.html .
gltf-transform validate bough-ii.glb
```

`export.mjs` 在写出前用 GLTFLoader 重读四个时刻。交互测试只在回环地址提供一个临时页面，检查前后机位、花心和木纹，并以 390 像素竖屏模拟触摸。审看精度下约 48.7 万三角面、171 次主视图绘制。未测实体手机，接入网站前仍需分级简化。

离线渲染另需 FFmpeg、Python 的 moderngl、glcontext、numpy、Pillow 和 EGL。脚本只支持本样件使用的 GLB 数据布局。静帧使用 Blender 4.3。以下可通过 BOUGH_GLB 另设输入文件。

```sh
python preview.py bough-ii.mp4
SAVE_BLEND=bough-ii.blend SAMPLES=96 blender -b -P still.py
SIZE=82 SAMPLES=16 SHOT=full blender -b -P still.py
SIZE=72 SAMPLES=16 SHOT=wood blender -b -P still.py
SIZE=72 SAMPLES=16 SHOT=bloom blender -b -P still.py
```

导出的 Cycles 静帧采用 Intel Open Image Denoise 2.3.3 做离线降噪。本次 Blender 构建未包含内置降噪，外部降噪示例如下。

```sh
convert full.png -depth 32 -define quantum:format=floating-point -endian LSB full.pfm
oidnDenoise --ldr full.pfm --srgb -o full-final.pfm
convert full-final.pfm -depth 8 full-final.png
```

## 资产来源

以下均来自 [Poly Haven，CC0](https://polyhaven.com/license)。扫描资产的几何及 UV 数据留在 scans 的原始 bin 与 JSON 中，材质由 timber.js 直接绑定重采样的本地 JPEG。原文件地址见各资产的清单。

- [Dead Tree Trunk 02](https://polyhaven.com/a/dead_tree_trunk_02)，Jenelle van Heerden 摄影，Rico Cilliers 处理。[下载清单](https://api.polyhaven.com/files/dead_tree_trunk_02)
- [Dry Branches Medium 01](https://polyhaven.com/a/dry_branches_medium_01)，Rico Cilliers。[下载清单](https://api.polyhaven.com/files/dry_branches_medium_01)
- [Bark Brown 02](https://polyhaven.com/a/bark_brown_02)，Rob Tuytel。细枝复用第一版的本地纹理，路径为 ../bough/bark。
- 交互版内嵌 Three.js 的 MIT 许可。

## 本次核对

- GLB 校验无错误和警告。Blender 4.3.2 重新打开工程后，图像均已打包。默认停在第 202 帧。第 0、202、384 帧的花瓣形态和尺度采样分别对应闭合、展开与落尽。
- 第一次路径追踪发现一根镜像枝条的绕序颠倒。最终模型、工程和网页已修正。短片与花心离线特写在修正前开始渲染，该小枝的局部明暗有差异。木纹及全貌以最终模型为准。
- 交互测试在 Chromium 软件 WebGL 环境通过。交互版与离线静帧的照明和景深不同。
