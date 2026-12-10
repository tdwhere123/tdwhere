export type EraId = 'cube' | 'field' | 'atelier' | 'pond' | 'pool' | 'lake'

export type Words = readonly [zh: string, en: string]

export type FormerEra = {
  id: EraId
  route: `/former/${EraId}`
  commit: string
  commits: readonly string[]
  date: string
  span: Words
  title: Words
  shortTitle: Words
  monument: Words
  summary: Words
  whatItTried: Words
  whyRetired: Words
  enterLabel: Words
}

/**
 * All six retired homepages in chronological order, each backed by its real
 * historical commit restored under `src/atelier/former/sites/<era>/`.
 */
export const FORMER_ERAS: readonly FormerEra[] = [
  {
    id: 'cube',
    route: '/former/cube',
    commit: '4081cad',
    commits: ['4081cad'],
    date: '2026-07-27',
    span: ['第一代 · 2026.07', '1st · Jul 2026'],
    title: ['展馆与滚木立方体', 'Museum & Rolling Cube'],
    shortTitle: ['滚木立方体', 'Rolling Cube'],
    monument: ['灰石展台与六面石方', 'Limestone plinth & six-sided cube'],
    summary: [
      '第一版正式上线的首页。中间摆了一块可以按方向键或 WASD 翻滚的 3D 石头立方体，六个面分别装进不同项目，翻到哪一面，旁边的毛笔字就写出来。',
      'The first homepage I shipped. A 3D stone cube sat in the center of a warm limestone gallery; rolling it with arrow keys or WASD revealed each project in brush ink beside it.',
    ],
    whatItTried: [
      '不想做成千篇一律的简历卡片页，就试着把个人站当成一个安静的小展厅，让访客亲手把作品一块块翻出来看。',
      'I wanted to avoid another generic portfolio grid, so I built a quiet little gallery where you physically roll a cube to uncover each project.',
    ],
    whyRetired: [
      '互动确实好玩，但信息藏得太深了。第一次点进来的人如果没按方向键，根本不知道我做过哪些东西，手机端也只能退化成左右滑屏。',
      'It was fun to play with, but it hid too much. First-time visitors who did not press the arrow keys missed the work entirely, and on phones it had to fall back to a swipe deck.',
    ],
    enterLabel: ['进入这一版正式首页', 'Open this homepage'],
  },
  {
    id: 'field',
    route: '/former/field',
    commit: 'c7fdb1f',
    commits: ['c7fdb1f'],
    date: '2026-08-02',
    span: ['第二代 · 2026.08', '2nd · Aug 2026'],
    title: ['联想记忆场与公式墙', 'Associative Field & Formulas'],
    shortTitle: ['联想记忆场', 'Memory Field'],
    monument: ['黄铜浑仪与记忆节点', 'Brass armillary & memory nodes'],
    summary: [
      '保留了顶部的 3D 立方体，但把底色换亮了，在立方体背后和下方加了一整片会自己连线激活的联想粒子场，把项目目录和 Alaya 的数学公式排在了一起。',
      'Kept the 3D cube on top on a brighter cream wall, then added a live associative particle field behind and below it alongside a plain project index and the Alaya math formulas.',
    ],
    whatItTried: [
      '那段时间正在密集写 Alaya 的理论骨架，顺手把“写入、传播、选择”做成了一块实时演算的画布，鼠标滑过项目列表，左边对应的节点就会亮起来。',
      'I was deep into Alaya’s math core at the time and turned write, propagate, and select into a live canvas—hovering any project lit up its anchor nodes.',
    ],
    whyRetired: [
      '立方体加粒子场加公式，页面里塞进了两套完全不同的视觉语言，读起来有点累，也越来越像一份技术白皮书，少了点人味。',
      'Stacking the cube, the particle field, and KaTeX equations forced two unrelated visual languages onto one page. It started reading like a white paper instead of a personal site.',
    ],
    enterLabel: ['进入这一版正式首页', 'Open this homepage'],
  },
  {
    id: 'atelier',
    route: '/former/atelier',
    commit: 'c5fb0c6',
    commits: ['c5fb0c6'],
    date: '2026-10-10',
    span: ['第三代 · 2026.10', '3rd · Oct 2026'],
    title: ['画室长卷', 'Painted Atelier Scroll'],
    shortTitle: ['画室长卷', 'Atelier Scroll'],
    monument: ['画架与湿颜料画布', 'Studio easel & wet canvases'],
    summary: [
      '把旧的展馆整体推倒，第一次换上自己写的 WebGL2 油画笔触引擎。开屏是“让记忆，成为下一步。”，点右边题字可以切色釉，往下滚是 Alaya、do-it、Write-Right 和手记长卷。',
      'Rebuilt from scratch on my own WebGL2 oil-paint engine. Opened with “A longer memory. A further step.”, clickable inscribed studies that shifted the glaze, and a long editorial scroll through the projects and notes.',
    ],
    whatItTried: [
      '想把整张网页做成一块能沾上鼠标笔触的画布，让每个项目都有自己的底色和质感，而不是贴几张截图了事。',
      'I wanted the whole site to feel like a single painted canvas that reacted to the pointer, giving each project its own brushwork instead of pasted screenshots.',
    ],
    whyRetired: [
      '长卷做得很完整，但写到后来觉得太“杂志排版”了——英文副标、编号、对仗句太多，看着不够松弛，也不够直接。',
      'It was thorough, but it leaned too hard into magazine layout—too many English captions, section numbers, and balanced couplets. It felt overdressed.',
    ],
    enterLabel: ['进入这一版正式首页', 'Open this homepage'],
  },
  {
    id: 'pond',
    route: '/former/pond',
    commit: '5f03bc1',
    commits: ['5f03bc1'],
    date: '2026-10-12',
    span: ['第四代 · 2026.10', '4th · Oct 2026'],
    title: ['五时雨落池塘', 'Five-Hour Pinned Pond'],
    shortTitle: ['雨落池塘', 'Rain Pond'],
    monument: ['石水钵与浮萍涟漪', 'Carved stone basin & ripples'],
    summary: [
      '进门先是一场下在油画水面上的雨，点开中间的方口才落进首页。整页固定在一面池塘前，每滚一屏换一个时辰：雨、夜、拂晓、白昼、黄昏。',
      'Opened with rain falling across painted water around a small square aperture. Inside, the page stayed pinned over one pond that shifted through five hours as you scrolled: rain, night, dawn, day, and dusk.',
    ],
    whatItTried: [
      '受莫奈睡莲和连作的启发，试着只留一幅画，让文字在原地翻页，用天色变化把项目、手记和别处串起来。',
      'Inspired by Monet’s pond series, I tried holding a single painting in place while chapters turned over it and the hour of day carried you from projects to notes.',
    ],
    whyRetired: [
      '整页强行分页吸附滚动，用久了会觉得卡手，而且程序画出来的池塘看多了还是有点像电脑生成的，比不上自己真实拍下来的那张海。',
      'Mandatory snap-scrolling felt restrictive after a few visits, and the procedural pond still looked generated next to an actual photograph I shot myself.',
    ],
    enterLabel: ['进入这一版正式首页', 'Open this homepage'],
  },
  {
    id: 'pool',
    route: '/former/pool',
    commit: '9054c72',
    commits: ['9054c72'],
    date: '2026-10-17',
    span: ['第五代 · 2026.10', '5th · Oct 2026'],
    title: ['纸上方池与落雨', 'Cubic Pool & Rain on Paper'],
    shortTitle: ['纸上方池', 'Paper Pool'],
    monument: ['纸台、正方水池与雨丝涟漪', 'Paper slab, cubic water block & rain'],
    summary: [
      '第一次把自己拍的朱家尖胶片海搬上首页。进门前先在纸面正中放了一块斜着角的正方体水池，雨丝落进方池、在水面和透明水壁间荡开涟漪；点“点击进入”就沉进池里，一笔笔铺出朱家尖的海与底部四扇门。',
      'The first version built around my own film photograph of the sea at Zhujiajian. It opened on a cubic block of water resting in the middle of a sheet of paper under falling rain; clicking Enter sank straight through the ripples into the painted sea and four numbered doors.',
    ],
    whatItTried: [
      '告别程序画出来的池塘，改用真实胶片重绘的海浪做主画布；进门前的方池完全由着色器画在纸上，跟着访客当地时间变天色，轻点水面就能敲出涟漪。',
      'Moved away from procedural landscapes to repaint my own film shot, while giving the entrance a shader-painted square pool on paper that followed the visitor’s local hour and answered every touch with ripples.',
    ],
    whyRetired: [
      '方池干净克制，但多看几天又觉得水面上太空了——总想往里面放一台会转的增氧机和几只划水的白骨顶鸡，顺着这个念头，几天后就长出了第六代湖面序曲。',
      'The square pool was clean and quiet, yet after a few days the water felt too empty—I kept wanting to place a spinning aerator and a couple of paddling coots on it, which grew into the sixth-generation lake overture.',
    ],
    enterLabel: ['进入这一版正式首页', 'Open this homepage'],
  },
  {
    id: 'lake',
    route: '/former/lake',
    commit: '2c68f51',
    commits: ['2c68f51'],
    date: '2026-10-23',
    span: ['第六代 · 2026.10', '6th · Oct 2026'],
    title: ['增氧机与白骨顶鸡湖面', 'Aerator & Coots Lake'],
    shortTitle: ['湖面序曲', 'Lake Overture'],
    monument: ['木桩、增氧机与白骨顶鸡', 'Jetty pilings, aerator & coots'],
    summary: [
      '进站先在纸面上落下一块立体湖水：有自己做的增氧机模型、在浮筒边游来游去的白骨顶鸡，还有跟着当地时刻走的晴雨天色；点进去则是朱家尖的海与底部四扇门。',
      'Greeted visitors with a 3D block of water sitting on paper—complete with a painted aerator, paddling coots, and live island weather—opening into the sea at Zhujiajian and four numbered doors along the bottom.',
    ],
    whatItTried: [
      '想做一个不急着自我介绍的入口：如果愿意，你可以在门口听一会儿水轮转、戳戳水面逗一下骨顶鸡，再推门进来。',
      'I wanted an entrance that was in no rush to pitch anything: you could linger by the water, toggle the aerator, or nudge the coots before stepping inside.',
    ],
    whyRetired: [
      '两个 GLB 模型加一整套 3D 湖面场景太重了，首次打开等得久；把门收成四个单词以后，首页反而连“我是谁、我在做什么”都没说清楚。',
      'Loading two GLB models and a full 3D lake scene slowed down first load, and trimming the home screen down to four bare door labels left visitors without a plain introduction to who I am.',
    ],
    enterLabel: ['进入这一版正式首页', 'Open this homepage'],
  },
] as const

export const CURRENT_GENERATION = {
  title: ['现在这一版 · 朱家尖的海', 'Current · The sea at Zhujiajian'] as Words,
  note: [
    '去掉了厚重的 3D 序曲和复杂排版，留下一张自己拍的朱家尖海浪、一句直白的自我介绍，顺着海水往下看就是正在做的事。',
    'Dropped the heavy 3D overture and magazine chrome—just my own film shot of Zhujiajian, a plain introduction, and the work rising as you scroll.',
  ] as Words,
  linkLabel: ['回到现在的首页', 'Back to current home'] as Words,
} as const

export function isEraId(value: string | undefined): value is EraId {
  return FORMER_ERAS.some((era) => era.id === value)
}

export function eraById(id: EraId): FormerEra {
  const found = FORMER_ERAS.find((era) => era.id === id)
  if (!found) throw new Error(`Unknown former era: ${id}`)
  return found
}
