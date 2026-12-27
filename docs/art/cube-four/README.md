# 雨后 · 四间

[独立样片](/workspace/Four/Cube.html)　[前后对照](/workspace/Four/Compare.png)　[全景](/workspace/Four/Cube-Overall.png)

这份 WebGL 2 样片打开时停在 SENTINEL 和 do-it 的交界。点房间名看正面，横拖转动，纵拖微调视线。滚轮、双指或加减号改变距离。点「双面」看当前这一组，再点一次换另一组。「全景」或 Esc 回到 Alaya、Exodus 和花枝。链接末尾加 `#front` 可从原来的全景开始。系统偏好减少动态时，可点「播放动效」查看屏幕和齿轮。正式站的入口和页面未改。

## 制作

两个房间沿用[四间房](../rooms-light/README.md)的原始模型、材质与灯位。模型和环境素材来源也见该页。前两间、画作、深浅水景与花枝照明沿用[夜水](../cube-blue/README.md)。

- 从原工程导出世界坐标网格和分离法线，按材质合批。每间用 Cycles 渲染正、左、右三个视点的光色，通过 Open Image Denoise 去噪。WebGL 在运行时从对应视点重建深度，仅采纳能看到当前表面的光色。转动时非对称视锥改变各层的遮挡。光照是近似值，靠近边缘或露出原来被遮挡的表面时会用简化材质补色。
- SENTINEL 的百叶、机柜、天际线、终端和报告有各自的深度。波形按屏幕上的实际坐标重画，光点扫过后留有余辉。显示编号和时间仍为原稿中的示意值。
- do-it 的两只齿轮独立绕轴旋转，转速比为 −14∶24。高光随观察方向变化。窗外用工坊工程的 Epping Forest 环境。原有接触阴影主要来自固定光照采样，未逐帧追踪齿轮的投影，齿形也仅作展示。
- 水面、花枝和画框继续接收四个面的颜色。可见面按画面尺寸分配渲染目标。离线文件内嵌资源，适合本轮评审，正式上线前仍需拆分加载。

## 复现

工作目录为本文件所在目录，已包含生成后的资产。使用仓库的 Node 依赖，测试使用 Chromium 与 SwiftShader。

```sh
mkdir -p /workspace/Four /workspace/scratch/four/old
node build.mjs
node check.mjs
UI=1 node check.mjs
UI=1 PHONE=1 node check.mjs
FILE=/workspace/Blue/Cube.html OUT=/workspace/scratch/four/old SHOTS=SENTINEL,do-it node check.mjs
node compare.mjs
```

如需从 /workspace/SENTINEL.blend 和 /workspace/do-it.blend 重新导出，使用 Blender 4.3.2、ImageMagick 和 OIDN 2.3.3。可用 BASE 指定工程目录，LIB 指定临时目录，OIDN 指定 oidnDenoise 的可执行路径。

```sh
blender -b --python-exit-code 1 -P export.py
sh render.sh
node build.mjs
```

## 运行检查

在 Chromium 软件渲染下检查了 1080 × 780 桌面和 390 × 844 触控模拟。两间房从双面切到正面时，桌前和后窗两个深度的水平相对位移变化均超过标准化设备坐标的 0.24。固定相机对比第 0 和 0.9 秒，屏幕与齿轮所在的局部都产生变化。检查了双面往返、Esc 回到全景、导航可见性和默认海面。手机端检查仅覆盖模拟视口，尚未实测真机性能。

- [SENTINEL 正面](/workspace/Four/Cube-SENTINEL.png) · [斜角](/workspace/Four/Cube-Review.png)
- [do-it 正面](/workspace/Four/Cube-do-it.png) · [斜角](/workspace/Four/Cube-Atelier.png)
- [手机双面](/workspace/Four/Cube-Mobile.png) · [另一组](/workspace/Four/Cube-MobileFront.png) · [全景](/workspace/Four/Cube-MobileLayout.png)
