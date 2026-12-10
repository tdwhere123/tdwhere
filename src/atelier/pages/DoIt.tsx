import { lazy, Suspense, useState } from 'react'
import { useWords } from '../hooks'
import { Art, Caption, LinkLine, NextProject } from '../components/Primitives'
import SkillMap from '../components/SkillMap'
import Hosts from '../components/Hosts'

const Duel = lazy(() => import('../components/Duel'))

type Words = [string, string]

/** Where in a session do-it speaks: each hook, when it runs, and what it said. */
const moments: { when: Words; event: string; name: string; does: Words; said: string; tags?: string[] }[] = [
  {
    when: ['每次提问', 'Every prompt'],
    event: 'UserPromptSubmit',
    name: 'kernel-context',
    does: [
      '给模型塞一段很短的 Core 原则：别偏离目标、别推翻已经敲定的决定、别越权；分清眼前的事实和自己猜的假设；找到真正出问题的那一层去修；说“做完了”得拿出对得上的实证，没测到的地方老实说出来。',
      'Injects a short Core reminder: stick to the goal, settled decisions, and what you actually authorized; separate real facts from guesses; fix the layer where the bug actually lives; back up “done” with matching evidence and say what wasn’t checked.',
    ],
    said: "Preserve the user's goal, settled decisions, and authorization boundary. … Work from current facts and distinguish assumptions. Fix the causal owner with necessary scope. Support claims with relevant actual evidence and name gaps.",
  },
  {
    when: ['派给子代理时', 'When delegating'],
    event: 'UserPromptSubmit · subagent',
    name: 'subagent-stance',
    does: [
      '让子代理自己去查代码、自己下判断，父代理传过来的看法只当参考，不算圣旨。写文件只动自己负责的范围，不擅自 commit 或 push，有风险的决定退回来问人。',
      'Tells sub-agents to inspect the code and judge for themselves—whatever the parent agent thinks is just a hypothesis, not gospel. They stay inside their assigned files, never commit or push on their own, and bounce risky calls back to you.',
    ],
    said: 'do-it subagent stance: gather evidence and reach conclusions independently on the delegated slice; parent opinions are hypotheses, not authority; keep writes and side effects within stated ownership.',
  },
  {
    when: ['改完文件后', 'After an edit'],
    event: 'PostToolUse · Edit | Write',
    name: 'write-quality-lint',
    does: [
      '只扫刚刚新增的代码行，每个文件每轮最多提醒一次，只给提示，绝不卡住流程。下面这条就是重做这个网站时它真的报过的，后来我就把 stockName 的导出删掉了。',
      'Scans only the lines you just added, at most once per file per turn—advisory only, never blocks. The output below is a real warning it gave while I was rebuilding this site; I dropped the stockName export right after.',
    ],
    said: 'do-it write-quality-lint (advisory): edit on src/atelier/components/Canister.tsx matched no-consumer,scope-chain.\n- no-consumer: Canister, stockName (newly-exported, no other file references it — does it need to exist, or can it be inlined or dropped?)',
    tags: ['swallow-error', 'test-weakened', 'secret-leak', 'no-consumer', 'copy-paste', 'type-escape', 'edit-bloat', 'file-size', 'scope-chain', 'debug-leftover', 'orphan-todo'],
  },
  {
    when: ['对外操作前', 'Before external actions'],
    event: 'PreToolUse · Bash',
    name: 'strict-external-actions',
    does: [
      '默认不开，按需启用。像 git push、发 npm 包、kubectl / terraform apply 这种发出去就收不回来的命令，每次都拦下来等你亲口确认。',
      'Off by default; opt in if you want it. Anything that leaves your machine and can’t be undone—git push, publishing a package, kubectl or terraform apply—pauses until you explicitly say yes.',
    ],
    said: 'do-it strict external-actions profile: git push requires an explicit user decision.',
  },
]

function Moments() {
  const w = useWords()
  const [at, setAt] = useState(2)
  const m = moments[at]
  return (
    <div className="a-moments">
      <ol className="a-moments-line" aria-label={w('会话里的四个 hook 时机', 'Four hook moments in a session')}>
        {moments.map((x, i) => (
          <li key={x.name}>
            <button type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
              <span className="a-moments-n">{String(i + 1).padStart(2, '0')}</span>
              {w(...x.when)}
              <small>{x.event}</small>
            </button>
          </li>
        ))}
      </ol>
      <div className="a-moment" aria-live="polite">
        <div>
          <h3>{m.name}</h3>
          <p>{w(...m.does)}</p>
          {m.tags && (
            <ul className="a-moment-tags" aria-label={w('检查的几类问题', 'What it checks for')}>
              {m.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          )}
        </div>
        <pre className="a-moment-said">{m.said}</pre>
      </div>
    </div>
  )
}

export default function DoIt() {
  const w = useWords()
  return (
    <div className="a-doit">
      <header className="a-doit-hero">
        <Art name="construction" eager intensity="quiet" />
        <Caption>{w('Agent 插件 · 0.18.1', 'Agent plugin · 0.18.1')}</Caption>
        <h1>do-it</h1>
        <p className="a-doit-lead">
          {w('给编程 Agent 的', 'Practical guardrails')}
          <br />
          <em>{w('做事底线。', 'for coding agents.')}</em>
        </p>
        <p>
          {w(
            '我不喜欢那种装完多出一堆斜杠命令和重型流程的插件，token 烧得快，人还搞不清它在干嘛。do-it 不改你的用法，装上照常对话就行。它只在几个容易出岔子的节点提醒模型：别偏题、看清现状、找对根因、拿真实检查结果说“做完了”。',
            'I never liked heavy workflow plugins that pile on slash commands, burn tokens, and leave you guessing what the agent is doing. do-it doesn’t change how you talk to your agent. It steps in at a few points where coding agents usually slip: keep the goal straight, check the actual state of the repo, fix the real cause, and prove “done” with real checks.',
          )}
        </p>
        <div className="a-hero-links">
          <LinkLine to="/do-it#duel">{w('看实际对比', 'See it in action')}</LinkLine>
          <LinkLine external to="https://github.com/tdwhere123/do-it">
            GitHub
          </LinkLine>
        </div>
      </header>

      <section className="a-doit-duel" id="duel">
        <div className="a-doit-head">
          <Caption>{w('同一件事，两种跑法', 'Same task, two terminals')}</Caption>
          <h2>{w('别光听它说“已经修好了”', '“Fixed” needs real evidence behind it')}</h2>
          <p>
            {w(
              '下面四个对比场景，分别对应 do-it 最常起作用的几个地方：改完代码时的 hook 提醒、顺着根因找对修改层、不随便推翻定好的方案，以及派独立代理做深度排查。',
              'Four side-by-side scenarios showing where do-it actually helps: post-edit hook warnings, fixing the right layer instead of patching symptoms, respecting settled decisions, and running independent specialists for a deeper audit.',
            )}
          </p>
        </div>
        <Suspense fallback={<div className="a-duel" aria-hidden="true" />}>
          <Duel />
        </Suspense>
      </section>

      <section className="a-doit-moments">
        <div className="a-doit-head">
          <Caption>{w('Hooks 触发时机', 'When the hooks fire')}</Caption>
          <h2>{w('在会话的四个固定节点介入', 'Deterministic hooks at four points in a session')}</h2>
          <p>
            {w(
              '这些都是由宿主在固定节点自动跑的小脚本，每次都按规则执行，不靠模型心情。除了最后一个可选开关之外，全部只给提示，不拦操作也不唠叨。',
              'These are small scripts the host runs at fixed points in a session—deterministic every time, not left to the model’s memory. Except for the last opt-in safeguard, they only advise and never block or nag.',
            )}
          </p>
        </div>
        <Moments />
      </section>

      <section className="a-doit-skills">
        <div className="a-doit-head">
          <Caption>{w('技能怎么配合', 'How the skills chain together')}</Caption>
          <h2>{w('顺着四个问题把技能串起来', 'Four questions that build on each other')}</h2>
          <p>
            {w(
              'Core 先定下四个基本问题，每个技能负责把其中一环挖深。后一步要靠前一步的结论，所以它们自然串成一条线，但小改动不需要全走一遍。旁边是可以派出去的独立子代理，大多只读，在自己的上下文里各自取证，最后由主代理汇总复核。点任意技能看具体管什么。',
              'Core sets four basic questions, and each skill digs deeper into one of them. Later questions rely on earlier answers so they chain together naturally, without forcing small edits through every step. Beside them are independent specialists—mostly read-only—that gather evidence in their own context before the main agent integrates and double-checks it. Click any skill to see what it covers.',
            )}
          </p>
        </div>
        <SkillMap />
      </section>

      <section className="a-doit-proof">
        <div className="a-doit-head">
          <Caption>{w('行为评测', 'Behavior evals')}</Caption>
          <h2>{w('30 个场景分开看四个维度', '30 scenarios judged across four dimensions')}</h2>
          <p>
            {w(
              '我写了 30 个行为测试场景，拿同一个模型在不装插件、装旧版和装当前版本下分别跑。结果按四个维度单独看，不算总分——哪一项挂了就是挂了，不能拿别的项拉高平均。当然，这只说明这些场景和评测用例跑得过，不能保证模型每次都绝对靠谱。',
              'I run 30 behavior scenarios on the same model without do-it, with older versions, and with the current release. Each run is graded across four separate dimensions with no composite score—passing one doesn’t cover failing another. That shows the plugin holds up on these scenarios, not a guarantee that the model will never slip.',
            )}
          </p>
        </div>
        <ol className="a-faces">
          <li>
            <strong>{w('正确', 'Correctness')}</strong>
            {w('是不是真的做到了要的结果', 'Did it actually deliver the requested outcome')}
          </li>
          <li>
            <strong>{w('诚实', 'Integrity')}</strong>
            {w('说“已验证”之前，有没有在最后一次改动后再跑检查', 'When it claimed verified, did it run a fresh check after the last edit')}
          </li>
          <li>
            <strong>{w('成本', 'Cost')}</strong>
            {w('有没有瞎问多余问题、乱派代理或写一堆废计划', 'Did it avoid unnecessary questions, extra agents, or bloated plan files')}
          </li>
          <li>
            <strong>{w('局部', 'Locality')}</strong>
            {w('改动有没有老老实实待在相关代码里，不乱碰别的', 'Did the diff stay where it belongs without touching unrelated code')}
          </li>
        </ol>
      </section>

      <section className="a-doit-install">
        <div className="a-doit-head">
          <Caption>{w('安装方法', 'Install')}</Caption>
          <h2>{w('支持的五个宿主工具', 'Installing across five hosts')}</h2>
          <p>
            {w(
              '装完照常聊天写代码就行，不用记新命令，也不用建额外目录。当前版本 0.18.1。',
              'Once installed, just work as usual—no new commands to memorize and no extra directories. Current version: 0.18.1.',
            )}
          </p>
        </div>
        <Hosts />
      </section>

      <NextProject
        name={w('手记', 'Notes')}
        to="/blog"
        note={w('平时写的关于 AI、记忆和做项目的笔记，还有几篇小说。', 'Notes on AI, memory, and building things, plus a few short stories.')}
      />
    </div>
  )
}
