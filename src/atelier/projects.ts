import type { ArtName } from './paint/presets'
import train from '@/assets/projects/exodus.webp'
import sentinel from '@/assets/projects/sentinel.webp'

type Words = [string, string]

/** Each project shows a painting: procedural (`art`) or a picture of the thing itself (`image`). */
export type Project = { to: string; name: string; kind: Words; line: Words } & ({ art: ArtName } | { image: string })

/** Index order. The original underwater homepage has its own three stations. */
export const projects: Project[] = [
  {
    to: '/alaya',
    art: 'pigment',
    name: 'Alaya',
    kind: ['Agent 记忆', 'Agent memory'],
    line: [
      '给 AI agent 做的长期记忆系统：管好什么该记、什么该忘，召回时能带回原始出处。',
      'A long-term memory system for AI agents: deciding what to keep or forget, and bringing back original sources on recall.',
    ],
  },
  {
    to: '/exodus',
    image: train,
    name: 'Exodus',
    kind: ['个人 AI 工作台', 'Personal AI workspace'],
    line: [
      '和 Bot 私聊，或把几个 Bot 拉进同一个群，一起写作和编程。',
      'Write and code with Bots in private conversations and shared rooms.',
    ],
  },
  {
    to: '/do-it',
    art: 'construction',
    name: 'do-it',
    kind: ['Agent 插件', 'Agent plugin'],
    line: [
      '给编程 agent 用的轻量插件：不塞复杂流程，只在关键节点提醒它改对地方、拿实测结果交差。',
      'A lightweight plugin for coding agents: no heavy workflow, just targeted checks so it fixes the right layer and backs up “done” with real test results.',
    ],
  },
  {
    to: '/sentinel',
    // the painted machine, switched on
    image: sentinel,
    name: 'SENTINEL',
    kind: ['叙事游戏', 'Narrative game'],
    line: [
      '半夜停电后，你作为最后一名人类审查员要在天亮前写出正式记录，而你能查到的资料全来自那台机器。',
      'After a midnight blackout, you’re the last human reviewer tasked with writing the official report before dawn—using records supplied entirely by the machine itself.',
    ],
  },
  {
    to: '/playground#veggie',
    art: 'landscape',
    name: 'Vegetarian-card',
    kind: ['早期尝试', 'Early sketch'],
    line: ['最早折腾过的一个素食菜谱卡片小原型。', 'An early prototype for a small vegetarian recipe-card app.'],
  },
]
