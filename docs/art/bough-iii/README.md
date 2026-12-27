# 折枝 III · 雨后

这是独立审看样件。花枝资产可以单独使用，四个房间只在交互样件中。未改动首页、路由或项目映射。

## 使用

用支持 WebGL 2 的浏览器打开单文件 HTML。初始「构图」模式下横拖旋转正方体，左右键或箭头切换，滚轮、双指捏合、双击或加减号改变观看距离。Esc 恢复初始构图。点「全貌」「花心」「木纹」「背面」检查花枝，拖动环绕，右键或双指平移。下方可播放、暂停、拖动花期。减少动态偏好下关闭环境动画和转场，保留手动播放。

1280 × 800 下花枝约占画宽 62%，竖屏约 79%。调整的是初始构图，模型仍约 55 厘米宽。画面右侧花丛和枯木之间留出空隙，左上同时看到天光与月光。

## 资产来源与改造

本版保留 [第二版](../bough-ii/README.md) 的扫描木身和分枝。所有外部植物素材均使用 [Poly Haven 的 CC0 授权](https://polyhaven.com/license)。

- [Pachira Aquatica 01](https://polyhaven.com/a/pachira_aquatica_01) 的[作者记录](https://api.polyhaven.com/info/pachira_aquatica_01)标明 Rob Tuytel 负责扫描，Rico Cilliers 负责建模。提取第 4 号网格的一簇小叶，拆出五种带颜色、脉纹、局部卷曲和表面法线的叶片。
- [Periwinkle Plant](https://polyhaven.com/a/periwinkle_plant) 来自 Amal Kumar。[作者记录](https://api.polyhaven.com/info/periwinkle_plant)未说明是否由整花三维扫描得到。使用原模型的花冠三维顶点、UV、透明度、位移、颜色和法线，不能据此断言采用了整花摄影测量。花色调成浅粉。花萼、花丝、花药和新枝为另外创作。组合不同植物是造型选择。
- resample.py 依据原始 UV 和网格位置拟合连续曲面，沿每瓣或小叶的边缘重新布线，采样位移后对齐局部生长轴。botany 目录保存可直接构建的表面数据和原始图集。sources.json 记录上游地址及校验值。运行时不发出外部素材请求。
- 15 朵花，75 片独立动态花瓣，另有 16 枚保留花苞。16 秒 Blossom 动画使用闭合、舒展、卷曲形态和独立变换轨道。叶片与木身静止，落花没有逐帧碰撞求解，局部可能穿插。主视图花枝约 31.6 万三角面、113 次绘制，未计入房间和反射通道。

## 房间原型

水庭、月池、石阶和雨室各有单独的网格、相机和渲染目标。只绘制可见的侧面。每个开口采用离轴透视，旋转时限制内部机位的横移以保留纵深。水面用镜像机位渲染，再以波纹扰动采样。天空、雨和部分光影用着色器表现。放大时机位靠近，尚不能进入房间或打开项目。没有顶面或底面反射。

## 复现

在仓库根目录安装锁文件依赖后，在本目录执行以下命令。导出器默认使用 /usr/bin/chromium，也可以设置 CHROMIUM。

```sh
node build.mjs
node export.mjs
node inspect.mjs bough-iii.html .
gltf-transform validate bough-iii.glb
SAVE_BLEND=bough-iii.blend SAMPLES=96 blender -b -P still.py
python preview.py bough-iii.mp4
```

可选的 python resample.py 会下载两组原模型，在临时目录验算后重建两个 bin 文件。需要 curl、NumPy、SciPy 和 Pillow。独立短片使用 Python、NumPy、Pillow、ModernGL、glcontext、EGL 和 FFmpeg。Blender 工程用 4.3.2 生成，含三个机位和区域光。离线短片、Blender 与 WebGL 实时版使用不同的光照。

## 记录

- 复核上游数据，可重建两个一致的表面文件。GLB 无错误和警告。四张非二次幂尺寸的纹理有提示，目标为 WebGL 2。
- 重读 GLB 并采样 0、8.4、11.75 和 16 秒。重开 Blender 工程确认图像均已打包，检查第 0、202、384 帧的形态与尺度。
- Chromium 软件 WebGL 检查 1280 × 800 和 390 × 844，验证四面切换、拖动、缩放、复位、机位切换和花期控制。未在实体手机上测试帧率。
