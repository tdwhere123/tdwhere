import {
  timelineItem,
  timelineWindow,
  createdAt,
} from "../test/domains/conversation/timeline/timeline.test-fixtures"
import { emptyDomainProjectionState, currentBindingKey } from "@exodus/client-runtime/protocol/projection"
import { useSyncExternalStore } from "react"
import * as Option from "effect/Option"
import * as Cause from "effect/Cause"
// Fictional, paired pilot observations. The table, timelines, and receipts
// describe the same example. No provider, file system, or command transport.

const stamp = "2026-04-17T09:42:00Z"
const observations = [
  ["P01", 8, 10],
  ["P02", 9, 8],
  ["P03", 6, 9],
  ["P04", 10, 10],
  ["P05", 8, 9],
  ["P06", 7, 8],
  ["P07", 9, 8],
  ["P08", 7, 10],
]
export const documents = ["manuscript.md", "observations.md", "protocol.md"]
export function research(zh) {
  const pick = (a, b) => (zh ? a : b)
  const title = pick("雨声与词语回忆", "Rainfall and word recall")
  const table = [
    "| ID | " + pick("安静 | 雨声 | 差值 |", "Quiet | Rain | Change |"),
    "| :--- | ---: | ---: | ---: |",
    ...observations.map(([id, a, b]) => "| " + [id, a, b, b - a].join(" | ") + " |"),
  ].join("\n")
  const abstract = pick(
    "八名参与者分别在安静和雨声条件下回忆词语。每组共 12 个词。安静时平均记起 8 个，雨声下平均记起 9 个。",
    "Eight participants recalled words in quiet and with recorded rain. Out of 12 words, mean recall was eight in quiet and nine with rain.",
  )
  const result = pick(
    "五人在雨声下记起的词更多，两人更少，一人没有变化。这个差异只描述这八个人的表现。",
    "Five recalled more words in rain, two recalled fewer, and one had the same score. These differences describe this sample alone.",
  )
  const limit = pick(
    "所有人都先做安静组，再做雨声组。第二轮更熟悉任务，也可能让人多记住几个词。现有记录无法把练习效应和声音条件分开。",
    "Everyone completed the quiet block first. Familiarity with the task could also improve recall in the second block. This design cannot separate practice from the sound condition.",
  )
  const next = pick(
    "下一轮让一半的人先听雨声，另一半先在安静环境中完成任务，两套词表也交换顺序。",
    "Start half of the next sample in rain and half in quiet. Counterbalance the two word lists as well.",
  )
  const manuscript = [
    "# " + title,
    pick("预实验手稿 · 第三稿 · 模拟数据", "Pilot manuscript · Draft 3 · Simulated data"),
    "## " + pick("摘要", "Abstract"),
    abstract,
    "## " + pick("结果", "Results"),
    result,
    "## " + pick("讨论", "Discussion"),
    limit,
    next,
  ].join("\n\n")
  const protocol = pick(
    "听完一组词后，用一分钟写下还记得的词。两次使用不同的词表，每个词只记一次。",
    "After each list, write down the words recalled in one minute. Use different lists and score each word once.",
  )
  const files = {
    "manuscript.md": manuscript,
    "observations.csv": ["participant,quiet,rain", ...observations.map((row) => row.join(","))].join("\n"),
    "summarize.py": `import csv
import sys
from statistics import mean

with open(sys.argv[1], encoding="utf-8") as source:
    rows = list(csv.DictReader(source))

quiet = [int(r["quiet"]) for r in rows]
rain = [int(r["rain"]) for r in rows]
delta = [b - a for a, b in zip(quiet, rain)]

print("Pairs", len(rows))
print("Mean (quiet)", mean(quiet))
print("Mean (rain)", mean(rain))
print("Improved", sum(d > 0 for d in delta))
print("Unchanged", delta.count(0))
print("Declined", sum(d < 0 for d in delta))`,
    "summary.md": [
      "# " + pick("配对统计", "Paired summary"),
      pick("8 组记录 · 已隐去参与者编号", "8 pairs · Participant IDs omitted"),
      pick("| 条件 | 平均回忆词数 |", "| Condition | Mean recall |"),
      "| --- | ---: |",
      pick("| 安静 | 8 |", "| Quiet | 8 |"),
      pick("| 雨声 | 9 |", "| Rain | 9 |"),
      "",
      result,
      "",
      limit,
    ].join("\n"),

    "observations.md": [
      "# " + pick("逐人记录", "Individual observations"),
      pick(
        "模拟数据 · 每项满分 12，差值为雨声减安静。",
        "Simulated scores out of 12. Change is rain minus quiet.",
      ),
      table,
      result,
    ].join("\n\n"),
    "protocol.md": [
      "# " + pick("实验记录", "Protocol"),
      protocol,
      "## " + pick("顺序", "Order"),
      limit,
      "## " + pick("修订计划", "Revision"),
      next,
    ].join("\n\n"),
  }
  const matters = [
    [
      "draft",
      pick("雨声与词语回忆 · 论文初稿", "Rainfall and word recall · Draft"),
      pick("多记住的一个词，能归因于雨声吗？", "Can we attribute one extra word to rain?"),
      pick("写清楚这次预实验能说明什么。", "Describe what the pilot can tell us."),
      pick("只报告观察到的差异，不写因果结论。", "Report the observed difference without inferring a cause."),
      abstract,
      pick(
        "补上实验顺序的限制，再核对一次摘要。",
        "State the limitation of the fixed order and recheck the abstract.",
      ),
      "manuscript.md",
    ],
    [
      "order",
      pick("第二轮实验的顺序", "Order of the next experiment"),
      pick("如果先听雨声，结果会一样吗？", "What if rain comes first?"),
      pick("分开声音和练习的影响。", "Separate the effects of practice and sound."),
      next,
      limit,
      protocol,
      "protocol.md",
    ],
    [
      "records",
      pick("复核八份回忆记录", "Check the eight records"),
      pick("哪些人的得分下降了？", "Whose scores fell?"),
      pick("按参与者配对核对两轮记录。", "Check the two scores for each participant."),
      pick("保留所有八对记录。", "Keep all eight pairs."),
      result,
      pick("把逐人记录放进附录。", "Include the pairs in the appendix."),
      "observations.md",
    ],
    [
      "lists",
      pick("两套词表的计分规则", "Scoring the lists"),
      pick("同一个词写了两次怎么算？", "How do we count a repeated word?"),
      protocol,
      pick("重复的词只计一次。", "Count each word only once."),
      pick("已核对原始计分表。", "Checked the scoring sheet."),
      "",
      "protocol.md",
    ],
  ].map(([matterId, title, question, goal, decisions, progress, next, file]) => {
    const text = { title, questions: [question], goal, decisions, progress, next }
    const card = {
      matterId,
      title,
      questions: text.questions,
      status: matterId === "lists" ? "completed" : "active",
      updatedAt: stamp,
      version: 1,
      outputs: [{ documentId: file, title: file }],
    }
    return {
      kind: "open",
      text,
      card,
      discussions: [],
      shares: [{ botId: "mira", text, snapshotId: matterId }],
      sources: [],
    }
  })
  const chats = {
    mira: zh
      ? [
          "第三稿里这句「雨声有助于记忆」，是不是写得太满了？",
          "八个人都是第二轮才听到雨声。多记住一个词，也可能只是练熟了。",
          "那先核对每个人的分数，再改摘要。",
          "五个人多记了，P02 和 P07 各少记一个，P04 两轮一样。",
        ]
      : [
          "Does the draft go too far in saying that rain improves memory?",
          "Everyone did the quiet block first. On the second pass they already knew what to expect.",
          "Check the eight pairs and see how we could revise the abstract.",
          "One more word on average. P02 and P07 recalled one fewer, and P04 was unchanged. I included those cases in the results.",
        ],
    ren: zh
      ? [
          "P04 的两个 10 是重复记录吗？",
          "两轮都是 10，差值是零。算平均数时这组也得保留。我可以把八组记录汇总一下，去掉编号。",
        ]
      : ["Is P04 duplicated?", "Two separate scores of ten. Keep the zero difference."],
    xi: zh
      ? ["下一轮先放雨声？", "只换一次顺序还是分不开练习的影响。可以让一半人先听雨声。"]
      : ["Rain first next time?", "Counterbalance the order. Start half the participants in rain."],
    fork: zh ? ["如果换个顺序呢？", next] : ["What if we reverse the order?", next],
  }
  const room = zh
    ? [
        "摘要里只写平均多记了一个词，够吗？",
        "最好把每个人的变化也写上。P02 和 P07 反而各少记了一个。",
        "还有顺序。八个人都是第二次才听到雨声，光看这组数据，没法排除练习的影响。",
        "我把人数补在结果里了。顺序的问题放进讨论，下一轮的做法单独记在实验记录里。",
        "P04 两次都是 10，做统计的时候算进去了吗？",
        "算进去了。八个人里五个人多记了，两个人少记了，一个没变。逐人记录也放在同一个文件夹里。",
      ]
    : [
        "Is the mean difference enough for the abstract?",
        "Include individual changes. P02 and P07 each recalled one fewer word.",
        "Everyone heard rain second. We cannot rule out practice.",
        "I added the counts to Results and the order issue to Discussion. The next design is in the protocol.",
        "P04 scored ten both times. Did we include that pair?",
        "Yes. Five improved, two declined and one was unchanged. The individual observations are in the same folder.",
      ]
  const workers = [
    { id: "pairs", title: matters[2].text.title, brief: matters[2].text.goal, result: { summary: result } },
    {
      id: "abstract",
      title: pick("核对摘要中的数字", "Check abstract figures"),
      brief: pick("按八名参与者重新计算两次均值。", "Recompute both means."),
      result: { summary: abstract },
    },
  ]
  return {
    title,
    files,
    matters,
    chats,
    room,
    workers,
    roomName: pick("论文讨论", "Manuscript review"),
    forkName: pick("先听雨声会怎样？", "Rain first?"),
  }
}

export function useMatterRead(_, query) {
  const { matters } = study
  const { card, text } = matters[0]
  let data
  if (query?.action === "list")
    data = {
      kind: "list",
      items: matters.map((m) => m.card).filter((c) => (c.status === "completed") === query.history),
    }
  if (query?.action === "open") data = matters.find((m) => m.card.matterId === query.matterId)
  if (query?.action === "receipts")
    data = {
      kind: "receipts",
      items: query.sources
        .filter((s) => s.sourceId === "draft")
        .map((source) => ({ ...card, ...text, source })),
    }
  return { data, refresh: () => {} }
}

export const study = research(document.documentElement.lang === "zh")
export const project = {
  id: "study",
  title: study.title,
  workspaceRoot: "/research",
  environmentId: "paper",
  isScratch: false,
  createdAt,
  updatedAt: createdAt,
  scripts: [],
}
export function useProjectEntriesQuery() {
  const answer = useSyncExternalStore(listen, () => choice)
  const names =
    document.documentElement.dataset.scene === "approval"
      ? ["observations.md", "observations.csv", "summarize.py"]
      : documents
  return {
    data: {
      entries: (answer === "resolved" ? [...names, "summary.md"] : names).map((path) => ({
        kind: "file",
        path,
        name: path,
      })),
    },
    error: null,
    isPending: false,
    refresh() {},
  }
}
export function useProjectFileQuery(_env, _cwd, path) {
  return { data: { contents: study.files[path] }, isPending: false, error: null, refresh() {} }
}
const versioned = { version: 1, createdAt, updatedAt: createdAt }
export function projection() {
  const state = structuredClone(emptyDomainProjectionState)
  for (const id of ["mira", "ren", "xi", "fork"]) {
    const botId = id === "fork" ? "mira" : id
    if (id !== "fork")
      state.bots[id] = {
        ...versioned,
        botId: id,
        name: id[0].toUpperCase() + id.slice(1),
        avatar: id,
        identityColor: "ember",
        defaultModel: model,
        lifecycle: "active",
        isMain: id === "mira",
        deletionBarrierAt: null,
      }
    state.conversations[id] = {
      ...versioned,
      conversationId: id,
      kind: id === "fork" ? "fork" : "main",
      botId,
    }
    state.bindings[id] = {
      ...versioned,
      conversationId: id,
      bindingId: id,
      botId,
      kind: id === "fork" ? "bot_fork" : "bot_main",
      generation: 1,
      projectId: null,
      threadId: "thread:" + id,
      status: "valid",
      invalidationReason: null,
    }
    const scope = { kind: "conversation", conversationId: id }
    state.currentBindings[currentBindingKey(scope)] = { ...versioned, scope, bindingId: id, generation: 1 }
  }
  const roomId = "room"
  state.conversations.room = { ...versioned, conversationId: roomId, roomId, kind: "room" }
  state.rooms.room = {
    ...versioned,
    roomId,
    conversationId: roomId,
    name: study.roomName,
    coordinatorBotId: "mira",
    nextSeq: study.room.length + 1,
    status: "active",
  }
  for (const botId of Object.keys(state.bots))
    state.roomMembers[JSON.stringify([roomId, botId])] = {
      ...versioned,
      roomId,
      botId,
      status: "active",
      joinedAt: createdAt,
    }
  study.room.forEach((bodyText, i) => {
    const messageId = "message-" + i
    state.roomMessages[messageId] = {
      messageId,
      roomId,
      seq: i + 1,
      sourceId: "room-" + i,
      revision: 1,
      author:
        i === 0 || i === 4
          ? { kind: "user" }
          : { kind: "bot", botId: ["", "ren", "xi", "mira", "", "ren"][i] },
      publicationStatus: "committed",
      replyToMessageId: null,
      mentions: [],
      bodyText,
      nativeSource: null,
      createdAt,
      updatedAt: createdAt,
    }
  })
  state.forks.fork = {
    ...versioned,
    forkConversationId: "fork",
    botId: "mira",
    originConversationId: "mira",
    originBindingId: "mira",
    originThreadId: "thread:mira",
    originCutRunId: "run-one",
    originTurnItemId: "mira1",
    originDisplayOrder: 1,
    mode: "native_fork",
    projectId: null,
    bindingId: "fork",
    threadId: "thread:fork",
    modelOverride: null,
    handoffId: null,
    title: study.forkName,
    status: "active",
    failureReason: null,
  }
  for (const w of study.workers) {
    const attemptId = "try-" + w.id
    const result = { sourceId: w.id, revision: 1 }
    state.workItems[w.id] = {
      ...versioned,
      workItemId: w.id,
      title: w.title,
      goal: w.brief,
      completionCondition: w.result.summary,
      responsibleBotId: "mira",
      projectId: null,
      status: "completed",
      artifacts: [],
      currentAttemptId: attemptId,
      result,
      origin: {
        conversationId: "mira",
        bindingId: "mira",
        messageId: null,
        initiator: { kind: "bot", botId: "mira" },
        audience: { kind: "bot_private", botId: "mira" },
      },
    }
    state.bindings[w.id] = {
      ...versioned,
      kind: "ephemeral_worker",
      bindingId: w.id,
      threadId: "thread:" + w.id,
      botId: "mira",
      conversationId: null,
      workLocationCwd: "/research",
      projectId: "study",
      generation: 1,
      status: "valid",
    }
    state.workAttempts[attemptId] = {
      ...versioned,
      createdAt: new Date(Date.now() - 78000).toISOString(),
      workItemId: w.id,
      attemptId,
      attemptOrdinal: 1,
      bindingId: w.id,
      childThreadId: "thread:" + w.id,
      launchMode: "idle_standalone",
      phase: "completed",
      runId: "run-one",
      terminalOutcome: "completed",
      result,
    }
  }
  return state
}
export function queries(id) {
  const rows = (study.chats[id] || []).map((text, i) => ({
    ...timelineItem(id + i, i, id, { text, type: i % 2 ? "assistant_message" : "user_message" }),
    bindingGeneration: 1,
    conversationId: id,
    sourceRef: { sourceId: id === "xi" && i === 1 ? "draft" : id + i, revision: 1 },
  }))
  const anchorsInWindow = []
  if (id === "mira") {
    const at = (i, anchorId) => ({
      anchorId,
      conversationId: id,
      bindingId: id,
      threadId: "thread:mira",
      projectId: null,
      turnItemId: rows[i].turnItemId,
      displayOrder: i,
      anchoredAt: createdAt,
    })
    anchorsInWindow.push({
      ...at(1, "branch"),
      kind: "fork_cut_point",
      title: study.forkName,
      forkConversationId: "fork",
      forkBindingId: "fork",
      forkThreadId: "thread:fork",
      botId: id,
      forkProjectId: null,
      originCutRunId: "run-one",
      mode: "native_fork",
      status: "active",
    })
    for (const w of study.workers)
      anchorsInWindow.push({
        ...at(2, w.id),
        kind: "worker_dispatch",
        title: w.title,
        workItemId: w.id,
        responsibleBotId: id,
        workStatus: "completed",
        waitingReason: null,
      })
  }
  if (id === "ren") {
    const a = timelineItem("export", 2, id)
    const zh = document.documentElement.lang === "zh"
    rows.push({
      ...a,
      bindingGeneration: 1,
      conversationId: id,
      item: {
        ...a.item,
        type: "approval_request",
        status: "waiting",
        requestId: "export",
        requestKind: "command",
        title: zh ? "生成匿名统计表？" : "Generate an anonymized table?",
        prompt: "python summarize.py observations.csv",
        options: [
          { decision: "decline", label: zh ? "拒绝" : "Decline" },
          { decision: "accept", label: zh ? "允许一次" : "Allow once" },
        ],
      },
    })
  }
  const page = timelineWindow(rows, { conversationId: id, anchorsInWindow })
  return { latest: async () => page, windowAround: async () => page }
}
export const useMatterChange = () => undefined
let choice
const listeners = new Set()
function listen(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
const empty = { status: "absent", data: Option.none(), error: Option.none() }
const threads = new Map()
export function useEnvironmentThread(env, id) {
  const status = useSyncExternalStore(listen, () => choice)
  if (!env || !id) return empty
  const key = id + status
  if (!threads.has(key)) {
    const worker = study.workers.find((w) => id === "thread:" + w.id)
    const turnItems = worker
      ? [timelineItem(worker.id, 0, worker.id, { text: worker.result.summary }).item]
      : []
    threads.set(key, {
      status: "live",
      error: Option.none(),
      data: Option.some({
        id,
        threadId: id,
        thread: { id, modelSelection: model, worktreePath: null, branch: null, projectId: null },
        turnItems,
        visibleTurnItems: turnItems.map((item) => ({
          visibility: "local",
          sourceThreadId: id,
          sourceItemId: item.id,
          item,
        })),
        runs: worker
          ? [
              {
                id: "run-one",
                threadId: id,
                status: "completed",
                executionLocation: { host: "Exodus", cwd: "/research" },
              },
            ]
          : [],
        messages: [],
        activities: [],
        checkpoints: [],
        sessions: [],
        queuedMessages: [],
        pendingApprovals: [],
        proposedPlans: [],
        runtimeRequests: id === "thread:ren" && status ? [{ id: "export", status }] : [],
      }),
    })
  }
  return threads.get(key)
}
export async function offlineCommand({ input } = {}) {
  const ok = (value) => ({ _tag: "Success", value })
  if (
    input?.type === "runtime-request.respond" &&
    input.requestId === "export" &&
    input.threadId === "thread:ren" &&
    ["accept", "decline"].includes(input.decision) &&
    !choice
  ) {
    choice = input.decision === "accept" ? "resolved" : "cancelled"
    listeners.forEach((fn) => fn())
    if (choice === "resolved") window.dispatchEvent(new Event("study:summary"))
    return ok({})
  }
  if (Object.hasOwn(study.files, input?.documentId))
    return ok({ kind: "read", contents: study.files[input.documentId] })
  if (input?.command === "conversation.markRead" && input.requestId)
    return ok({ ...input, outcome: { kind: "success", value: { updatedStates: [] } } })
  return { _tag: "Failure", cause: Cause.fail("Read-only") }
}

const model = { instanceId: "pi", effort: null, model: "replay/showcase" }
const providers = [
  {
    instanceId: "pi",
    driver: "pi",
    displayName: "Pi",
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt: createdAt,
    models: [{ slug: model.model, name: "Showcase (replay)", isCustom: false, capabilities: null }],
    slashCommands: [],
    skills: [],
  },
]
const environments = new Map([["paper", providers]])
const environment = {
  id: "paper",
  environmentId: "paper",
  label: "Exodus",
  connection: { phase: "connected" },
  providers,
  serverConfig: { providers, defaultModelSelection: model },
}
export const useEnvironmentProviders = () => environments
export const useEnvironment = (id) => (id === "paper" ? environment : null)

const shells = Object.entries(study.chats).map(([id, messages]) => ({
  environmentId: "paper",
  id: "thread:" + id,
  projectId: null,
  runtime: null,
  latestRun: null,
  updatedAt: createdAt,
  createdAt,
  source: { latestVisibleMessage: { text: messages.at(-1), createdAt } },
}))
export const useQuietThreadShells = () => shells
export const useOfflineCommand = () => offlineCommand
