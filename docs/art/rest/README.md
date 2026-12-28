# 枕水

[落花短片](/workspace/Rest/Rest.mp4) · [桌面](/workspace/Rest/Home.png) · [竖屏](/workspace/Rest/Phone.png) · [交互样片](/workspace/Rest/Home.html)

这一版接在[穿过房间](../inside/README.md)之后。动的是首页水面、花枝和光线，四个项目、页面转场和文字沿用上一版。样片是本地文件，打开交互版需要 WebGL 2。

## 观看

先看木头下沿。右边有一根折回的枝杈，托住上方开裂的木结，两者中间透出一小块蓝。视线从这里往左走，几条长枝渐渐放平，散在水面上。枕臂的姿态借鉴胡军军的[《涅槃之道》作品图](https://www.powerlongmuseum.com/uploads/image/20200409/20200409_5e8ea829b54c2.png)，保留了空隙，头部留作一团木纹。花从后方的活枝向上长，和木结错开。

点花能提前落花。花瓣经过那小块空隙，落水后会打乱倒影。也可以用鼠标轻扫水面。开启系统的减少动态选项时，点花可在盛开与落花两个时刻切换。横拖转动正方体，点开口拉近，再点一次进入项目。

## 制作

- wood.js 将原有的[扫描木身](../bough-ii/README.md)弯到靠近水面。末端的小块木结复用扫描件，绕纵深方向翻转。旁枝由空间曲线和不规则截面生成，合并为一个网格。树皮使用 [Bark Brown 02](https://polyhaven.com/a/bark_brown_02)。
- viewer.js 定义九朵花、花苞、叶丛和补光。沿用[折枝 III 的花叶网格和动画](../bough-iii/README.md)。短片在盛花期触发落花，按固定步长离线采集画布，省去了首页标题和导航。
- 镜像相机从水面下看同一组网格。为了在宽屏中看到花梢，镜像取景框向上平移，水面采样时补偿该位移。倒影在纵向压缩，远端随波纹淡出。水面波纹和花瓣漂移使用近似计算，树枝和花瓣之间没有刚体碰撞。
- 光照、植物和水面模块由旧样片共享。旧入口沿用原来的构图。构建时传入 --rest 选择本版。

## 复现

在本目录运行，使用仓库的 Node.js 依赖、Chromium 和 FFmpeg。

```sh
mkdir -p /workspace/Rest
node ../inside/build.mjs --rest
node capture.mjs
node capture.mjs --film
node capture.mjs --check
node ../inside/verify.mjs
OUT=/workspace/Rest node ../inside/journey.mjs
```

更换枝形后，先检查 Home.png 和 Phone.png，确认倒影没有被屏幕下沿拉长。将输出的 Home.webp 和 Phone.webp 分别复制到本目录的 poster.webp 和 phone.webp，重新构建即可同步加载画面。
