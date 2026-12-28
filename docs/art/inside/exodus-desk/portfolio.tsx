import { defaultInteractionTargetStore as targets } from "~/domains/interaction/target/interactionTargetStore"
import "@fontsource-variable/inter"
import "~/index.css"
import { createRoot } from "react-dom/client"
import { initializeGT, GTProvider } from "gt-react"
import zh from "~/i18n/translations/zh.json"
import { startAppearanceRuntime } from "~/appearance/themeRuntime"
import { ExodusAppWorkspace } from "~/shell/ExodusAppWorkspace"
import { defaultSpaceStore as store } from "~/space/spaceStore"
import { createViewRef } from "~/space/spaceLayout"
import { NAV_COMPACT_WIDTH } from "~/shell/CompactNavigation"
import { PANEL_SEPARATOR_WIDTH_PX, PANEL_GAP_PX } from "~/space/layout/layoutSizing"
import { minimumDockWidth } from "~/space/viewRegistry"
import { AppAtomRegistryProvider } from "~/rpc/atomRegistry"
import { AsyncResult, Atom } from "effect/reactivity"
import { exodusStreams } from "~/environments/exodus"
import { environmentProjects } from "~/environments/workspace/projects"
import { environmentSession } from "~/environments/access"
import { environmentThreadDetails } from "~/environments/threads"
import { projection, project, documents, visibleItems, workerJobs } from "./research"

const locale = document.documentElement.lang
const translations = { en: {}, zh }
initializeGT({
  defaultLocale: "en",
  locales: ["en", "zh"],
  loadTranslations: async (lang) => translations[lang],
})
startAppearanceRuntime()
const domain = Atom.make((get) => AsyncResult.success(projection(get(workerJobs))))
exodusStreams.domainProjection = () => domain
const originalItems = environmentThreadDetails.timelineVisibleTurnItemsAtom
environmentThreadDetails.timelineVisibleTurnItemsAtom = (ref) =>
  visibleItems.get(ref.threadId) ?? originalItems(ref)
const session = Atom.make(AsyncResult.success({ authenticated: true, permissions: [] }))
environmentSession.sessionStateAtom = () => session
const single = Atom.make(project)
environmentProjects.projectAtom = () => single
environmentProjects.projectsAtom = Atom.make([project])

// Render the normal Composer in the local demo. memory.js locks its inputs
// and offlineCommand never forwards a message to an environment.
targets.setSession({ environmentId: "paper", localSubjectId: "demo", canSend: true })
const approval = document.documentElement.dataset.scene === "approval"
const review = document.documentElement.dataset.scene === "review"
const initial = review ? "room" : approval ? "ren" : "mira"
targets.setExplicitTarget({ conversationId: initial }, "command")
const chat = createViewRef({ kind: "conversation", conversationId: initial })
const sheets = [
  createViewRef(
    review || approval
      ? { kind: "file", projectId: project.id, path: documents[approval ? 1 : 0] }
      : { kind: "matter" },
  ),
]
// Leave the native expanded navigation preference alone. Reserve its full
// width and one pixel beyond the shell's inclusive compact breakpoint.
const pane = { kind: "pane" as const, id: "study", views: sheets, activeKey: sheets[0].identityKey }
const minimum = minimumDockWidth(pane, store.registry)
const preferred = store.registry.get(sheets[0].resource.kind)?.widthHint?.preferredPx ?? minimum
const available = innerWidth - NAV_COMPACT_WIDTH - PANEL_SEPARATOR_WIDTH_PX - 2 * PANEL_GAP_PX - 1
store.updateSavedLayout((layout) => ({
  ...layout,
  activity: { ...layout.activity, extras: { views: [chat], activeKey: chat.identityKey } },
  resources: {
    ...layout.resources,
    preferredWidthPx: Math.max(minimum, Math.min(preferred, available)),
    collapsed: available < minimum,
    root: pane,
  },
}))
createRoot(document.getElementById("root")).render(
  <GTProvider locale={locale} translations={translations}>
    <AppAtomRegistryProvider>
      <ExodusAppWorkspace />
    </AppAtomRegistryProvider>
  </GTProvider>,
)
window.addEventListener("study:summary", () => {
  const { viewConversationId, effectiveLayout } = store.getSnapshot()
  if (viewConversationId !== "ren" || effectiveLayout.resources.collapsed || innerWidth < minimum + NAV_COMPACT_WIDTH) return
  store.addViewToResources({ kind: "file", projectId: project.id, path: "summary.md" })
})
// The compact workbench is a bottom sheet. Reveal a newly delivered result
// within its own scroll area, leaving expanded commands and the page alone.
window.addEventListener("study:worker-result", () => {
  requestAnimationFrame(() => {
    const result = document.querySelector("[data-slot=worker-result-prose]")
    const list = result?.closest("[data-slot=worker-timeline]")
    if (!list || list.querySelector("[data-slot=tool-trace-trigger][aria-expanded=true]")) return
    const dock = list.closest("[data-slot=worker-view]")?.querySelector("[data-slot=worker-dock]")
    const bottom = dock?.getBoundingClientRect().top ?? list.getBoundingClientRect().bottom
    if (result.getBoundingClientRect().bottom > bottom) list.scrollTop = list.scrollHeight
  })
})
// Start direct chats at the latest exchange after the virtual list and composer mount.
const ready = new MutationObserver(() => {
  const list = document.querySelector("[data-slot=conversation-timeline-list]")
  if (
    !list?.querySelector("[data-slot=conversation-timeline-row]") ||
    !document.querySelector("[data-slot=composer-input]")
  )
    return
  ready.disconnect()
  document.fonts.ready.then(() =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!review) list.scrollTop = list.scrollHeight
        parent.postMessage("exodus:ready", "*")
      }),
    ),
  )
})
ready.observe(document.body, { childList: true, subtree: true })
