// Port upstream ticket pages into the fork.
//  - pages/ticket/**, api/ticket/**      -> same path in fork
//  - every other upstream file they need -> src/ticket-kit/<same path>   (isolated, never overwrites fork files)
//  - app-shell modules (request layer, user store, IAM/etask/alert APIs) -> shims written separately under ticket-kit
// Imports inside copied files are rewritten so that non-ticket targets point at @/ticket-kit/...
// usage: node scripts/ticket-port.mjs <upstream ecmdb-web/src> <本项目 src>
// 兼容层（SHIMS）为手写适配，重新移植时不会被覆盖。
import fs from "node:fs"
import path from "node:path"

const [up, fork] = process.argv.slice(2)
const KIT = "ticket-kit"
const exts = ["", ".ts", ".vue", ".js", "/index.ts", "/index.vue", "/index.js"]
// 继续使用 fork 自身实现的模块（全局单例，不能复制）
const KEEP_FORK = ["pinia/index.ts", "pinia/stores/theme.ts"]
// 外壳模块：不复制上游实现，由 ticket-kit 下手写的兼容层（shim）提供
const SHELL = ["common/utils/service.ts", "pinia/stores/user.ts"]
// 手写兼容层：重新运行移植时保留，不被上游覆盖
const SHIMS = [
  "common/utils/service.ts",
  "pinia/stores/user.ts",
  "api/iam",
  "api/task/runner/index.ts",
  "api/task/codebook",
  "api/task/manager",
  "api/alert/oncall/index.ts",
  "api/alert/team/index.ts",
  "sse/etask/manager/index.ts",
  "common/components/CodebookPicker"
]
const isTicket = (rel) => rel.startsWith("pages/ticket/") || rel.startsWith("api/ticket/")
const under = (rel, list) => list.some((s) => rel === s || rel.startsWith(s + "/"))

function resolveFile(spec, fromFile) {
  let base
  if (spec.startsWith("@@/")) base = path.join(up, "common", spec.slice(3))
  else if (spec.startsWith("@/")) base = path.join(up, spec.slice(2))
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec)
  else return null
  for (const b of [base, base.replace(/\.js$/, "")])
    for (const e of exts) {
      const p = b + e
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return p
    }
  return null
}
const rel = (abs) => path.relative(up, abs).split(path.sep).join("/")

const importRe = /((?:import|export)\s[^"'`;]*?from\s*|import\(\s*|import\s+|@import\s+|@use\s+)(["'])([^"']+)\2/g

// 1. 计算闭包（遇到外壳模块即停止）
const seen = new Set()
const queue = []
const walk = (d) => fs.readdirSync(d).forEach((n) => {
  const p = path.join(d, n)
  fs.statSync(p).isDirectory() ? walk(p) : queue.push(p)
})
walk(path.join(up, "pages/ticket"))
walk(path.join(up, "api/ticket"))
while (queue.length) {
  const f = queue.pop()
  if (seen.has(f)) continue
  seen.add(f)
  if (!/\.(ts|vue|js|scss)$/.test(f)) continue
  for (const m of fs.readFileSync(f, "utf8").matchAll(importRe)) {
    const r = resolveFile(m[3], f)
    if (!r) continue
    const rr = rel(r)
    if (under(rr, KEEP_FORK) || under(rr, SHELL)) continue
    if (!seen.has(r)) queue.push(r)
  }
}

// 2. 复制并改写导入
const rewrite = (spec) => {
  if (spec.startsWith("@@/")) return `@/${KIT}/common/${spec.slice(3)}`
  if (spec.startsWith("@/")) return `@/${KIT}/${spec.slice(2)}`
  return spec
}
let copied = 0
const shellRefs = new Set()
for (const f of seen) {
  const r = rel(f)
  const dest = isTicket(r) ? path.join(fork, r) : path.join(fork, KIT, r)
  if (!isTicket(r) && under(r, SHIMS)) continue
  let content = fs.readFileSync(f, "utf8")
  if (/\.(ts|vue|js|scss)$/.test(f)) {
    content = content.replace(importRe, (all, lead, q, spec) => {
      if (!spec.startsWith("@")) {
        // 相对路径：工单页面引用工单页面、ticket-kit 内部互相引用，目录结构一致，保持不变
        return all
      }
      const target = resolveFile(spec, f)
      if (!target) return all
      const tr = rel(target)
      if (isTicket(tr) || under(tr, KEEP_FORK)) return all
      if (under(tr, SHELL)) shellRefs.add(tr)
      return `${lead}${q}${rewrite(spec)}${q}`
    })
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, content)
  copied++
}
console.log(`copied ${copied} files`)
console.log("shell modules referenced (need shims under ticket-kit):")
;[...shellRefs].sort().forEach((s) => console.log("  " + s))
