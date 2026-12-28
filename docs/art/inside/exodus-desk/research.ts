import {
  timelineItem,
  timelineWindow,
  createdAt,
} from "../test/domains/conversation/timeline/timeline.test-fixtures"
import { emptyDomainProjectionState, currentBindingKey } from "@exodus/client-runtime/protocol/projection"
import { useAtomValue } from "@effect/atom-react"
import { appAtomRegistry } from "~/rpc/atomRegistry"
import { Atom } from "effect/reactivity"
import { useEffect, useMemo } from "react"
import * as DateTime from "effect/DateTime"
import * as Option from "effect/Option"
import * as Cause from "effect/Cause"
// Fictional, paired pilot observations. The table, timelines, and receipts
// describe the same example. No provider, file system, or command transport.

const command = "python summarize.py observations.csv"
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
          "我让两个 Worker 分头核对。一个逐人查分数，一个重算摘要里的平均数。",
        ]
      : [
          "Does the draft go too far in saying that rain improves memory?",
          "Everyone did the quiet block first. On the second pass they already knew what to expect.",
          "Check the eight pairs and see how we could revise the abstract.",
          "I’ve split the check into two tasks. One Worker will check each pair, the other will recalculate the means in the abstract.",
        ],
    ren: zh
      ? [
          "P04 的两个 10 是重复记录吗？",
          "两个 10 分别记在安静和雨声两列里。我把这组也算进去，跑一下统计脚本，汇总表里会去掉编号。",
        ]
      : ["Is P04 duplicated?", "One score is for quiet and the other for rain. I’ll include both in the calculation and leave the IDs out of the summary."],
    xi: zh
      ? ["下一轮先放雨声？", "只换一次顺序还是分不开练习的影响。可以让一半人先听雨声。"]
      : ["Rain first next time?", "Counterbalance the order. Start half the participants in rain."],
    fork: [pick("如果让所有人先听雨声，能排除练习的影响吗？", "Would starting everyone in rain rule out practice?")],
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
  const branch = [
    pick(
      "还是分不开。原来第二轮是雨声，换个顺序，第二轮就变成安静。只要所有人的顺序相同，练习的影响就一直跟着第二轮走。",
      "No. Quiet would now come second. As long as everyone gets the same order, practice still favors whichever condition comes second.",
    ),
    pick("如果还是八个人、两套词表，具体怎么排？", "How would you assign eight people and two word lists?"),
    pick(
      "分成四组，每组两人。\n\n| 组别 | 第一轮 | 第二轮 |\n| --- | --- | --- |\n| 1 | 安静 · A | 雨声 · B |\n| 2 | 安静 · B | 雨声 · A |\n| 3 | 雨声 · A | 安静 · B |\n| 4 | 雨声 · B | 安静 · A |\n\n这样两种声音各有四人先做，词表 A 和 B 也各有四人先用。",
      "Use four groups of two.\n\n| Group | First | Second |\n| --- | --- | --- |\n| 1 | Quiet · A | Rain · B |\n| 2 | Quiet · B | Rain · A |\n| 3 | Rain · A | Quiet · B |\n| 4 | Rain · B | Quiet · A |\n\nFour people start in each sound condition, and four start with each list.",
    ),
  ]
  const workers = [
    {
      id: "pairs",
      title: matters[2].text.title,
      brief: pick("逐人计算雨声和安静两轮的差值。哪些人少记了？有没有相同分数？", "Compare each pair. Whose recall fell and whose scores were unchanged?"),
      condition: pick("列出八个差值，保留相同分数。", "Report all eight differences, including ties."),
      steps: [
        ["cat observations.csv", files["observations.csv"]],
        [`awk -F, 'NR > 1 {print $1, $3 - $2}' observations.csv`,
          observations.map(([id, a, b]) => id + " " + (b - a)).join("\n")],
      ],
      summary: pick(
        "八组记录都齐了。P02 从 9 降到 8，P07 也是。P04 两次都是 10，差值为 0。其余五人的得分上升。",
        "All eight pairs are present. P02 and P07 each went from 9 to 8. P04 scored 10 twice, a difference of zero. The other five scores rose.",
      ),
      report: pick(
        "逐人核对的结果回来了。P02 和 P07 各少记了一个词，P04 没变。我会在结果里写清楚，八个人中有五人多记、两人少记、一人不变。",
        "The Worker checked every pair. P02 and P07 each recalled one fewer word and P04 was unchanged. I’ll report the full split in Results: five improved, two declined and one stayed the same.",
      ),
    },
    {
      id: "abstract",
      title: pick("核对摘要中的数字", "Check abstract figures"),
      brief: pick("用八组原始分数重算均值，和第三稿的摘要逐项对照。", "Recalculate the means from the eight pairs and compare them with the draft abstract."),
      condition: pick("核实样本量和两个均值。", "Verify the sample size and both means."),
      steps: [
        ["head -n 7 manuscript.md", manuscript.split("\n").slice(0, 7).join("\n")],
        [command, statistics()],
      ],
      summary: pick(
        "安静组共 64 个词，雨声组共 72 个词。各除以 8，均值分别为 8 和 9，和第三稿摘要一致。",
        "The totals were 64 words in quiet and 72 in rain. Dividing by eight gives 8 and 9, matching the abstract.",
      ),
      report: pick(
        "负责摘要的 Worker 算出的均值和第三稿一致。安静时平均 8 个词，雨声下 9 个。差一个词，但还不能归因于雨声。",
        "The Worker confirmed the means of 8 in quiet and 9 in rain. Everyone heard rain second, so the abstract can only describe a difference of one word.",
      ),
    },
  ]
  const revision = pick(
    "两项都核对完了。摘要这句可以改成：\n\n> 八名参与者在安静时平均回忆出 8 个词，在雨声下平均回忆出 9 个词。由于所有人都先做安静条件，这一差异也可能来自练习。",
    "Both checks are in. I’d revise the abstract like this.\n\n> Eight participants recalled an average of 8 words in quiet and 9 in rain. All participants completed the quiet block first, so practice may also explain the difference.",
  )
  return {
    title,
    files,
    matters,
    chats,
    room,
    workers,
    branch,
    revision,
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
  const ready = useAtomValue(summaryReady)
  const names =
    document.documentElement.dataset.scene === "approval"
      ? ["observations.md", "observations.csv", "summarize.py"]
      : documents
  return {
    data: {
      entries: (ready ? [...names, "summary.md"] : names).map((path) => ({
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
export function projection(jobs) {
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
    const job = jobs[w.id]
    const finished = job.status === "completed" || job.status === "cancelled"
    const result = job.delivery?.result ?? null
    const timestamps = { createdAt: job.started, updatedAt: job.updated, version: job.version }
    state.workItems[w.id] = {
      workItemId: w.id,
      title: w.title,
      goal: w.brief,
      completionCondition: w.condition,
      responsibleBotId: "mira",
      projectId: null,
      ...timestamps,
      status: job.status,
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
      ...timestamps,
      workItemId: w.id,
      attemptId,
      attemptOrdinal: 1,
      bindingId: w.id,
      childThreadId: "thread:" + w.id,
      launchMode: "parent_run_delegation",
      parentRunId: "run-one",
      delegatedTaskId: null,
      phase: finished ? "result_committed" : job.status === "open" ? "accepted" : "result_pending",
      runId: job.status === "open" ? null : "run-" + w.id,
      terminalOutcome: finished ? job.status : null,
      isArchivedLateResult: false,
      failureReason: null,
      result,
    }
    if (job.delivery) state.workDeliveries[job.delivery.deliveryId] = job.delivery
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
        prompt: command,
        options: [
          { decision: "decline", label: zh ? "拒绝" : "Decline" },
          { decision: "accept", label: zh ? "允许一次" : "Allow once" },
        ],
      },
    })
  }
  // The native timeline refetches its tail when live turn items change.
  // Read at request time so a retained or reopened conversation sees the same run.
  const latest = async () => {
    // Like the real RPC, let the pending read render before resolving. An
    // immediately resolved promise can batch pending and settled together,
    // losing the next refresh when a live delta arrives during the read.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const replay = streams[id] ? appAtomRegistry.get(streams[id]) : null
    return timelineWindow(replay ? [...rows, ...replay.rows] : rows, {
      conversationId: id,
      anchorsInWindow: anchorsInWindow.map((anchor) => anchor.kind === "worker_dispatch"
        ? { ...anchor, workStatus: appAtomRegistry.get(workerJobs)[anchor.workItemId].status }
        : anchor),
      snapshotVersion: replay?.version ?? 1,
    })
  }
  return { latest, windowAround: latest }
}
export const useMatterChange = () => undefined
// Each iframe owns its replay. Switching views unsubscribes the reader but
// doesn't restart a branch, drop a delivery or interrupt a running task.
const initialJobs = Object.fromEntries(study.workers.map(({ id }) => {
  const started = new Date().toISOString()
  return [id, { status: "open", version: 1, started, updated: started }]
}))
export const workerJobs = Atom.make(initialJobs).pipe(Atom.keepAlive)
const blank = { version: 1, status: "pending", rows: [], complete: false }
const streams = Object.fromEntries(["ren", "mira", "fork", ...Object.keys(initialJobs)].map((id) =>
  [id, Atom.make(blank).pipe(Atom.keepAlive)]))
const approval = streams.ren
const summaryReady = Atom.make((get) => get(approval).complete)
const inactive = Atom.make(null)
const visible = (item) => ({
  visibility: "local",
  sourceThreadId: item.threadId,
  sourceItemId: item.id,
  item,
})
export const visibleItems = new Map(Object.entries(streams).map(([id, stream]) => [
  "thread:" + id, Atom.make((get) => get(stream).rows.map(({ item }) => visible(item))),
]))
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const now = () => DateTime.makeUnsafe(Date.now())
const current = (id) => appAtomRegistry.get(streams[id])

// Replace a streaming turn in place. Historical queries and the live item
// projection share both the row identity and the monotonically growing version.
function publish(id, row, complete = false, status = "resolved") {
  const previous = current(id)
  const rows = previous.rows.slice()
  if (row) {
    if (rows.at(-1)?.turnItemId === row.turnItemId) rows.pop()
    rows.push(row)
  }
  appAtomRegistry.set(streams[id], { version: previous.version + 1, status, rows, complete })
}
function makeRow(id, key, runId, type = "assistant_message", text = "") {
  const ordinal = (study.chats[id]?.length ?? 0) + (id === "ren" ? 1 : 0) + current(id).rows.length
  const row = timelineItem(key, ordinal, id, { type, text })
  const time = now()
  return {
    ...row,
    runId,
    bindingGeneration: 1,
    conversationId: id,
    item: { ...row.item, runId, startedAt: time, updatedAt: time, completedAt: time },
    sourceRef: { sourceId: key, revision: 1 },
    createdAt: new Date().toISOString(),
  }
}

async function streamReply(id, key, runId, text, final = true) {
  const reply = makeRow(id, key, runId)
  const step = Math.ceil(text.length / 24)
  for (let end = step; ; end += step) {
    const complete = end >= text.length
    const part = text.slice(0, end)
    const updatedAt = now()
    publish(id, {
      ...reply,
      textPreview: part,
      item: {
        ...reply.item,
        text: part,
        streaming: !complete,
        status: complete ? "completed" : "running",
        updatedAt,
        completedAt: complete ? updatedAt : null,
      },
    }, complete && final)
    if (complete) break
    await wait(110)
  }
}

async function runStep(id, key, runId, [input, output], duration) {
  const row = makeRow(id, key, runId)
  const commandRow = {
    ...row,
    messageId: null,
    textPreview: input,
    item: {
      ...row.item,
      type: "command_execution",
      title: "bash",
      input,
      executionLocation: { host: "Exodus", cwd: "/research" },
      output: "",
      status: "running",
      completedAt: null,
    },
  }
  publish(id, commandRow)
  await wait(duration)
  if (current(id).status === "cancelled") return false
  const completedAt = now()
  publish(id, {
    ...commandRow,
    item: { ...commandRow.item, status: "completed", exitCode: 0, output, completedAt, updatedAt: completedAt },
  })
  return true
}

async function continueBranch() {
  const [answer, followUp, plan] = study.branch
  await streamReply("fork", "order", "run-one", answer, false)
  await wait(950)
  publish("fork", makeRow("fork", "groups", "run-two", "user_message", followUp))
  await wait(700)
  await streamReply("fork", "plan", "run-two", plan)
}

function updateJob(id, status) {
  const jobs = appAtomRegistry.get(workerJobs)
  const job = jobs[id]
  const updated = new Date().toISOString()
  const started = status === "running" ? updated : job.started
  const delivery = status === "completed" ? {
    deliveryId: "delivery-" + id,
    workItemId: id,
    attemptId: "try-" + id,
    targetConversationId: "mira",
    targetBindingId: "mira",
    kind: "result_published",
    result: { sourceId: id + "-result", revision: 1 },
    publishedAt: updated,
    uiDeliveredAt: null,
    userViewedAt: null,
    observedByRunId: "report-" + id,
    observedAt: updated,
    version: 1,
  } : null
  appAtomRegistry.set(workerJobs, {
    ...jobs, [id]: { status, started, updated, delivery, version: job.version + 1 },
  })
  // Notify the live tail that the dispatch anchor's work status changed.
  const mira = current("mira")
  publish("mira", null, mira.complete, mira.status)
  return delivery
}

// Both tasks can run at once. Take a snapshot at delivery and serialize the
// Bot's responses so messages from two completions never interleave.
let reports = Promise.resolve()
async function runWorker(worker) {
  const { id, steps, summary } = worker
  const runId = "run-" + id
  updateJob(id, "running")
  for (const [index, step] of steps.entries()) {
    if (!await runStep(id, id + "-step-" + index, runId, step, 2000)) return
  }
  const result = makeRow(id, id + "-result", runId, "assistant_message", summary)
  publish(id, result, true)
  const delivery = updateJob(id, "completed")
  const jobs = appAtomRegistry.get(workerJobs)
  const both = study.workers.every((w) => jobs[w.id].status === "completed")
  const text = worker.report + (both ? "\n\n" + study.revision : "")
  reports = reports.then(async () => {
    await wait(550)
    await streamReply(delivery.targetConversationId, "reply-" + id, delivery.observedByRunId, text)
  })
}

function startThread(id) {
  if (!streams[id] || current(id).status !== "pending") return
  if (id === "fork") void continueBranch()
  const worker = study.workers.find((w) => w.id === id)
  if (worker) void runWorker(worker)
}

// Replay the output of the displayed script using the same fictional CSV.
function statistics() {
  const mean = (column) => observations.reduce((sum, row) => sum + row[column], 0) / observations.length
  const changes = observations.map(([, quiet, rain]) => Math.sign(rain - quiet))
  const count = (sign) => changes.filter((change) => change === sign).length
  return [
    "Pairs " + observations.length,
    "Mean (quiet) " + mean(1),
    "Mean (rain) " + mean(2),
    "Improved " + count(1),
    "Unchanged " + count(0),
    "Declined " + count(-1),
  ].join("\n")
}

async function replayExport() {
  await runStep("ren", "summarize", "run-one", [command, statistics()], 2200)
  await wait(650)
  const text = document.documentElement.lang === "zh"
    ? "算进去了。P04 两轮都是 10 分，差值记作 0。\n\n八个人在安静时平均记起 8 个词，听雨时是 9 个。5 人多记了，2 人少记了，1 人不变。\n\n所有人都是第二轮才听到雨声，多记的这一个词也可能跟练习有关。匿名汇总放在 `summary.md` 里了。"
    : "I included P04. Both scores were 10, so the difference was zero.\n\nAcross all eight pairs, mean recall was 8 words in quiet and 9 in rain. Five people recalled more, two fewer, and one the same.\n\nEveryone heard rain second, so practice could explain the extra word. I saved the anonymous table in `summary.md`."
  await streamReply("ren", "paired-result", "run-one", text)
  window.dispatchEvent(new Event("study:summary"))
}

const empty = { status: "absent", data: Option.none(), error: Option.none() }
export function useEnvironmentThread(env, id) {
  const key = env && id?.startsWith("thread:") ? id.slice(7) : null
  const replay = useAtomValue(streams[key] ?? inactive)
  useEffect(() => { startThread(key) }, [key])
  const status = replay?.status
  return useMemo(() => {
    if (!env || !id) return empty
    const turnItems = replay?.rows.map(({ item }) => item) ?? []
    const runIds = [...new Set(turnItems.map((item) => item.runId))]
    return {
      status: "live",
      error: Option.none(),
      data: Option.some({
        id,
        threadId: id,
        thread: { id, modelSelection: model, worktreePath: null, branch: null, projectId: null },
        turnItems,
        visibleTurnItems: turnItems.map(visible),
        runs: runIds.map((runId) => ({
          id: runId,
          threadId: id,
          status: status === "cancelled" ? "cancelled" :
            replay.complete || runId !== runIds.at(-1) ? "completed" : "running",
          executionLocation: { host: "Exodus", cwd: "/research" },
        })),
        messages: [],
        activities: [],
        checkpoints: [],
        sessions: [],
        queuedMessages: [],
        pendingApprovals: [],
        proposedPlans: [],
        runtimeRequests: id === "thread:ren" && status ? [{ id: "export", status }] : [],
      }),
    }
  }, [env, id, replay, status])
}
export async function offlineCommand({ input } = {}) {
  const ok = (value) => ({ _tag: "Success", value })
  if (
    input?.type === "runtime-request.respond" &&
    input.requestId === "export" &&
    input.threadId === "thread:ren" &&
    ["accept", "decline"].includes(input.decision) &&
    appAtomRegistry.get(approval).status === "pending"
  ) {
    if (input.decision === "accept") void replayExport()
    else appAtomRegistry.set(approval, { version: 2, status: "cancelled", rows: [], complete: false })
    return ok({})
  }
  if (input?.command === "work.markUiDelivered" || input?.command === "work.markUserViewed") {
    const jobs = appAtomRegistry.get(workerJobs)
    const id = Object.keys(jobs).find((key) => jobs[key].delivery?.deliveryId === input.payload.deliveryId)
    if (id) {
      const job = jobs[id]
      const viewed = input.command === "work.markUserViewed"
      const time = new Date().toISOString()
      const delivery = {
        ...job.delivery,
        uiDeliveredAt: job.delivery.uiDeliveredAt ?? time,
        userViewedAt: viewed ? time : job.delivery.userViewedAt,
        version: job.delivery.version + 1,
      }
      appAtomRegistry.set(workerJobs, { ...jobs, [id]: { ...job, delivery } })
      if (viewed) window.dispatchEvent(new Event("study:worker-result"))
      return ok({ ...input, outcome: { kind: "success", value: { delivery } } })
    }
  }
  if (input?.command === "work.cancel") {
    const id = input.payload.workItemId
    const job = appAtomRegistry.get(workerJobs)[id]
    if (job?.status === "running" && job.version === input.payload.expectedVersion) {
      const row = current(id).rows.at(-1)
      const time = now()
      publish(id, {
        ...row,
        item: { ...row.item, status: "cancelled", completedAt: time, updatedAt: time },
      }, true, "cancelled")
      updateJob(id, "cancelled")
      return ok({ ...input, outcome: { kind: "success", value: {} } })
    }
  }
  if (Object.hasOwn(study.files, input?.documentId))
    return ok({ kind: "read", contents: study.files[input.documentId] })
  if (input?.command === "conversation.markRead" && input.requestId)
    return ok({ ...input, outcome: { kind: "success", value: { updatedStates: [] } } })
  return { _tag: "Failure", cause: Cause.fail("Read-only") }
}

const model = { instanceId: "pi", effort: "high", model: "openai/gpt-6.3-astra" }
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
    models: [
      {
        slug: model.model,
        name: "GPT-6.3 Astra",
        isCustom: false,
        capabilities: {
          optionDescriptors: [
            {
              type: "select",
              id: "reasoning_effort",
              role: "reasoning",
              label: "Reasoning effort",
              options: [{ id: model.effort, label: model.effort }],
            },
          ],
        },
      },
    ],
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
const inbox = Atom.make((get) => shells.map((shell) => {
  const stream = streams[shell.id.slice(7)]
  const replay = stream && get(stream)
  const row = replay?.rows.findLast(({ item }) => item.type === "assistant_message" && !item.streaming)
  if (!row) return shell
  const { textPreview, createdAt } = row
  return { ...shell, updatedAt: createdAt, source: { latestVisibleMessage: { text: textPreview, createdAt } } }
}))
export const useQuietThreadShells = () => useAtomValue(inbox)
export const useOfflineCommand = () => offlineCommand
