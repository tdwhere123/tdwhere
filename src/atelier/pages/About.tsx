import { useState } from 'react'
import { useWords } from '../hooks'
import { Art, LinkLine, NextProject } from '../components/Primitives'
export default function About() {
  const w = useWords(),
    [focus, setFocus] = useState(0)
  const thoughts = [
    {
      label: w('为什么做', 'Why'),
      text: w(
        '给模型套壳没什么意思。我更关心实际干活时的问题：任务拉长、上下文一乱，靠什么还能把事稳稳接下去。',
        'Wrapping a model in another UI doesn’t interest me much. I care more about what happens once a task stretches out and the context gets messy—what actually keeps the work moving.',
      ),
    },
    {
      label: w('怎么做', 'How'),
      text: w(
        '我负责把问题想清楚、定方向和结构，具体实现和 coding agent 一起跑。方案本来就不是用来供着的，测试和实验一跑，不对就直接推翻重来。',
        'I handle problem framing, direction, and structure, and build alongside coding agents. A design isn’t sacred—if a test or experiment shows it’s wrong, I’d rather tear it down and change it.',
      ),
    },
    {
      label: w('留什么', 'What stays'),
      text: w(
        '比起看起来什么都能干的系统，我更看重边界清楚、每步都有据可查。没想明白的地方直接摊出来，比硬装懂强得多。',
        'I’d rather have clear boundaries and results you can verify than a system that pretends to do everything. Leaving the open questions in plain sight is better than faking certainty.',
      ),
    },
  ]
  return (
    <div className="a-about">
      <header className="a-about-hero">
        <div className="a-about-plate">
          <Art name="landscape" eager />
        </div>
        <h1 data-rise>{w('我是阿黄', 'I’m 阿黄')}</h1>
        <p className="a-about-lead" data-fade="0.3">{w('做自己天天用得上的 AI 工具。', 'Building AI tools I actually use every day.')}</p>
        <div className="a-about-intro" data-fade="0.45">
          <p>
            {w(
              '最开始也没想过专门做什么 AI 产品，更不想再给大模型套一层壳。每天拿 coding agent 写东西，装过那种特别重的工作流插件，token 烧得飞快，自己反而搞不清它在干嘛。用久了，绕不开的其实就两件很实际的事：怎么让 agent 跨几周记住东西还不越记越乱，以及怎么让它别偷懒、别没验证就说“做好了”。Alaya 和 do-it 都是这么做出来的。',
              'I never set out to build another shiny wrapper around LLMs. Using coding agents every day—and burning through tokens on heavy workflow plugins that never made things clearer—I kept running into two practical problems: how an agent remembers things over weeks without its memory rotting, and how to keep it from cutting corners or calling work done without checking. That’s how Alaya and do-it started.',
            )}
          </p>
          <p>
            {w(
              '对我来说，想明白一个想法最快的办法就是动手做出来。光在脑子里想都很完美，跑起来才知道哪儿会断、边界在哪儿，然后顺着新问题继续改。代码之外，平时拍 35mm 胶片，写点文章，偶尔写写小说。',
              'For me, building something is the fastest way to see where an idea breaks. Everything looks tidy on paper until you run it, see what fails, and follow the next question. Outside of code, I shoot 35mm film, write essays, and occasionally try my hand at fiction.',
            )}
          </p>
        </div>
      </header>
      <section className="a-about-questions">
        <p className="a-about-label">{w('一直绕不开的两个问题', 'Two problems I keep coming back to')}</p>
        <article data-fade>
          <h2>{w('跨几周以后，记忆怎么不腐化？', 'How do you stop memory from rotting over weeks?')}</h2>
          <p>
            {w(
              '什么该留、什么该忘，什么时候需要人来确认，找回来时能不能带上出处。',
              'What should be kept, what should fade, when a human needs to confirm, and whether recalled notes still carry their source.',
            )}
          </p>
          <LinkLine to="/alaya">Alaya</LinkLine>
        </article>
        <article data-fade="0.1">
          <h2>{w('怎么确认它真的做完了？', 'How do you know it’s actually done?')}</h2>
          <p>
            {w(
              '别光靠模型嘴上说“已修复”，改对了地方、跑过真正的检查，才算数。',
              'Don’t just take the model’s word for it. Fix the actual cause and check the result with real evidence.',
            )}
          </p>
          <LinkLine to="/do-it">do-it</LinkLine>
        </article>
      </section>
      <section className="a-about-method">
        <div>
          <p className="a-about-label">{w('做事习惯', 'How I work')}</p>
          <h2 data-rise>{w('几个一直在意的点', 'A few things I care about')}</h2>
        </div>
        <div>
          <div
            className="a-task-choices"
            role="group"
            aria-label={w('工作方式', 'Working method')}
          >
            {thoughts.map((t, i) => (
              <button
                key={t.label}
                aria-pressed={focus === i}
                onClick={() => setFocus(i)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p aria-live="polite">{thoughts[focus].text}</p>
        </div>
      </section>
      <NextProject
        name={w('手记', 'Notes')}
        to="/blog"
        note={w('写过的文章和几篇小说，大多和 AI、记忆和学习有关。', 'Essays on AI, memory, and learning, plus a few short stories.')}
      />
    </div>
  )
}
