import { useWords } from '../hooks'
import {
  Art,
  Caption,
  LinkLine,
  Reveal,
  NextProject,
} from '../components/Primitives'
import MemoryScene from '../components/MemoryScene'

export default function Alaya() {
  const w = useWords()
  return (
    <div className="a-alaya a-project-page">
      <header className="a-alaya-hero">
        <Art name="pigment" eager />
        <Caption>{w('Agent 长期记忆 · 开发中', 'Agent long-term memory · in progress')}</Caption>
        <h1>
          Alaya
          <em>
            {w(
              '给 Agent 做的可治理记忆层。',
              'A governed memory layer for agents.',
            )}
          </em>
        </h1>
        <p>
          {w(
            '模型的上下文窗口就这么大，把以前聊过的话全塞进去，它只会抓不住重点。更麻烦的是记忆会腐化：随口提过的偏好被过度泛化，过时的决定还在起作用。Alaya 想把这件事管起来——原始记录留着可查，写入时管住时效和替代，用的时候只在预算里拿回现在还成立的那几条。',
            'A model only holds so much in its context window. Stuffing every past chat log back in makes it lose focus, and unmanaged memory rots over time: an offhand preference turns into a rigid rule, and outdated decisions keep firing. Alaya is my ongoing attempt to govern agent memory—keeping raw records traceable, controlling what gets written or superseded, and pulling back only what still holds up within budget.',
          )}
        </p>
        <div className="a-hero-links">
          <LinkLine to="/alaya#recall">
            {w('看召回过程', 'Walk through recall')}
          </LinkLine>
          <LinkLine to="https://github.com/tdwhere123" external>
            GitHub
          </LinkLine>
        </div>
      </header>

      <section className="a-memory-thesis">
        <Caption>
          {w('为什么不能全塞进去', 'Why keeping everything fails')}
        </Caption>
        <Reveal>
          <h2>
            {w(
              '全记下来不算记忆，放任不管的记忆还会慢慢失真。',
              'Remembering everything is not memory, and unchecked records drift over time.',
            )}
          </h2>
        </Reveal>
        <p>
          {w(
            '一条已经作废的旧方案、一条正在执行的约束、一份原始配置，谈的都是同一个项目，但份量完全不同。只靠向量相似度去捞，很容易把过时的决定一起带回提示词；如果再让模型自己给自己的记忆打分，幻觉和偏见就会一轮轮自我放大。',
            'A retired design, an active constraint, and a source config file can all mention the same topic without deserving the same weight. Vector similarity alone easily drags superseded decisions back into the prompt, and letting a model grade its own memories compounds drift round after round.',
          )}
        </p>
      </section>

      <section id="recall" className="a-recall-chapter">
        <div className="a-chapter-heading">
          <Caption>{w('召回演示', 'Recall walkthrough')}</Caption>
          <h2>
            {w(
              '一条问题进来，怎么筛出能进上下文的那几条？',
              'When a question arrives, how do a few records make the cut?',
            )}
          </h2>
          <p>
            {w(
              '下面放了 9 条固定样例，像暗房里前后错开的底片。换一个问题，按步骤看范围收窄、候选点亮、关联展开，最后调一下上下文预算——只有合焦的那几片会进到这一轮上下文里。直接点任意一片可以看原文和出处。',
              'Below are nine fixed records arranged in depth like darkroom glass plates. Pick a question and step through scoping, candidate activation, link expansion, and budget filtering—only the plates pulled into sharp focus enter the context. Click any plate to inspect its wording and source.',
            )}
          </p>
        </div>
        <MemoryScene />
      </section>

      <section className="a-principles">
        <article>
          <h3>{w('原始记录和视图分开', 'Keep raw records separate from views')}</h3>
          <p>
            {w(
              '历史对话先按原始日志留下来，再从里面整理出摘要、索引和关系图。如果只存模型总结完的一句话，等以后发现记错了，连它当初怎么来的都查不到。',
              'Store past turns as a traceable raw ledger first, and derive summaries, indexes, and graph views on top. If you only keep a model paraphrase, you cannot trace where a bad memory came from later.',
            )}
          </p>
        </article>
        <article>
          <h3>{w('写入的时候就得管住', 'Govern writes, not just retrieval')}</h3>
          <p>
            {w(
              '模型可以提议“这件事值得记住”，但要不要写、有没有时效、是不是推翻了旧记录、需不需要人确认，应该由明确的规则处理，不能全交给模型自己拍板。',
              'A model can propose that something is worth remembering, but whether it gets saved, expires, supersedes an older rule, or requires confirmation needs explicit policy instead of self-grading.',
            )}
          </p>
        </article>
        <article>
          <h3>{w('按预算取证，不按相似度堆满', 'Filter by budget, not raw similarity')}</h3>
          <p>
            {w(
              '平时习惯用 Python，不代表眼前这个前端项目也该用 Python。关联可以帮着扩大候选，但最后进上下文的，得是当前还有效、彼此不重复、带着出处的几条。',
              'Preferring Python in general does not mean the current frontend task should use it. Links help surface candidates, while the final context should keep only current, complementary records with their sources.',
            )}
          </p>
        </article>
      </section>

      <section className="a-boundary-note">
        <Caption>{w('演示边界', 'Scope note')}</Caption>
        <p>
          {w(
            '上面的交互用的是 9 条写死在前端里的样例，预算按条数计，用来把“先划范围、再顺关联、最后按预算取有效证据”的过程摊开看。这里不连 Alaya 的真实索引、模型或评测集，也不把示意动画当成算法效果证明。',
            'The walkthrough above runs on nine static fixture records with an item-count budget to illustrate scoping, linking, and budgeted selection. It does not invoke Alaya’s real index, models, or benchmarks, and the animation is not proof of retrieval quality.',
          )}
        </p>
        <div className="a-boundary-links">
          <LinkLine to="/blog/agent-memory-governance">
            {w('读关于 Agent 记忆治理的笔记', 'Read the note on agent memory governance')}
          </LinkLine>
          <LinkLine to="/blog/memory-retrieval-and-write">
            {w('读关于召回与写入结构的笔记', 'Read the note on retrieval and write structure')}
          </LinkLine>
        </div>
      </section>

      <NextProject
        name="do-it"
        to="/do-it"
        note={w(
          '记忆之外，怎么约束 Agent 干活。',
          'Beyond memory: keeping an agent disciplined while it works.',
        )}
      />
    </div>
  )
}
