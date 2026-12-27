# 折枝 · 花期

独立的 3D 资产与审看工具。未改变网站、正方体或项目入口。

## 看模型

首屏停在盛放。第一次点播放从花苞开始，播放到落尽后保留枝叶。拖动时间轴，或点击阶段名称直接定位。拖动空白处环绕，滚轮或双指缩放，右键拖动或双指平移。Esc 恢复全貌。也可直接看花心、木纹和背面。减少动态模式取消切换机位的过渡。

- 样件按右手系、Y 向上制作，作者坐标以分米为单位，根节点按 0.1 缩放。GLB 展开宽度约 54 cm，前方为 +Z。参考照片用于判断比例和花叶的分布，没有实物测量数据。
- 木身、断口、木刺、苔点、枝桠、叶片、花萼与花蕊均为网格。木身轮廓有程序化起伏，局部位移与颜色、法线共享纹理坐标。视觉上相接的分枝各自嵌入木身，未焊接成适合三维打印的实体。
- 动画 Blossom 为 16 秒。13 朵花，共 65 片独立花瓣。形态键控制舒展与弯曲，变换轨道控制脱落、旋转和飘移。重力、线性阻力和侧向扰动生成轨迹，未做枝叶之间的逐帧碰撞。落瓣离开全貌视野后缩小。木身和叶片保持静止。
- 静态默认姿势为盛放。网页时间轴独立于站点，接入时可用 Three.js 的 AnimationMixer 按秒播放或采样。重新从片尾取样要恢复 action.paused。模型不带灯光和相机。
- 此版保留约 31 万三角面，供近景和结构评审。嵌入首页前建议从最终观看距离制作简化层级，减少小花蕊、背面叶脉的细分并实测手机。

## 重建

在仓库根目录安装锁文件中的依赖。导出器使用 Chromium，默认 /usr/bin/chromium，也可设置 CHROMIUM 环境变量。两个构建命令可分别追加绝对输出路径。

```sh
cd docs/art/bough
node build.mjs
node export.mjs
```

默认生成 bough.html 和 bough.glb。HTML 内嵌 Three.js、生成逻辑和材质，离线使用需要 WebGL 2。GLB 包含动画与材质，可独立导入。导出后会用 GLTFLoader 重读，检查花瓣初始、盛放和结束状态。短片由导出的 GLB 离线渲染，光照、色调与交互版略有差异。

## 纹理与许可

木身使用 Rob Tuytel 的 [Bark Brown 02](https://polyhaven.com/a/bark_brown_02)，[Poly Haven CC0](https://polyhaven.com/license)。保存的是 1K 的 [漫反射](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_diff_1k.jpg)、[OpenGL 法线](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_nor_gl_1k.jpg)、[位移](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_disp_1k.jpg)。网格、花期与叶脉由本目录的 model.js 生成。交互版内嵌 Three.js 的 MIT 许可。
