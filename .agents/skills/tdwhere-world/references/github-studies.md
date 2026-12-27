# GitHub 参考研究与选择

先读和本轮资产有关的一节。每个链接指向本次查看过的源码、Skill 或说明。项目热度用 GitHub 搜索门槛筛选，技术取舍以本地版本、画面实测和实际授权为准。门槛仅用于复查搜索范围，星数会变化。按待解决的问题选取案例，无需采用整套技术栈或视觉风格。

| 复查入口 | 重点 |
| --- | --- |
| [设计规范](https://github.com/search?q=impeccable+in%3Aname+stars%3A%3E5000&type=repositories) · [设计系统](https://github.com/search?q=ui-ux-pro-max-skill+in%3Aname+stars%3A%3E5000&type=repositories) | 全站一致性与逐页评审 |
| [动效 Skill](https://github.com/search?q=design+skill+animation+stars%3A%3E1000&type=repositories) · [3D 作品集](https://github.com/search?q=3d+portfolio+stars%3A%3E1000&type=repositories) | 运镜、动效意图与操作频率 |
| [Blender 分工](https://github.com/search?q=blender+skills+stars%3A%3E500&type=repositories) · [WebGL 水体](https://github.com/search?q=webgl+water+stars%3A%3E1000&type=repositories) | 生产方法与动画实现 |
| [Kuwahara 着色器](https://github.com/search?q=kuwahara+in%3Areadme+stars%3A%3E100+language%3AHLSL&type=repositories) · [风格化天空](https://github.com/search?q=godot+stylized+stars%3A%3E300&type=repositories) | 跨引擎美术研究 |

## 设计决策与生产

- [Impeccable](https://github.com/pbakaus/impeccable#readme)。体验评价和技术审计分开做。分别记录第一眼的阅读问题与可复现的访问障碍。
- [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/src/ui-ux-pro-max/templates/base/skill-content.md)。全局规范与页面差异分开保存。局部变化需要解释为什么常规规则不适用。
- [Blender Skills · Director](https://github.com/arjun988/blender-skills/blob/main/.claude/skills/blender-director/SKILL.md)。先匹配视角与比例，缩图检查主轮廓。视角不一致时先别比较表面精度。
- [Open 3D Skills · Three.js Scene](https://github.com/Moh4696/open-3d-skills/blob/main/skills/threejs-scene/SKILL.md)。独立控制机位、光照与画质档位，控制变量找出差异来源。
- [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlassHurricaneCandleHolder)。用扩展清单、预览、署名与许可说明资产交付边界。不要把示例的授权推及其他资产。

## 信息结构与动效

- [Bruno Simon · Folio](https://github.com/brunosimon/folio-2019/blob/master/src/javascript/World/index.js)。分开组织空间区域和触发逻辑。验证不同入口能否抵达同一内容。
- [LottieFiles · Motion Design](https://github.com/LottieFiles/motion-design-skill/blob/main/skills/motion-design/SKILL.md)。明确视觉焦点后安排主次动作。暂时关闭次要动画，看用户是否更容易辨认主动作。
- [Design Motion Principles](https://github.com/kylezantos/design-motion-principles/blob/main/skills/design-motion-principles/SKILL.md)。根据操作频率评估等待成本。多次连续操作后复查反馈和打断行为。
- [Fireship · Scroll Animation](https://github.com/fireship-io/threejs-scroll-animation-demo/blob/main/main.js)。区分按位置求值和按事件累加。要求可逆时比较不同输入速度回到同一点的状态。
- [Open 3D Skills · Scroll Film](https://github.com/Moh4696/open-3d-skills/blob/main/skills/scroll-film/SKILL.md)。将滚动区间映射到关键状态，保留阅读停顿。预渲染适合固定机位，不保证自由视角。
- [Lenis](https://github.com/darkroomengineering/lenis#readme)。选择一个滚动时钟。核对集成页是否同时启用了自动更新与手动更新。
- [GSAP ScrollTrigger](https://github.com/greensock/GSAP/blob/master/src/ScrollTrigger.js)。观察布局变化后的触发区间和清理行为。与当前安装版本比对。

## 材质、光照与后期

- [Oilify.fx](https://github.com/LordOfLunacy/Insane-Shaders/blob/master/Shaders/Oilify.fx)。利用局部统计保留色块边界。用无处理版对照，查看小尺寸细节损失和运动闪烁。ReShade 实现不能直接用作 WebGL 着色器。
- [GDQuest · Stylized Sky](https://github.com/gdquest-demos/godot-4-stylized-sky/blob/main/readme.md)。分离环境色、动态层和主光。逐层关闭以识别成本和信息贡献。
- [pmndrs · EffectPass](https://github.com/pmndrs/postprocessing/blob/main/src/passes/EffectPass.js)。纹理坐标变换与邻域卷积有合并限制。先核对通道顺序，再测全屏处理的增量成本。
- [pmndrs · Drei Cloud](https://github.com/pmndrs/drei/blob/master/src/core/Cloud.tsx)。检查实例更新范围与透明排序。降低数量时对比轮廓和叠加成本。

## 涉及流体时的专项参考

- [Three.js Graphics Skills · Water Optics](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/blob/main/skills/threejs-water-optics/SKILL.md)。让几何位移和表面法线共享来源。观察反射亮点是否随实际形变移动。
- [Spectral Ocean](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/blob/main/skills/threejs-spectral-ocean/SKILL.md)。按可见尺度选择模拟复杂度。只有简单模型暴露出明显重复或不连续时再增加频带。
- [Evan Wallace · WebGL Water](https://github.com/evanw/webgl-water/blob/master/water.js)。用双缓冲推进局部扰动，比较初值、受力、恢复三个阶段的连续性。
- [Codrops · RainEffect](https://github.com/codrops/RainEffect/blob/master/src/raindrops.js)。结合碰撞、合并与拖尾研究附着表面的变化。核对特效与观察者所在空间是否一致。
- [Three.js · Water](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/objects/Water.js)。镜像相机可能多绘制一次完整场景。先记录额外绘制，再决定精度。

## 在线作品集

- [Gizem Akdağ](https://gizemakdag.com/) 的[作品索引](https://gizemakdag.com/#/index)提供另一条浏览路径。可对照首页与详情页，研究如何用不同信息密度区分发现与阅读。检查视觉入口与常规控件能否抵达同一内容。借鉴方式无需沿用原作母题。

## 复用边界

外部 Skill 用来研究工作方法。实际执行遵循本仓库约定。无需批量安装第三方 Skill、运行仓库脚本或迁移渲染框架。若后续要拿具体代码或素材，先核对相应版本和许可，保留来源、作者与署名。上述链接指向活跃分支，正式复用时记录对应提交。
