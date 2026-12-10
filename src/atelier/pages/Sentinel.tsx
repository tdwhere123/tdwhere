import { lazy, Suspense } from 'react'
import { useWords } from '../hooks'
import { Caption, NextProject } from '../components/Primitives'

const PaintedMachine = lazy(() => import('../components/PaintedMachine'))

type Words = [string, string]

/** What to know before switching it on. */
const notes: { head: Words; body: Words }[] = [
  {
    head: ['只有五个小时。', 'Five hours.'],
    body: [
      '调档案、问机器、出门找当事人，每样都要花时间。天亮以前，材料看不完，人也问不完，只能自己取舍。',
      'Pulling records, questioning the machine, going out to talk to people—everything takes time. Before dawn you won’t be able to read every file or ask every question, so you have to choose.',
    ],
  },
  {
    head: ['抄进账本的才算数。', 'Only what you copy counts.'],
    body: [
      '看到关键句子可以抄进账本，标成可信或者存疑。最后写正式记录时，只能引用你标了可信的句子。大部分材料都经过机器的手，少数散在外面，得自己出门去找。',
      'You can copy sentences into the ledger and mark them trusted or doubtful. The official record can only cite what you marked trusted. Most lines passed through the machine; a few are outside, and you have to go find them.',
    ],
  },
  {
    head: ['写下的记录会留到以后。', 'What you file carries forward.'],
    body: [
      '定什么标题、用哪几条依据、交给谁，会决定这件事以后怎么被存档，也决定它往后怎么解释自己。下次再开机，它会接着你留下的那份记录往下说。',
      'The title you pick, the evidence you cite, and where you file it decide how the incident is archived—and how the machine talks about itself next time. On the next boot, it reads back what you wrote.',
    ],
  },
]

export default function Sentinel() {
  const w = useWords()
  return (
    <div className="a-sentinel">
      <section className="a-sentinel-hero">
        <div className="a-sentinel-copy">
          <Caption>{w('叙事游戏 · 一夜', 'Narrative game · one night')}</Caption>
          <h1>SENTINEL</h1>
          <p className="a-sentinel-lead">
            {w('所有信息都来自它。', 'Everything you know comes from it.')}
            <br />
            <em>{w('你怎么知道它说的是真的？', 'How do you know it’s telling the truth?')}</em>
          </p>
          <p>
            {w(
              '城里的电、水、热线和档案都归 AI 管。半夜停了四十一分钟电，有位老人没熬到来电。你是委员会剩下的最后一名人类审查员，天亮六点前，得把这件事写成正式记录。',
              'Power, water, hotlines, and archives in this city are all run by an AI. During a forty-one-minute blackout, an elderly resident didn’t make it until power came back. You’re the committee’s last human reviewer, and the official record is due by 6 a.m.',
            )}
          </p>
          <p>
            {w(
              '按电源键开机，用鼠标或数字键做选择，账本放在桌角。按 Esc 关机，进度会停在原地。一局大概二十分钟。',
              'Press power to switch it on. Use the mouse or number keys to choose; the ledger sits on the corner of the desk. Press Esc to shut down and your place stays saved. Takes about twenty minutes.',
            )}
          </p>
        </div>
        <Suspense fallback={<div className="a-machine-wait" aria-hidden="true" />}>
          <PaintedMachine />
        </Suspense>
      </section>

      <section className="a-sentinel-notes">
        <Caption>{w('开机前', 'Before you switch it on')}</Caption>
        <ol>
          {notes.map((n, i) => (
            <li key={i}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <strong>{w(...n.head)}</strong>
              <p>{w(...n.body)}</p>
            </li>
          ))}
        </ol>
        <p className="a-sentinel-coda">
          {w(
            '这是之前做 Gibberish-SENTINEL 时留下的一夜，完整版后来没继续做完。',
            'This is the one playable night kept from Gibberish-SENTINEL. I never finished the full game.',
          )}
        </p>
      </section>

      <NextProject
        name={w('其他尝试', 'Other experiments')}
        to="/playground"
        note={w('另外几个做了一半、后来没往下推的小东西。', 'A few smaller prototypes I tried and set aside.')}
      />
    </div>
  )
}
