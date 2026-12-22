/**
 * pnpm 全局 store 校验：`innate-fe-cli verify-store` 与 `dev` 启动闸门共用。
 *
 * 目标：任何经 innate-fe-cli 启动的项目，pnpm 都指向本机全局 store
 * （硬链接去重的唯一来源）。拦三类破坏去重的情况：
 *   1. 项目内出现 `.pnpm-store/`（独立 store，与全局互不共享，纯重复占盘）
 *   2. store-dir 配置是相对路径 / 解析到项目内（解析随启动目录漂移，正是 1
 *      的常见成因）。`~` 开头的值不算：pnpm 自己会把它展开成 home
 *      （pnpm 12.15 实测），而本仓 init / setup 持久化的正是 `~/.pnpm-store`
 *   3. npm / yarn 锁文件混入（复制型包管理器把包完整复制进项目）
 */
import { existsSync, lstatSync, readdirSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, relative, resolve } from "node:path"

export type StoreIssueSeverity = "error" | "warn"

export interface StoreIssue {
  severity: StoreIssueSeverity
  message: string
  hint?: string
}

export interface StoreCheckReport {
  issues: StoreIssue[]
  info: string[]
}

/** pnpm 读的 store-dir 环境变量（pnpm_config_* 是 scripts/init.ts 持久化的写法）。 */
export const STORE_DIR_ENV_KEYS = [
  "pnpm_config_store_dir",
  "npm_config_store_dir",
] as const

/** 遍历仓库时跳过的目录（依赖 / 生成物 / VCS）。 */
const SKIP_DIR_NAMES = new Set([
  "node_modules",
  "dist",
  "dist-standalone",
  "deploy",
  "docs-site",
  "coverage",
  "vendor",
])

/** 外来锁文件 → 严重度：npm/yarn 整包复制（error）；bun 也去重但与 pnpm 混用易漂移（warn）。 */
const FOREIGN_LOCKFILES: Record<string, StoreIssueSeverity> = {
  "package-lock.json": "error",
  "yarn.lock": "error",
  "bun.lock": "warn",
  "bun.lockb": "warn",
}

/** bun 原生项目目录：bun.lock 是设计如此，不算外来锁文件（如打包 CLI 自己）。 */
const BUN_NATIVE_DIRS = new Set(["innate-fe-cli"])

export type StoreDirKind =
  | "home" // home 下的绝对路径（含 pnpm 会展开的 ~ 开头值）——全局 store 的正常位置
  | "project-local" // 解析到项目（cwd）内——去重破坏的源头
  | "relative" // 相对路径——随启动目录漂移
  | "other-absolute" // home 外的绝对路径——非常规位置，人工确认

/** path 是否在 parent 内（含相等）。 */
export function isInside(path: string, parent: string): boolean {
  const rel = relative(parent, path)
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel))
}

export function readStoreDirEnv(
  env: Record<string, string | undefined>
): string | undefined {
  for (const key of STORE_DIR_ENV_KEYS) {
    const value = env[key]
    if (value && value.trim() !== "") return value.trim()
  }
  return undefined
}

export function classifyStoreDirValue(
  value: string,
  cwd: string,
  home: string
): { kind: StoreDirKind; resolved: string } {
  // `~` 开头的值 pnpm 会自己展开成 home（env 值不经 shell，但 pnpm 读配置时
  // 做了这一步，pnpm 12.15 实测）——按 home 下的绝对路径对待。
  // 注意用 join 而不是 resolve：slice 后以 / 开头会被 resolve 重置回根目录。
  const expanded = value.startsWith("~") ? join(home, value.slice(1)) : value
  if (!isAbsolute(expanded)) {
    const resolved = resolve(cwd, expanded)
    return {
      kind: isInside(resolved, cwd) ? "project-local" : "relative",
      resolved,
    }
  }
  if (isInside(expanded, home)) return { kind: "home", resolved: expanded }
  if (isInside(expanded, cwd))
    return { kind: "project-local", resolved: expanded }
  return { kind: "other-absolute", resolved: expanded }
}

/** 找项目内（root 起最多 maxDepth 层，跳过依赖/生成物目录）的独立 `.pnpm-store`。 */
export function findProjectStores(root: string, maxDepth = 3): string[] {
  const found: string[] = []
  const walk = (dir: string, depth: number): void => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const full = join(dir, entry.name)
      if (entry.name === ".pnpm-store") {
        found.push(full)
        continue
      }
      if (SKIP_DIR_NAMES.has(entry.name) || entry.name.startsWith(".")) continue
      if (depth < maxDepth) walk(full, depth + 1)
    }
  }
  walk(root, 1)
  return found
}

/** 从 .npmrc 内容里取 store-dir 值；没有返回 undefined。 */
export function readNpmrcStoreDir(content: string): string | undefined {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === "" || line.startsWith("#") || line.startsWith(";")) continue
    const eq = line.indexOf("=")
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim().toLowerCase()
    if (key !== "store-dir") continue
    const value = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']/, "")
      .replace(/["']$/, "")
    return value === "" ? undefined : value
  }
  return undefined
}

export interface ForeignLockfile {
  path: string
  name: string
  severity: StoreIssueSeverity
}

/** 找 npm / yarn / bun 的锁文件（root 起最多 maxDepth 层，覆盖 workspace 成员）。 */
export function findForeignLockfiles(
  root: string,
  maxDepth = 2
): ForeignLockfile[] {
  const found: ForeignLockfile[] = []
  const walk = (dir: string, depth: number): void => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(dir, entry.name)
      if (entry.isFile()) {
        const severity = FOREIGN_LOCKFILES[entry.name]
        if (severity) {
          found.push({ path: full, name: entry.name, severity })
        }
        continue
      }
      if (!entry.isDirectory()) continue
      if (BUN_NATIVE_DIRS.has(entry.name)) continue
      if (SKIP_DIR_NAMES.has(entry.name) || entry.name.startsWith(".")) continue
      if (depth < maxDepth) walk(full, depth + 1)
    }
  }
  walk(root, 1)
  return found
}

export interface HardLinkStats {
  sampled: number
  hardLinked: number
  truncated: boolean
}

/**
 * 抽样 node_modules 里的普通文件，看多少个是硬链接（nlink > 1，即与全局
 * store 共享磁盘块）。抽样与扫描条目都有硬顶，大仓也不会慢。
 * 注意：clone（APFS clonefile）导入的文件 nlink 为 1 但同样不占额外空间，
 * 所以 0 命中只作为警告线索，不判错。
 */
export function sampleHardLinkStats(
  nodeModulesDir: string,
  sampleSize = 200,
  maxEntries = 20000
): HardLinkStats {
  let sampled = 0
  let hardLinked = 0
  let scanned = 0
  const stack = [nodeModulesDir]
  while (stack.length > 0) {
    const dir = stack.pop()!
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (scanned >= maxEntries) {
        return { sampled, hardLinked, truncated: true }
      }
      scanned++
      if (entry.isSymbolicLink()) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        stack.push(full)
        continue
      }
      if (!entry.isFile()) continue
      try {
        const st = lstatSync(full)
        if (!st.isFile()) continue
        sampled++
        if (st.nlink > 1) hardLinked++
      } catch {
        // 并发安装中被删掉，跳过
      }
      if (sampled >= sampleSize) {
        return { sampled, hardLinked, truncated: false }
      }
    }
  }
  return { sampled, hardLinked, truncated: false }
}

/** 各平台全局 store 的常规位置（用于输出标注，不作为判错依据）。 */
export function globalStoreCandidates(home: string): string[] {
  return [
    join(home, "Library/pnpm/store"),
    join(home, ".local/share/pnpm/store"),
    join(home, ".pnpm-store"),
    join(home, "AppData/Local/pnpm/store"),
  ]
}

export interface StoreCheckInput {
  /** 仓库根（plugins.registry.yaml 所在） */
  repoRoot: string
  /** pnpm 解析相对配置的基准目录（dev 闸门传 repoRoot，独立命令传 cwd） */
  cwd: string
  env?: Record<string, string | undefined>
  home?: string
  /** `pnpm --version` 输出；缺省视为 pnpm 不可用 */
  pnpmVersion?: string
  /** `pnpm store path` 输出；缺省跳过该项 */
  effectiveStorePath?: string
  /** 仓库 .npmrc 内容；缺省视为无 .npmrc */
  npmrcContent?: string
  /** 仓库根 node_modules；缺省不抽样 */
  nodeModulesDir?: string
}

export function collectStoreIssues(input: StoreCheckInput): StoreCheckReport {
  const home = input.home ?? homedir()
  const env = input.env ?? {}
  const issues: StoreIssue[] = []
  const info: string[] = []

  if (input.pnpmVersion) {
    info.push(`pnpm ${input.pnpmVersion}`)
  } else {
    issues.push({
      severity: "error",
      message: "pnpm 不可用（PATH 里没有 pnpm 或执行失败）",
      hint: "安装：npm i -g pnpm 或 corepack enable pnpm",
    })
  }

  const envValue = readStoreDirEnv(env)
  if (envValue) {
    const { kind, resolved } = classifyStoreDirValue(envValue, input.cwd, home)
    if (kind === "project-local") {
      issues.push({
        severity: "error",
        message: `store-dir 环境变量解析到项目内：${resolved}`,
        hint: "这正是项目内长出 .pnpm-store 的成因；改成全局绝对路径",
      })
    } else if (kind === "relative") {
      issues.push({
        severity: "error",
        message: `store-dir 环境变量是相对路径：${envValue} → ${resolved}`,
        hint: "相对路径随启动目录漂移；改绝对路径",
      })
    } else if (kind === "other-absolute") {
      issues.push({
        severity: "warn",
        message: `store-dir 环境变量指向 home 外：${envValue}`,
        hint: "确认它不是某台机器的残留配置",
      })
    } else {
      info.push(`store-dir 环境变量覆盖到 home 下：${envValue}`)
    }
  }

  if (input.effectiveStorePath) {
    if (isInside(input.effectiveStorePath, input.repoRoot)) {
      issues.push({
        severity: "error",
        message: `pnpm store 解析到项目内：${input.effectiveStorePath}`,
        hint: "包会落进仓库目录；清理 store-dir 配置后重装",
      })
    } else {
      const label = isInside(input.effectiveStorePath, home)
        ? "home 下"
        : "home 外"
      info.push(`全局 store：${input.effectiveStorePath}（${label}）`)
    }
  } else {
    info.push("未取到 `pnpm store path`，跳过 store 位置检查")
  }

  const npmrcValue = input.npmrcContent
    ? readNpmrcStoreDir(input.npmrcContent)
    : undefined
  if (npmrcValue) {
    issues.push({
      severity: "warn",
      message: `项目 .npmrc 配置了 store-dir=${npmrcValue}`,
      hint: "pnpm 11+ 出于安全忽略 .npmrc 的 store-dir，旧版会读——删掉它，本仓约定 store-dir 只走环境变量",
    })
  }

  for (const dir of findProjectStores(input.repoRoot)) {
    issues.push({
      severity: "error",
      message: `项目内存在独立 pnpm store：${dir}`,
      hint: `它和全局 store 互不共享（纯重复占盘）：rm -rf ${dir} && pnpm install`,
    })
  }

  for (const lock of findForeignLockfiles(input.repoRoot)) {
    issues.push({
      severity: lock.severity,
      message: `存在外来锁文件 ${lock.name}（${lock.path}）`,
      hint:
        lock.severity === "error"
          ? "npm/yarn 会把包完整复制进每个项目，破坏 store 去重；改用 pnpm 后删除"
          : "bun 也会硬链接去重，但与 pnpm 混用容易漂移；建议统一 pnpm",
    })
  }

  if (input.nodeModulesDir && existsSync(input.nodeModulesDir)) {
    const stats = sampleHardLinkStats(input.nodeModulesDir)
    if (stats.sampled > 0) {
      info.push(
        `硬链接抽样：${stats.hardLinked}/${stats.sampled} 个文件与 store 共享（nlink>1${stats.truncated ? "，扫描截断" : ""}）`
      )
      if (stats.hardLinked === 0) {
        issues.push({
          severity: "warn",
          message: "node_modules 抽样 0 命中：可能是复制/clone 导入",
          hint: "跨卷安装或 package-import-method 覆盖所致；同卷重装可恢复硬链接",
        })
      }
    }
  } else {
    info.push("node_modules 不存在，跳过硬链接抽样")
  }

  return { issues, info }
}
