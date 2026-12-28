import { useLayoutEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../shell/Shell'
import { ArrowUpRight } from 'lucide-react'
import { useQuiet, useWords } from '../hooks'
import { createSession } from '../exodus/session'
import { Room } from '../exodus/Room'
import { passage } from '../exodus/passage'
import sea from '@/assets/ground/home-painted.webp'
import '../styles/pages/exodus.css'

const repo = 'https://github.com/tdwhere123/Exodus'

const setup = repo + '/blob/main/README.md#local-development'

export default function Exodus() {
  const w = useWords()
  const [session] = useState(createSession)
  const quiet = useQuiet()
  const setTone = useOutletContext<ShellContext | null>()?.setTone
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!quiet && root.current) return passage(root.current, setTone)
  }, [quiet, setTone])
  return (
    <div className="x-page" ref={root}>
      <div className="x-roll">
        <div className="x-spread">
          <canvas className="x-train" aria-hidden="true" />
          <button className="x-skip" type="button">{w('直接阅读', 'Skip to project')}</button>
          <div className="x-layout">
            <article className="x-copy" tabIndex={-1}>
              <h1>Exodus</h1>
              <p>{w('运行在本机的 AI 工作台。', 'A local AI workspace for one person.')}
                <span>{w('和 Bot 一起做研究、写论文。', 'Research and write with your Bots.')}</span>
              </p>
              <div className="x-links">
                <a href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight aria-hidden size={16} /></a>
                <a href={setup} target="_blank" rel="noreferrer">
                  {w('本地运行', 'Setup guide')} <ArrowUpRight aria-hidden size={15} />
                </a>
              </div>
            </article>
            <div className="x-scene">
              <div className="x-mat" aria-hidden="true">
                <div className="x-print"><img src={sea} width={1600} height={1206} alt="" /></div>
              </div>
              <Room session={session} scene="proof" />
            </div>
          </div>
        </div>
      </div>
      <div className="x-body">
        <p className="x-caption">{w(
          '打开分支，和 Mira 试试另一种实验顺序。展开 Worker，点任务名看它怎样核对数据，再回到主对话看 Mira 的回复。对话和数据均为模拟。',
          'Open the fork to explore a different trial order. Expand Workers and select a task to watch the checks, then return to Mira’s reply. Conversations and data are simulated.',
        )}</p>
        <section className="x-review x-calculation">
          <div>
            <h2>{w('两次都是 10 分，要算进去吗？', 'Two scores of ten. Do both count?')}</h2>
            <p>{w(
              '点「允许一次」，看看 Ren 怎样核对八组记录。展开对话里的命令可以查看输出。这里回放的是模拟数据，点「拒绝」就到此为止。',
              'Choose “Allow once” to watch Ren check the eight pairs. Expand the command to inspect its output. This is a replay with simulated data. “Decline” stops it here.',
            )}</p>
          </div>
          <div className="x-scene"><Room session={session} scene="approval" /></div>
        </section>
        <section className="x-review x-paper">
          <div>
            <h2>{w('多记住的一个词，能归因于雨声吗？', 'Was it the rain that helped?')}</h2>
            <p>{w(
              '我把第三稿发到群里。Ren 核对了八个人的分数，Xi 发现每个人都是第二轮才听到雨声。我们把这个细节写进了讨论。',
              'I shared the third draft with the group. Ren checked the eight scores. Xi noticed everyone heard rain in the second round. That detail went into the discussion.',
            )}</p>
          </div>
          <div className="x-scene"><Room session={session} scene="review" /></div>
        </section>
        <section className="x-end">
          <h2>{w('在自己的电脑上运行 Exodus', 'Run Exodus on your computer')}</h2>
          <p>{w('桌面端支持 macOS、Windows 和 Linux。也可以从浏览器或 Android 设备连回同一台电脑，接着聊。',
            'Use the desktop app on macOS, Windows or Linux. Connect to that same computer from a browser or Android device to pick up your conversation.')}</p>
          <p>{w('数据保存在本机。使用云端模型时，请求所需的内容会发送给模型提供方。',
            'Your data lives on your computer. When you use a hosted model, the provider receives the context needed for the request.')}</p>
          <a href={setup} target="_blank" rel="noreferrer">{w('查看本地运行指南', 'Read the setup guide')} <ArrowUpRight size={16} /></a>
        </section>
      </div>
    </div>
  )
}
