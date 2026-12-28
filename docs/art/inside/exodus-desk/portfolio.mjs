import { build } from "vite"
import tw from "@tailwindcss/vite"
import { resolve } from "node:path"
import { readFileSync, writeFileSync } from "node:fs"
import { gzipSync } from "node:zlib"

// A single offline page for tdwhere. The desktop, conversations, and readers
// come from Exodus. Only the starting state and data bindings are local.
function replace(code, marker, value) {
  if (!code.includes(marker)) throw Error("Review the integration for this version of Exodus: " + marker)
  return code.replace(marker, value)
}

const demo = {
  name: "portfolio-sample",
  enforce: "pre",
  transform(code, id) {
    // Bind the local dataset at the queries used by the production views.
    const data = JSON.stringify(resolve("research.ts"))
    if (id.endsWith("/shell/LinuxWindowControls.tsx"))
      return replace(code, '"~/platform/platformBridge"', JSON.stringify(resolve("windowHost.ts")))
    if (id.endsWith("/preview-core/source/LargeTextViewer.tsx"))
      return (
        'import InlineTextWorker from "./largeText.worker.ts?worker&inline";' +
        replace(
          code,
          'new Worker(new URL("./largeText.worker.ts", import.meta.url), {',
          "new InlineTextWorker({",
        )
      )
    if (id.endsWith("/ui/code/DiffWorkerPoolProvider.tsx"))
      return replace(code, '/worker/worker.js?worker"', '/worker/worker.js?worker&inline"')
    if (id.endsWith("/persistence/SpaceLayoutServerSync.tsx"))
      return "export function SpaceLayoutServerSync(){return null}"
    if (id.endsWith("/environments/environments.ts"))
      return (
        "export {useEnvironment,useEnvironmentProviders} from " +
        data +
        ";" +
        code
          .replace("export function useEnvironment(", "function useEnvironment(")
          .replace("export function useEnvironmentProviders(", "function useEnvironmentProviders(")
      )
    if (id.endsWith("/environments/entities.ts"))
      return (
        "export {useQuietThreadShells} from " +
        data +
        ";" +
        replace(code, "export function useQuietThreadShells(", "function useQuietThreadShells(")
      )
    if (id.endsWith("/environments/threads.ts"))
      return (
        "export {useEnvironmentThread} from " +
        data +
        ";" +
        replace(code, "export function useEnvironmentThread(", "function useEnvironmentThread(")
      )
    if (id.endsWith("/rpc/atomHooks.ts"))
      return (
        "export {useOfflineCommand as useAtomCommand} from " +
        data +
        ";" +
        replace(code, "export function useAtomCommand<", "function useAtomCommand<")
      )
    if (id.endsWith("/environments/access.ts"))
      return replace(
        code,
        "return useAtomValue(scopeAtoms(environmentId)(scope));",
        'return scope === "orchestration:read";',
      )
    if (id.endsWith("/environments/primaryEnvironment.ts"))
      return replace(
        code,
        "export const primaryEnvironmentIdAtom = Atom.make((get) => {",
        'export const primaryEnvironmentIdAtom = Atom.make(() => "paper"); const unused = Atom.make((get) => {',
      )
    if (id.endsWith("/timeline/timelineQueries.ts"))
      return (
        "import {queries as localQueries} from " +
        data +
        ";" +
        replace(code, "): TimelineQueries {", "): TimelineQueries { return localQueries(conversationId);")
      )
    if (id.endsWith("/matter/matterQueries.ts")) {
      return (
        "import {useMatterRead as localRead,useMatterChange as localChange} from " +
        data +
        ";export {localRead as useMatterRead,localChange as useMatterChange};" +
        code
          .replace("export function useMatterRead", "function useMatterRead")
          .replace("export function useMatterChange", "function useMatterChange")
      )
    }
    if (id.endsWith("/state/projectFilesQueryState.ts"))
      return (
        "export {useProjectEntriesQuery,useProjectFileQuery} from " +
        data +
        ";" +
        code
          .replace("export function useProjectEntriesQuery", "function useProjectEntriesQuery")
          .replace("export function useProjectFileQuery", "function useProjectFileQuery")
      )
    if (id.endsWith("/environments/workspace/filesystem.ts"))
      return (
        "export const useFilesystemReadAccess=()=>({canReadFiles:true,isPending:false,error:null});" +
        replace(code, "export function useFilesystemReadAccess", "function unusedAccess")
      )
    if (id.includes("/src/gallery/")) throw Error("Unexpected gallery dependency: " + id)

    if (id.endsWith("/TimelineMessageAttachments.tsx"))
      return replace(
        code,
        'import("~/domains/files/preview-core/AttachmentFilePreview")',
        "Promise.resolve({AttachmentFilePreview:()=>null})",
      )
    if (id.endsWith("/assets/imageCompression.ts"))
      return code.replaceAll(
        'import("heic-to/csp")',
        'Promise.reject(new Error("HEIC is unavailable in the sample"))',
      )
    if (id.includes("/shiki/dist/langs-bundle-full-"))
      return code.replaceAll(/\n\t\{[^{}]*"id": "([^"]+)"[^{}]*\},?/g, (whole, lang) =>
        ["python", "markdown", "json", "javascript", "typescript", "shellscript", "html", "css"].includes(
          lang,
        )
          ? whole
          : "",
      )
    if (id.endsWith("/katexLoader.ts"))
      return code.replace('import("katex/dist/katex.min.css")', "Promise.resolve()")
    if (id.endsWith("/reading-fonts.css")) return "/* use the workspace typeface */"
  },
}
await build({
  root: resolve(".."),
  configFile: false,
  publicDir: false,
  envDir: false,
  base: "./",
  resolve: { alias: { "~": resolve("../src") }, dedupe: ["react", "react-dom"] },
  plugins: [tw(), demo],
  define: { "import.meta.env.APP_VERSION": '"0.1.0"' },
  build: {
    outDir: resolve("portfolio-out"),
    sourcemap: false,
    cssCodeSplit: false,
    target: "es2023",
    assetsInlineLimit: 1e8,
    reportCompressedSize: false,
    license: { fileName: "licenses.txt" },
    rolldownOptions: {
      input: resolve("portfolio.tsx"),
      output: { codeSplitting: false, entryFileNames: "app.js", assetFileNames: "[name][extname]" },
    },
  },
})
const read = (path) =>
  readFileSync(path.startsWith("portfolio-out/") || path === "memory.js" ? path : "../" + path, "utf8")
const js = read("portfolio-out/app.js").replace(/<\/script/gi, "<\\/script")
// Vite inlines repeated CSS imports. Retain the original, unmodified MiSans
// slices and Latin text. System fallbacks handle the other scripts.
const seen = new Set()
const css = read("portfolio-out/style.css").replace(/@font-face\{[^}]+\}/g, (rule) => {
  if (seen.has(rule) || rule.includes("Noto Sans SC")) return ""
  if (rule.includes("Variable") && !/unicode-range:[Uu]\+0{1,4}-[fF]{2}/i.test(rule)) return ""
  seen.add(rule)
  return rule
})
const notices = [
  "../../LICENSE",
  "../../NOTICE",
  "src/fonts/misans/LICENSE.txt",
  "node_modules/@fontsource-variable/inter/LICENSE",
  "node_modules/@fontsource-variable/jetbrains-mono/LICENSE",
  "portfolio-out/licenses.txt",
]
  .map(read)
  .join("\n")
const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src data:; worker-src blob: data:; base-uri 'none'; form-action 'none'">
<title>Exodus</title><style>${css}</style></head><body><div id="root"></div>
<script>${read("memory.js")}</script><script type="module">${js}</script></body></html>
<!-- ${notices.replaceAll("--", "—")} -->`
writeFileSync("portfolio-out/desk.html", html)
writeFileSync("portfolio-out/desk.gz", gzipSync(html, { level: 9 }))
