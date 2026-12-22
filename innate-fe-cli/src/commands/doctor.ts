/**
 * `innate-fe-cli doctor` — 环境体检。
 *
 *   innate-fe-cli doctor [--json] [--fix] [--dir <dir>]
 *
 * 只读地回答一个问题：**这台机器 / 这个项目现在能不能跑起来，缺什么、怎么补。**
 *
 * 检查四层：
 *   1. 工具链：node / npm / pnpm / bun / git / innate-fe-cli（版本是否满足要求）
 *   2. 私有源：@innate 作用域指向的 registry 是否可达、token 是否配了
 *   3. 工作区：pnpm-workspace.yaml / lockfile / node_modules / @innate/* 是否装齐
 *   4. pnpm store：是否全走全局 store（与 dev 的启动闸门同一套判定）
 *
 * `--fix` 能自动补的当场补（写 .npmrc 作用域行等），补不了就把命令打出来。
 */
import { join } from "node:path"
import {
  compareVersions,
  defaultIo,
  findWorkspaceRoot,
  NODE_MIN_VERSION,
  parseNpmrc,
  probeRegistry,
  probeTools,
  requiredPnpmVersion,
  scopeRegistry,
  type EnvIo,
  type ToolProbe,
} from "../lib/env"
import { collectStoreIssues } from "../lib/pnpm-store"
import { INNATE_SCOPE } from "./registry"

export interface DoctorFlags {
  dir?: string
  json: boolean
  fix: boolean
}

export interface DoctorReport {
  tools: ToolProbe[]
  registry?: { url: string; reachable: boolean; detail: string; token: boolean }
  workspace?: {
    root: string
    hasLockfile: boolean
    hasNodeModules: boolean
    missingDeps: string[]
  }
  store: { severity: "error" | "warn"; message: string; hint?: string }[]
  ready: boolean
}

export function parseDoctorArgs(args: string[]): DoctorFlags {
  const flags: DoctorFlags = { json: false, fix: false }
  const argv = args.filter((a) => a !== "doctor")
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    switch (a) {
      case "--json":
        flags.json = true
        break
      case "--fix":
        flags.fix = true
        break
      case "--dir":
        flags.dir = argv[++i]
        break
      case "--help":
      case "-h":
        printDoctorUsage()
        break
      default:
        if (!a.startsWith("--")) {
          console.error(`未知参数: ${a}`)
          printDoctorUsage(2)
        }
    }
  }
  return flags
}

export function printDoctorUsage(code = 0): never {
  console.log(`用法: innate-fe-cli doctor [flags]

环境体检：工具链 / 私有源 / 工作区 / pnpm store 四层检查，只读。
缺什么、怎么补，一次列清楚。

  --json      输出机器可读的 JSON
  --fix       能自动补的当场补（写 .npmrc 作用域行等）
  --dir <dir> 指定项目目录（缺省当前目录）
  --help      本帮助`)
  process.exit(code)
}

/** 项目的 @innate/* 依赖是否都装进了 node_modules。 */
function checkInnateDeps(
  root: string,
  io: EnvIo
): { missing: string[]; declared: string[] } {
  const pkgRaw = io.readFile(join(root, "package.json"))
  if (!pkgRaw) return { missing: [], declared: [] }
  let pkg: Record<string, unknown>
  try {
    pkg = JSON.parse(pkgRaw) as Record<string, unknown>
  } catch {
    return { missing: [], declared: [] }
  }
  const deps = {
    ...(pkg.dependencies as Record<string, string> | undefined),
    ...(pkg.devDependencies as Record<string, string> | undefined),
  }
  const declared = Object.keys(deps).filter((n) =>
    n.startsWith(`${INNATE_SCOPE}/`)
  )
  const missing = declared.filter(
    (n) => !io.exists(join(root, "node_modules", n))
  )
  return { missing, declared }
}

/** 跑一遍体检（纯读；不打印）。 */
export async function collectDoctorReport(
  dir: string,
  io: EnvIo = defaultIo()
): Promise<DoctorReport> {
  const workspaceRoot = findWorkspaceRoot(dir, io)
  const pkgRaw = workspaceRoot
    ? io.readFile(join(workspaceRoot, "package.json"))
    : undefined
  let pkg: unknown
  try {
    pkg = pkgRaw ? JSON.parse(pkgRaw) : undefined
  } catch {
    pkg = undefined
  }
  const tools = probeTools(io, {
    requiredPnpm: requiredPnpmVersion(pkg),
  })

  // 私有源：从项目 .npmrc（没有就退回用户级 ~/.npmrc）取 @innate 作用域
  const npmrcCandidates = [
    workspaceRoot ? join(workspaceRoot, ".npmrc") : undefined,
    join(io.env.HOME ?? "", ".npmrc"),
  ].filter((p): p is string => Boolean(p))
  let npmrc: Record<string, string> = {}
  for (const p of npmrcCandidates) {
    const text = io.readFile(p)
    if (!text) continue
    npmrc = { ...npmrc, ...parseNpmrc(text) }
  }
  const registryUrl = scopeRegistry(npmrc, INNATE_SCOPE)
  let registry: DoctorReport["registry"]
  if (registryUrl) {
    const probe = await probeRegistry(registryUrl)
    const tokenKey = `${registryUrl.replace(/^https?:/, "").replace(/\/+$/, "")}/:_authToken`
    registry = {
      url: registryUrl,
      reachable: probe.ok,
      detail: probe.detail,
      token: Boolean(npmrc[tokenKey]),
    }
  }

  let workspace: DoctorReport["workspace"]
  if (workspaceRoot) {
    const { missing } = checkInnateDeps(workspaceRoot, io)
    workspace = {
      root: workspaceRoot,
      hasLockfile: io.exists(join(workspaceRoot, "pnpm-lock.yaml")),
      hasNodeModules: io.exists(join(workspaceRoot, "node_modules")),
      missingDeps: missing,
    }
  }

  const store = workspaceRoot
    ? collectStoreIssues({
        repoRoot: workspaceRoot,
        cwd: dir,
        env: io.env,
        pnpmVersion: tools.find((t) => t.id === "pnpm")?.version,
        effectiveStorePath: undefined,
        npmrcContent: io.readFile(join(workspaceRoot, ".npmrc")),
        nodeModulesDir: join(workspaceRoot, "node_modules"),
      }).issues.map((i) => ({
        severity: i.severity,
        message: i.message,
        hint: i.hint,
      }))
    : []

  const ready =
    tools.every((t) => !t.required || t.ok) &&
    !(registry && !registry.reachable) &&
    !store.some((i) => i.severity === "error")

  return { tools, registry, workspace, store, ready }
}

function mark(ok: boolean): string {
  return ok ? "\x1b[32m✔\x1b[0m" : "\x1b[31m✗\x1b[0m"
}

export async function runDoctor(args: string[]): Promise<void> {
  const flags = parseDoctorArgs(args)
  const io = defaultIo()
  const dir = flags.dir ? join(flags.dir) : process.cwd()
  const report = await collectDoctorReport(dir, io)

  if (flags.json) {
    console.log(JSON.stringify(report, null, 2))
    process.exit(report.ready ? 0 : 1)
  }

  console.log("\n\x1b[1m[1/4] 工具链\x1b[0m")
  for (const t of report.tools) {
    const tag = t.ok
      ? mark(true)
      : t.required
        ? mark(false)
        : "\x1b[33m⚠\x1b[0m"
    const version = t.version ? ` ${t.version}` : ""
    console.log(`  ${tag} ${t.label}${version}${t.path ? ` (${t.path})` : ""}`)
    if (!t.ok && t.detail) console.log(`      ${t.detail}`)
    if (!t.ok && t.fix) console.log(`      → ${t.fix}`)
  }

  console.log("\n\x1b[1m[2/4] 私有源\x1b[0m")
  if (!report.registry) {
    console.log(
      "  \x1b[33m⚠\x1b[0m 没配 @innate 作用域的 registry（消费方装 @innate/* 会走 npmjs 失败）"
    )
    console.log("      → innate-fe-cli setup --registry <url> --token <tok>")
  } else {
    const r = report.registry
    console.log(`  ${mark(r.reachable)} ${r.url}（${r.detail}）`)
    console.log(
      `  ${r.token ? mark(true) : "\x1b[33m⚠\x1b[0m"} 认证 token ${
        r.token ? "已配" : "缺失（发布 / 私有包安装会 401）"
      }`
    )
    if (!r.token) {
      console.log(
        "      → export NPM_TOKEN=<token>（或写进 .npmrc 的 //host/:_authToken）"
      )
    }
  }

  console.log("\n\x1b[1m[3/4] 工作区\x1b[0m")
  if (!report.workspace) {
    console.log(
      "  \x1b[33m⚠\x1b[0m 当前目录不是 pnpm workspace（没有 pnpm-workspace.yaml + package.json）"
    )
    console.log("      → innate-fe-cli init <dir> 建一个，或 cd 到项目目录再跑")
  } else {
    const w = report.workspace
    console.log(`  ${mark(true)} workspace 根：${w.root}`)
    console.log(`  ${mark(w.hasLockfile)} lockfile（pnpm-lock.yaml）`)
    console.log(`  ${mark(w.hasNodeModules)} node_modules`)
    if (w.missingDeps.length > 0) {
      console.log(
        `  ${mark(false)} @innate/* 未装齐：${w.missingDeps.join(", ")}`
      )
      console.log("      → pnpm install")
    }
  }

  console.log("\n\x1b[1m[4/4] pnpm store\x1b[0m")
  if (report.store.length === 0) {
    console.log("  \x1b[32m✔\x1b[0m 全局 store 去重生效")
  } else {
    for (const issue of report.store) {
      const tag = issue.severity === "error" ? mark(false) : "\x1b[33m⚠\x1b[0m"
      console.log(`  ${tag} ${issue.message}`)
      if (issue.hint) console.log(`      → ${issue.hint}`)
    }
  }

  console.log("")
  if (report.ready) {
    console.log("\x1b[32m✔ 环境就绪\x1b[0m")
  } else {
    console.log("\x1b[31m✗ 环境未就绪——按上面的提示补齐后再跑\x1b[0m")
  }
  process.exit(report.ready ? 0 : 1)
}

/** 版本比较的再导出（测试与其它命令共用）。 */
export { compareVersions, NODE_MIN_VERSION }
