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
import { projection, project, documents } from "./research"

const locale = document.documentElement.lang
const translations = { en: {}, zh }
initializeGT({
  defaultLocale: "en",
  locales: ["en", "zh"],
  loadTranslations: async (lang) => translations[lang],
})
startAppearanceRuntime()
const domain = Atom.make(AsyncResult.success(projection()))
exodusStreams.domainProjection = () => domain
const session = Atom.make(AsyncResult.success({ authenticated: true, permissions: [] }))
environmentSession.sessionStateAtom = () => session
const single = Atom.make(project)
environmentProjects.projectAtom = () => single
environmentProjects.projectsAtom = Atom.make([project])

targets.setSession({ environmentId: "paper", localSubjectId: "demo", canSend: false })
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
  store.addViewToResources({ kind: "file", projectId: project.id, path: "summary.md" })
})
// Start Mira at the latest exchange after the virtual list and composer mount.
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
        if (initial === "mira") list.scrollTop = list.scrollHeight
        parent.postMessage("exodus:ready", "*")
      }),
    ),
  )
})
ready.observe(document.body, { childList: true, subtree: true })
