# 雨后 · 四间房

独立的 Blender 4.3.2 灯光与布景研究，沿用正方体四面入口的方形构图。没有改网站路由、首页和实时场景。Rooms.html 内嵌十张静帧，打开后可以切换房间、对照机位、点图放大。方向键切换，Esc 关闭放大图。Rooms.png 是四格总览。

- Alaya 沿用[旧居](../alaya-light/README.md)的窗光、倒影与水面。Alaya-wood-school.blend 的第 1、2 帧是木椅的雨后和入夜，第 3、4 帧是深蓝校椅。同一机位、照明设置，木椅沿用上版静帧，采样与输出分辨率有差别。时间轴用于选方案。校椅与木椅都不带馆藏椅。长案和书只在反射中出现。
- Exodus 的行李架与灯座重复使用黄铜，窗外远处的灯和月亮落在海里。
- SENTINEL 的屏幕、波形、百叶、纸质报告和警示灯为本轮造型。屏幕时间和编号为美术样稿占位。
- do-it 的量具用 24 齿与 14 齿的轮组，按节圆排布，齿形用于画面表现，未做机械仿真。
- 后三间各有两架相机。选择相机后按 Ctrl 加小键盘 0，再用 F12 看光照。工程已打包贴图，不依赖外部脚本。静帧用 OIDN 2.3.3 配合反照率和法线去噪，F12 直出的采样和噪点会有差别。

## 素材

下列模型来自 [Poly Haven](https://polyhaven.com/license)，按 CC0 使用。下载时核验上游文件校验值，按房间挑选部件再调整位置和比例。没有证据表明每件家具都由整件扫描生成。木料使用 [Wood 092](https://ambientcg.com/a/Wood092) 的摄影测量材质及 [Wood Table Worn](https://polyhaven.com/a/wood_table_worn)。工坊与旧居使用不同朝向的 [Epping Forest 01](https://polyhaven.com/a/epping_forest_01) 环境。

| 空间 | 模型 |
| --- | --- |
| Alaya | [School Chair 01](https://polyhaven.com/a/SchoolChair_01) · Ethan Place，[Chinese Armchair](https://polyhaven.com/a/chinese_armchair) · Kirill Sannikov |
| Exodus | [Vintage Suitcase](https://polyhaven.com/a/vintage_suitcase) · Maximilian Schuster，[Tea Set 01](https://polyhaven.com/a/tea_set_01) · James Ray Cock、Rico Cilliers、Jurita Burger |
| 夜车与值班室 | [Binder Notebook](https://polyhaven.com/a/binder_notebook) · DaDrood |
| SENTINEL | [Metal Office Desk](https://polyhaven.com/a/metal_office_desk) · Ulan Cabanilla，[Vintage Radio Transceiver](https://polyhaven.com/a/vintage_radio_transceiver) · Mateusz Sadek，[Retro Multimeter](https://polyhaven.com/a/retro_multimeter) · elli moeller |
| do-it | [Old Drill Press](https://polyhaven.com/a/old_drill_press) · Harsh Vardhan Singh，[Hand Plane No. 4](https://polyhaven.com/a/hand_plane_no4) · Satyaki Mandal，[Metal Toolbox](https://polyhaven.com/a/metal_toolbox) · Mateusz Sadek |

## 在本目录重建

沿用旧居的贴图库、木椅双帧工程 Alaya.blend 及 Alaya-day.png、Alaya-dusk.png。使用 Python、Blender、ImageMagick、OIDN、Node、Puppeteer 与 Chromium。可用 ROOM 指定旧居工程，用 OIDN 指定 oidnDenoise 路径。

```sh
export LIB=/workspace/scratch/rooms ORIG=/workspace/scratch/light
python ../alaya-light/fetch.py "$ORIG"
python ../alaya-light/fetch.py "$LIB" SchoolChair_01 vintage_suitcase tea_set_01 binder_notebook vintage_radio_transceiver metal_office_desk retro_multimeter old_drill_press hand_plane_no4 metal_toolbox
SAVE=/workspace/Alaya-wood-school.blend FRAME=3 RES=850 SPP=17 sh render.sh Alaya-school-day school
FRAME=4 RES=850 SPP=17 sh render.sh Alaya-school-dusk school
SAVE=/workspace/Exodus.blend RES=1040 SPP=31 sh render.sh Exodus exodus
SAVE=/workspace/SENTINEL.blend RES=1024 SPP=32 sh render.sh SENTINEL sentinel
SAVE=/workspace/do-it.blend RES=1024 SPP=31 sh render.sh do-it doit
for name in exodus sentinel doit; do
  DETAIL=1 RES=812 SPP=20 sh render.sh "$name-detail" "$name"
  cp "$LIB/$name-detail.png" /workspace
done
for name in Alaya-school-day Alaya-school-dusk Exodus SENTINEL do-it; do
  cp "$LIB/$name.png" /workspace
done
blender -b --python-exit-code 1 -P verify.py
node gallery.mjs /workspace
```
