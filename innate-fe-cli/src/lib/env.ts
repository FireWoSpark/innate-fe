/**
 * 环境探测：把「这台机器上工具齐不齐、版本对不对」拆成可单测的纯逻辑。
 *
 * `doctor`（只读体检）与 `setup`（按同一套判定装环境）共用这里的判定——
 * 两处各写一遍版本比较，最后就会出现「体检说 OK、装完还是不能用」。
 */
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

export interface RunResult {
  status: number
  stdout: string
  stderr: string
}

export interface EnvIo {
  run(cmd: string, args: string[]): RunResult
  exists(p: string): boolean
  readFile(p: string): string | undefined
  env: Record<string, string | undefined>
}

/** CI 用的 Node 版本（.github/workflows/ci.yml: node-version 22）。 */
export const NODE_MIN_VERSION = "22.0.0"

/** 缺 node 时给出的安装指引（按平台分）。 */
export const NODE_INSTALL_HINT: Record<string, string> = {
  darwin: "brew install node@22",
  linux: "见 https://nodejs.org/en/download/package-manager/",
  win32: "winget install OpenJS.NodeJS.LTS",
}

export type ToolId = "node" | "npm" | "pnpm" | "bun" | "git" | "cli"

export interface ToolProbe {
  id: ToolId
  label: string
  ok: boolean
  /** 装没装之外，这一条是否「必须有」。node 缺了后面全做不了。 */
  required: boolean
  version?: string
  path?: string
  /** 为什么要它 / 缺了会怎样。 */
  detail?: string
  /** 可直接粘贴执行的修复命令；没有就说明只能人工处理。 */
  fix?: string
}

/** 真实环境的 IO（命令用 node:child_process，bun 下同样可用）。 */
export function defaultIo(): EnvIo {
  return {
    run(cmd, args) {
      const res = spawnSync(cmd, args, { encoding: "utf8" })
      return {
        status: res.status ?? 1,
        stdout: res.stdout ?? "",
        stderr: res.stderr ?? "",
      }
    },
    exists(p) {
      return existsSync(p)
    },
    readFile(p) {
      try {
        return readFileSync(p, "utf8")
      } catch {
        return undefined
      }
    },
    env: process.env as Record<string, string | undefined>,
  }
}

/** 版本比较：只比数字段（22.1.0 > 22.0.9），补丁位不足按 0 补。 */
export function compareVersions(a: string, b: string): number {
  // 版本串可能带前缀（node 的 v24.14.1、git 的 "git version 2.50.1"）
  const nums = (v: string) =>
    v.split(".").map((x) => {
      const m = /(\d+)/.exec(x)
      return m ? Number.parseInt(m[1], 10) : 0
    })
  const av = nums(a)
  const bv = nums(b)
  const len = Math.max(av.length, bv.length)
  for (let i = 0; i < len; i++) {
    const x = av[i] ?? 0
    const y = bv[i] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

/** 找可执行文件路径（POSIX 用 which，Windows 用 where）。 */
export function whichCommand(io: EnvIo, cmd: string): string | undefined {
  const isWin = io.env.os === "win32"
  const res = io.run(isWin ? "where" : "which", [cmd])
  if (res.status !== 0) return undefined
  const first = res.stdout.trim().split("\n")[0]?.trim()
  return first && first.length > 0 ? first : undefined
}

/** 跑一次 `--version`，拿到版本号。 */
export function probeVersion(
  io: EnvIo,
  cmd: string
): { ok: boolean; version?: string; path?: string } {
  const res = io.run(cmd, ["--version"])
  if (res.status !== 0) return { ok: false }
  const version = res.stdout.trim().split("\n")[0]?.trim()
  if (!version) return { ok: false }
  return { ok: true, version, path: whichCommand(io, cmd) }
}

/**
 * 项目声明的 pnpm 版本（package.json 的 packageManager 字段）。
 * 没有就返回 undefined（不强求）。
 */
export function requiredPnpmVersion(pkg: unknown): string | undefined {
  if (!pkg || typeof pkg !== "object") return undefined
  const pm = (pkg as { packageManager?: unknown }).packageManager
  if (typeof pm !== "string") return undefined
  const m = /^pnpm@(.+)$/.exec(pm.trim())
  return m ? m[1] : undefined
}

/** 解析 .npmrc：只取 `key=value` 行，忽略注释与空行。 */
export function parseNpmrc(text: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!text) return out
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#") || line.startsWith(";")) continue
    const eq = line.indexOf("=")
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    const value = line.slice(eq + 1).trim()
    if (key) out[key] = value
  }
  return out
}

/** .npmrc 里某个作用域指向的 registry（`@innate:registry=`）。 */
export function scopeRegistry(
  npmrc: Record<string, string>,
  scope: string
): string | undefined {
  const direct = npmrc[`${scope}:registry`]
  if (direct) return direct
  // 只有全局 registry 且带作用域前缀时（npmrc 的 scope 行缺省也会这样）
  return undefined
}

/** .npmrc 里某个作用域的认证行（`//host/:_authToken=`）对应的主机。 */
export function scopeAuthHost(
  npmrc: Record<string, string>,
  scope: string
): string | undefined {
  const registry = scopeRegistry(npmrc, scope)
  if (!registry) return undefined
  const prefix = registry.replace(/^https?:/, "").replace(/\/+$/, "")
  const key = `${prefix}/:_authToken`
  return npmrc[key] ? prefix : undefined
}

/**
 * 工具体检：node / npm / pnpm / bun / git / innate-fe-cli。
 *
 * 判定规则：
 * - node 低于 NODE_MIN_VERSION 视为不满足（CI 用 22）
 * - pnpm 低于 package.json 声明的版本视为不满足
 * - bun / innate-fe-cli 缺失只是提醒（CLI 可以用 node 跑 bundle）
 */
export function probeTools(
  io: EnvIo,
  opts: { requiredPnpm?: string } = {}
): ToolProbe[] {
  const out: ToolProbe[] = []
  const platform = io.env.os ?? "linux"

  const node = probeVersion(io, "node")
  const nodeOk =
    node.ok && compareVersions(node.version ?? "0", NODE_MIN_VERSION) >= 0
  out.push({
    id: "node",
    label: "Node.js",
    ok: nodeOk,
    required: true,
    version: node.version,
    path: node.path,
    detail:
      node.ok && !nodeOk
        ? `需要 >= ${NODE_MIN_VERSION}（CI 基线），当前 ${node.version}`
        : "跑 Next.js / pnpm / bun 的前提",
    fix: node.ok ? undefined : NODE_INSTALL_HINT[platform],
  })

  const npm = probeVersion(io, "npm")
  out.push({
    id: "npm",
    label: "npm",
    ok: npm.ok,
    required: false,
    version: npm.version,
    path: npm.path,
    detail: "装 pnpm / bun / CLI 的兜底通道",
    fix: npm.ok ? undefined : "随 Node.js 一起安装：https://nodejs.org",
  })

  const pnpm = probeVersion(io, "pnpm")
  let pnpmOk = pnpm.ok
  let pnpmDetail = "本仓的包管理器（全部走 pnpm）"
  if (pnpm.ok && opts.requiredPnpm) {
    const cmp = compareVersions(pnpm.version ?? "0", opts.requiredPnpm)
    if (cmp < 0) {
      pnpmOk = false
      pnpmDetail = `项目要求 pnpm@${opts.requiredPnpm}，当前 ${pnpm.version}`
    }
  }
  out.push({
    id: "pnpm",
    label: "pnpm",
    ok: pnpmOk,
    required: true,
    version: pnpm.version,
    path: pnpm.path,
    detail: pnpmDetail,
    fix: pnpmOk
      ? undefined
      : `npm install -g pnpm@${opts.requiredPnpm ?? "latest"}`,
  })

  const bun = probeVersion(io, "bun")
  out.push({
    id: "bun",
    label: "bun",
    ok: bun.ok,
    required: false,
    version: bun.version,
    path: bun.path,
    detail: "CLI 源码的运行时（bun 直跑 TS；用 node 跑 bundle 也行）",
    fix: bun.ok ? undefined : "npm install -g bun",
  })

  const git = probeVersion(io, "git")
  out.push({
    id: "git",
    label: "git",
    ok: git.ok,
    required: false,
    version: git.version,
    path: git.path,
    detail: "收口（PR / 合并）需要",
    fix: git.ok ? undefined : "https://git-scm.com/downloads",
  })

  const cliPath = whichCommand(io, "innate-fe-cli")
  out.push({
    id: "cli",
    label: "innate-fe-cli",
    // CLI 没有 --version 子命令（跑 --version 会打用法），用「在不在 PATH 里」判定
    ok: Boolean(cliPath),
    required: false,
    path: cliPath,
    detail: "全局命令；没装也能用 bun 跑仓内源码",
    fix: cliPath ? undefined : "innate-fe-cli setup --yes（自动装到全局）",
  })

  return out
}

/** 体检结论：必需项是否全齐。 */
export function toolsReady(probes: ToolProbe[]): boolean {
  return probes.every((p) => !p.required || p.ok)
}

/**
 * 探测 registry 是否可达（HEAD 请求）。
 * 私有源没起时最常见的报错就是「pnpm install 一直重试」——先在这里说清楚。
 */
export async function probeRegistry(
  url: string,
  timeoutMs = 3000
): Promise<{ ok: boolean; detail: string }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
    })
    return {
      ok: res.status < 500,
      detail: `HTTP ${res.status}`,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, detail: msg }
  } finally {
    clearTimeout(timer)
  }
}

/** 用 execFileSync 跑一条命令并打印输出（setup 用；失败不抛）。 */
export function execLogged(cmd: string, args: string[], cwd?: string): boolean {
  try {
    execFileSync(cmd, args, { cwd, stdio: "inherit" })
    return true
  } catch {
    return false
  }
}

/** workspace 根（向上找 pnpm-workspace.yaml + package.json）。 */
export function findWorkspaceRoot(
  startDir: string,
  io: EnvIo = defaultIo()
): string | undefined {
  let current = startDir
  while (true) {
    if (
      io.exists(join(current, "pnpm-workspace.yaml")) &&
      io.exists(join(current, "package.json"))
    ) {
      return current
    }
    const parent = join(current, "..")
    if (parent === current) return undefined
    current = parent
  }
}
