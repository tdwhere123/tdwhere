# 雨后 · 夜水

[打开交互样片](/workspace/Blue/Cube.html) · [构图与光影对照](/workspace/Blue/Compare.html) · [连续镜头](/workspace/Blue/Blue.mp4)

独立 WebGL 2 样片。沿用[静水](../cube-light/README.md)的两个房间、六幅窗景以及[花枝](../bough-iii/README.md)的模型和花期。保留原版与网站。默认选择深蓝，深蓝和浅水可在同一角度来回切换。夜车默认显示项目里已有的海景油画，菜单只标「海面」。

## 怎么看

在全景直接横拖，或按左右键。观察木结右侧、左边的树皮和靠近正方体的第一朵花。Alaya 正对时，蓝色窗光落在木纹上。Exodus 转过来后，桌灯的暖色会逐渐替代它。可以拖动下方花期到花落，观察倒影和水圈。点击「双面」或房间名拉近，滚轮、双指或加减号调节距离。按 Esc 回全景。系统减少动态时，手动打开「播放水景」可查看窗帘、水波和画作的运动。

## 光影关系

- 全景保持上版小正方体的边长，缩短下缘与木结之间的空白。横木、反射和正方体由同一 WebGL 渲染器绘制。分开的房间仍使用偏轴相机和按视点混合的 Cycles 采样。
- bough.js 把每面下缘附近的位置映射回枝条相机的三维坐标。带距离衰减的点光源用各房间的主色，强度取决于朝向和日夜。水面低频环境光、窗下辉光、主体边光围绕同一构图设置。高光与树皮法线一起变化。这是局部布光近似，不模拟从室内穿过开口的全局光传输。
- 横木下方的虚拟相机从水位另一侧绘制枝叶与花朵的背面。静止时复用反射和枝条颜色缓冲，转动、换光和花期变化时重绘。正方体在水中的倒影根据可见面的投影和实际房间颜色计算。外部水面适度压缩反射长度。落花和点击扰动两个倒影，未加均匀横纹。
- Alaya 的原窗纱使用布料网格自身的行列坐标建立 UV，在 Blender 中分别烘焙白天和入夜的透射及反射。纹理随变形移动，褶皱的透明度随视角变化，边带更厚。叶片使用深度检查后的多视角光色、逆光和湿润反光。室内水面由独立镜像相机实时绘制，调整了远近波幅、墙脚和椅腿附近的衰减，水里的灯保留暖色散射。
- 海面仍为着色器驱动的二维画作，窗框、行李架和座位都在三维空间中。坐在夜车里可以从窗景菜单切换其余旧画。

## 复现

现有素材齐全。在此目录使用仓库的 Node 环境、本机 Chromium 与 FFmpeg。交互页已内嵌所有资源。生成对照图时需要上一版 /workspace/Still/Cube-Alaya.png。仅当修改布料时需要用 Blender 4.3.2、ImageMagick 和 OIDN 运行 sh voile.sh。BASE 指向原始 Alaya-wood-school.blend 所在目录，LIB 为工作目录，OIDN 为 oidnDenoise 路径。其余素材、采样及授权记录参见[上一版](../cube-light/README.md)。

```sh
mkdir -p /workspace/Blue
node build.mjs
node check.mjs
node compare.mjs
UI=1 node check.mjs
FILM=1 node check.mjs
```

## 验收

| 观察项 | 记录 |
| --- | --- |
| 窗光映射到横木 | [冷光](/workspace/Blue/Cube-BlueLight.png)和[暖光](/workspace/Blue/Cube-SeaFront.png)采用相同的全景机位与花期 |
| 深浅背景 | [深蓝](/workspace/Blue/Cube-Overall.png)与[浅水](/workspace/Blue/Cube-Pale.png)保留同样的开口角度和海景 |
| 窗帘、叶片和水中灯影 | [入夜](/workspace/Blue/Cube-Alaya.png) · [白天](/workspace/Blue/Cube-Day.png) · [斜角](/workspace/Blue/Cube-Alaya-angle.png) |
| 花期落水 | [落花](/workspace/Blue/Cube-Petals.png) |
| 双面视差和夜车 | [双面](/workspace/Blue/Cube-Edge.png) · [夜车](/workspace/Blue/Cube-Exodus.png) |
| 1080 × 780 输入检查 | 全景浅深切换、枝条独立查看、回到双面、换椅、换日夜、拖动和 Esc 通过。房间取样宽度从 256 增至 896。固定机位下车窗区域的通道平均绝对变化约为 11.35 / 255。默认海面可切至黄昏再切回。 |
| 390 × 844 触控模拟 | [全景](/workspace/Blue/Cube-Mobile.png) · [双面](/workspace/Blue/Cube-Portrait.png) · [夜车](/workspace/Blue/Cube-PhoneTrain.png) 左右箭头与触控选面通过。 |

样片通过 Chromium 的软件渲染路径检查画面。视频按确定时间逐帧渲染。软件渲染转动较慢，演示帧率不能代表设备实际帧率。尚未验证真机性能、功耗和不同移动 GPU 的半浮点支持。没有接入正式站点的路由或语言系统。
