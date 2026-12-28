// The portfolio frame has an opaque origin. The client uses Web Storage for
// preferences during startup. Keep both stores private to this single mount.
for (const key of ["localStorage", "sessionStorage"]) {
  const data = new Map()
  Object.defineProperty(window, key, {
    value: {
      get length() {
        return data.size
      },
      key(i) {
        return Array.from(data.keys())[i] ?? null
      },
      setItem(k, v) {
        data.set(String(k), String(v))
      },
      getItem(k) {
        return data.get(String(k)) ?? null
      },
      removeItem(k) {
        data.delete(String(k))
      },
      clear() {
        data.clear()
      },
    },
  })
}
// The translation library tries to persist the locale. This demo is ephemeral.
Object.defineProperty(document, "cookie", {
  get() {
    return ""
  },
  set() {},
})

// Offline frame. The shell may check for a host, but there is no service to contact.
const readAsset = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = typeof input === "string" ? input : input.url || String(input)
  return /^(data|blob):/.test(url)
    ? readAsset(input, init)
    : Promise.resolve(new Response(null, { status: 404 }))
}
const stop = (event) => {
  event.preventDefault()
  event.stopImmediatePropagation()
}
for (const name of ["beforeinput", "paste", "cut", "submit", "drop"]) {
  document.addEventListener(
    name,
    (event) => {
      if (
        name === "drop" &&
        !event.dataTransfer?.files?.length &&
        !event.target.closest("input,textarea,[contenteditable]")
      )
        return
      stop(event)
    },
    true,
  )
}
const writeButtons = [
  '[data-slot="file-explorer-segmented"] button:last-child',
  '[data-slot="file-explorer-convert-action"] button',
  '[data-slot="reference-in-chat-button"]',
  '[data-slot="composer-send-button"]',
  '[data-slot="composer-icon-btn"]',
  '[data-slot="voice-dictation-trigger"]',
  '[data-slot="voice-dictation-setup-trigger"]',
  "input[type=file]",
].join(",")
// Keep Enter (including configured modifier shortcuts) out of the native
// send handler even when a Worker reference has populated the local draft.
document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.closest('[data-slot="composer-input"]')) stop(event)
}, true)
function protect(root) {
  for (const input of root.querySelectorAll(
    "textarea,input:not([type=checkbox]):not([type=radio]):not([type=range])",
  )) {
    input.readOnly = true
  }
  for (const input of root.querySelectorAll("[contenteditable=true]")) input.contentEditable = "false"
  for (const action of root.querySelectorAll(writeButtons)) action.disabled = true
}
new MutationObserver((records) => {
  for (const record of records)
    if (record.addedNodes.length && record.target.nodeType === 1) protect(record.target)
}).observe(document.body, { childList: true, subtree: true })
for (const name of ["click", "pointerdown"])
  document.addEventListener(
    name,
    (event) => {
      if (event.target.closest(writeButtons)) stop(event)
    },
    true,
  )
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    !event.defaultPrevented &&
    !document.querySelector("[role=dialog],:popover-open")
  )
    parent.postMessage("exodus:exit", "*")
  if ((event.ctrlKey || event.metaKey) && ["s", "v", "x"].includes(event.key.toLowerCase())) stop(event)
})
