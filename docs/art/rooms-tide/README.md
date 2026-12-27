# 窗里，窗外

这次只改[四间房](../rooms-light/README.md)里的 Alaya 与 Exodus。两间各自保留原全景的相机位置、旋转和焦距。原来的工程、网站及实时样件保持原样。

## 审看

新版在独立的 Tide 目录下。Windows.html 默认打开印象派夜车，可以切换五个时辰和朱家尖，在车窗里移动鼠标或按下拖动。手机用手指拖动。浏览器不支持 WebGL2 浮点渲染时，保留静态画作切换。选择 Alaya 或峡湾可以回顾前后两版的六组静帧。拖动画面或按版本按钮比较，分隔条左边是原版，右边是新版。键盘聚焦滑杆后也可按方向键。近景有重新取景，全景适合判断比例变化。Windows.png 并排展示 Alaya 和印象派夜车，Fjord.png 保留峡湾版对照。

- Exodus-painted.blend 使用真实的短座和更大的观景窗。坐垫长从 1.794 米缩到 0.896 米，八条靠背缩为四条，补做胡桃木封板与黄铜扶手。最内圈窗框中心线从 1.61 × 0.825 米改为 1.894 × 1.168 米。这个版本向前移动相机，改变了取景和光照。帧 1 至 6 依次为黄昏、入夜、拂晓、白昼、雨中、朱家尖。Blender 里可从车厢内部查看外面的绘画平面。
- 交互版将 Cycles 车厢作为带透明窗洞的前景，保留真实的遮挡轮廓。窗外复用仓库原有的 [池塘画笔](../../../src/atelier/former/sites/pond/pondPainter.ts)、[笔触预设](../../../src/atelier/former/sites/pond/PondStageArt.tsx)、[朱家尖底画与厚度图](../../../src/atelier/grounds.ts)和 [WebGL2 引擎](../../../src/atelier/paint/engine.ts)。笔触场可随输入变化，室内光影固定。交互页没有相机漫游或车厢实时渲染。仅使用项目已有美术和代码，未复制页面文字或菜单。
- Alaya-wood-school.blend 的 1、2 帧分别是木椅雨后与入夜，3、4 帧是校椅雨后与入夜。模型、窗光和倒影来自上一版。旧帘子用同一公式同时向右、向前、向上抬起，右侧近乎刚性。本轮用九个吊点固定帘头，Blender Cloth 在重力和短暂侧向加速度下解算，取第 27 步的布形。另对各纵向布条做保长度的弯曲调整，增加透光纱面、双折边和缝线。工程内是一次风吹过的静态造型，未烘焙成连续动画。
- Exodus-fjord.blend 保留车厢、桌灯、瓷杯和行李架。原先整齐的灯带、近距离月球和大颗雨珠抢占了窗景的尺度。改为风暴过后的高纬度峡湾，窗外前景为有几何起伏的水面，在不同方向叠加 56 个分量，细纹和高光随距离衰减。散落的港灯提供尺度。雪山和云层使用本次 ImageGen 原创生成的远景图 fjord.png，放在 942 米处的平面上。水面在 Cycles 中反射远景，山体没有单独建模。右侧高峰的构图只为车厢内两个视角设计。近景换用 74 毫米镜头并后移相机，减少窗外边缘失真。全景收小光圈，让山峰清晰，也调整了天光与车内光的比例。
- 峡湾版新增素材为远景图与本轮生成的几何和材质。既有素材出处参见[旧居](../alaya-light/README.md)和[四间房](../rooms-light/README.md)。全景可在 Blender 4.3.2 里直接 F12 渲染。工程贴图已打包，样片另用 OIDN 对静帧去噪。未测试真机性能和转动视差。

## 复现

在当前目录使用上轮的两个打包工程和六张静帧。BASE 默认为 /workspace，OUT 为 /workspace/Tide。需要 Blender 4.3.2、ImageMagick、OIDN 2.3.3、已有项目的 Puppeteer 和 Chromium。临时模拟网格只在制作阶段使用，不需要随工程分发。

```sh
export LIB=/workspace/scratch/rooms
export BASE=/workspace OUT=/workspace/Tide
mkdir -p "$LIB" "$OUT"
blender -b -t 4 --python-exit-code 1 -P drape.py
sh alaya.sh
sh exodus.sh
node paint.mjs
sh train.sh
blender -b -t 2 --python-exit-code 1 -P verify.py
node compare.mjs
node spread.mjs
```

verify.py 复查主相机、九个吊点、椅子和倒影的可见性、光线预设、海面网格及打包图片。compare.mjs 在四个窗口尺寸检查切换、拖动、放大和退出。
