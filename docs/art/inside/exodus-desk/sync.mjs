// Build against an explicit Exodus checkout. Never update a published page on
// a moving branch or modify files in the upstream application's src directory.
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { join, resolve } from "node:path"
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, rmSync, renameSync } from "node:fs"
import { gunzipSync } from "node:zlib"

const root = fileURLToPath(new URL("../../../../", import.meta.url))
const here = fileURLToPath(new URL("./", import.meta.url))
if (!process.argv[2]) throw Error("Pass the path of the Exodus checkout")
const web = resolve(process.argv[2], "apps/web")
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: web, encoding: "utf8" }).trim()
const stage = mkdtempSync(join(web, ".portfolio-"))
try {
  for (const name of ["memory.js", "portfolio.tsx", "portfolio.mjs", "research.ts", "windowHost.ts"])
    copyFileSync(join(here, name), join(stage, name))
  execFileSync(process.execPath, ["portfolio.mjs"], { cwd: stage, stdio: "inherit" })
  const buffer = readFileSync(join(stage, "portfolio-out/desk.gz"))
  const html = gunzipSync(buffer).toString()
  for (const required of [
    "雨声与词语回忆",
    "exodus-shell",
    "data-ex-window-close",
    "exodus:maximized",
    "matter-sheet",
    "fork-anchor",
    "worker-stack",
    "file-explorer-stage",
    "composer-input",
    "timeline-runtime-request",
    "summary.md",
    "exodus:ready",
  ])
    if (!html.includes(required)) throw Error("Missing in rendered bundle: " + required)
  const output = join(root, "src/assets/projects/exodus/workbench.bin")
  writeFileSync(output + ".tmp", buffer)
  renameSync(output + ".tmp", output)
  writeFileSync(join(here, "revision.txt"), commit + "\n")
  console.log("Exodus", commit, buffer.length)
} finally {
  rmSync(stage, { recursive: true, force: true })
}
