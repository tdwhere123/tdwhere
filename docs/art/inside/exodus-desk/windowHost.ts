// Host only the product title bar. All other platform services stay in web mode.
type Command = "query" | "minimize" | "toggleMaximize" | "close"
let maximized = false
const observers = new Set<(next: boolean) => void>()

window.addEventListener("message", (event) => {
  if (event.source !== parent || event.data?.type !== "exodus:maximized") return
  maximized = event.data.value === true
  for (const notify of observers) notify(maximized)
})

const host = {
  async windowCommand(command: Command) {
    if (command !== "query") parent.postMessage("exodus:" + command, "*")
    return maximized
  },
  onWindowMaximizedStateChange(notify: (next: boolean) => void) {
    observers.add(notify)
    return () => observers.delete(notify)
  },
}

export const getDesktopBridge = () => host
export const getPlatformBridge = () => ({ getClientPlatform: () => "linux" })
