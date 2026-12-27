# Alaya · 旧居

这是一间独立的等比例 Blender 场景。左侧窗帘被风掀起，椅腿浸在水里。长案和书仅对反射光线可见。入夜后长案上亮起一盏小灯，照到窗帘与椅子，灯本身只出现在水里。窗外用实拍环境照明，水面起伏来自微表面法线与几何波纹，窗帘和落花为静态造型。没有改动首页和上一版 WebGL 样件。

## 审看

Alaya.html 内嵌两张相同视角的 Cycles 静帧。左右拖动或按按钮比较。Alaya-study.blend 使用 Blender 4.3.2 制作，打开后用时间轴选帧，按 F12 查看光线与倒影。实体预览中的线框物件包括反射物和挡光板。时间轴的帧用于选择方案，没有连续动画。

| 帧 | 椅子 | 光线 |
| --- | --- | --- |
| 1 | 中式扶手椅 | 雨后 |
| 2 | 中式扶手椅 | 入夜 |
| 3 | Cooper Hewitt 馆藏边椅 | 雨后，补光略强以读出雕花 |
| 4 | Cooper Hewitt 馆藏边椅 | 入夜 |

01 是房间全景。02 和 04 是两把椅子的独立机位，03 靠近水面。两把椅子的特写角度和补光量有差异，不能只归因于模型。选择相机后用 Ctrl + 数字键盘 0 切换。脚本在保存后重新打开文件，验证 31 张打包图像、四个机位、椅子和灯具的显隐、光源强度及曝光。最终静帧用 Intel Open Image Denoise 辅以 Cycles 的反照率和法线降噪，直接 F12 的噪点会有不同。

## 素材和改造

- [Cooper Hewitt, Smithsonian Design Museum，Side Chair，1924-6-1](https://3d.si.edu/object/3d/side-chair:57d30b85-3549-40dc-99c3-255249867462)。约 1785 年，馆藏页标注 CC0。选用 [Voyager 清单](https://3d-api.si.edu/content/document/57d30b85-3549-40dc-99c3-255249867462/document.json) 中的 High 版本，展开 Draco 数据，按毫米转米，修正物体空间法线的 Y 与 Z 轴。解码后 100018 个三角面，高约 99.6 厘米。该页没有说明具体采集工艺。
- [Wood 092](https://ambientcg.com/a/Wood092)，ambientCG，[CC0](https://docs.ambientcg.com/license/)。材料库标明高度场摄影测量。窗框、压条和窗台使用其颜色、法线、粗糙度、高度数据。
- 以下模型、贴图与环境来自 [Poly Haven，CC0](https://polyhaven.com/license)。[Chinese Armchair](https://polyhaven.com/a/chinese_armchair) 与 [Chinese Console Table](https://polyhaven.com/a/chinese_console_table) 作者为 Kirill Sannikov。调整体量与朝向，延长案腿。资产署名未声明整件扫描。[Rocking Chair](https://polyhaven.com/a/Rockingchair_01) 只用于草稿。
- [Fern 02](https://api.polyhaven.com/info/fern_02) 和 [Pachira Aquatica 01](https://api.polyhaven.com/info/pachira_aquatica_01) 明确标注 Rob Tuytel 扫描、Rico Cilliers 建模。复用枝叶，重新布置并接入单独的透明遮罩。
- [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall)、[Blue Plaster Weathered](https://polyhaven.com/a/blue_plaster_weathered) 用空间高度与噪声混合，形成旧水痕。[Wood Table Worn](https://polyhaven.com/a/wood_table_worn) 用于梁柱。[Epping Forest 01](https://polyhaven.com/a/epping_forest_01) 为窗外 4K HDR 环境。

## 重建

直接打开打包好的工程无需下载。重建脚本在本目录运行，使用项目已安装的 Three.js、Puppeteer、Chromium、Blender、ImageMagick 与 OIDN 2.3.3。临时目录和 OIDN 路径可通过 LIB 和 OIDN 覆盖。

```sh
export LIB=/workspace/scratch/light
python fetch.py "$LIB"
node museum.cjs "$LIB"
SAVE=/workspace/Alaya-study.blend sh render.sh cases
blender -b /workspace/Alaya-study.blend --python-exit-code 1 -P verify.py
AUX=hero RES=1216 SPP=30 sh render.sh hero
DUSK=1 AUX=blue RES=1024 SPP=21 sh render.sh blue
CAM=2 AUX=chair RES=704 SPP=14 sh render.sh chair
MUSEUM=1 CAM=4 AUX=cooper RES=768 SPP=20 sh render.sh cooper
for name in hero blue chair cooper; do sh detail.sh "$name"; done
cp "$LIB/hero-clean.png" /workspace/Alaya-day.png
cp "$LIB/blue-clean.png" /workspace/Alaya-dusk.png
cp "$LIB/chair-clean.png" /workspace/Alaya-chair.png
cp "$LIB/cooper-clean.png" /workspace/Alaya-cooper.png
node compare.mjs /workspace
```
