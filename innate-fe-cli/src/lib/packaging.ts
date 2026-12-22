/**
 * innate.web-plugin.packaging.v1 — yaml 选包、把 from 复制进 domains/、profile 切换。
 * 对象校验 / shell 解析：@innate/plugin-protocol；本文件负责 YAML IO 与 materialize。
 * 协议事实源：packages/plugin-protocol/src/packaging.ts（协议校验的事实源）
 */
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  type Stats,
} from "node:fs"
import { execSync } from "node:child_process"
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
} from "node:path"
import {
  ALL_PROFILE,
  DEFAULT_SHELL_DIR,
  emptyPackagingProfile,
  isAllProfile,
  lookupProfile,
  parsePackagingRegistry as parsePackagingRegistryObject,
  resolveShellDir,
  PACKAGING_PROTOCOL,
  type DomainSelect,
  type IframeSelect,
  type PackagingProfile,
  type PackagingRegistryFile,
} from "../../../packages/plugin-protocol/src/index.ts"

export {
  ALL_PROFILE,
  DEFAULT_SHELL_DIR,
  emptyPackagingProfile,
  isAllProfile,
  lookupProfile,
  resolveShellDir,
  PACKAGING_PROTOCOL,
  type DomainSelect,
  type IframeSelect,
  type PackagingProfile,
  type PackagingRegistryFile,
}

export const PACKAGING_MARKER = ".innate-packaging.json"

export type MaterializeAction = "copied" | "in-place" | "skipped"

export function availableProfileNames(
  registry: PackagingRegistryFile
): string[] {
  const names = new Set([...Object.keys(registry.profiles), ALL_PROFILE])
  return [...names]
}

const SKIP_NAMES = new Set([
  "node_modules",
  "dist",
  "dist-standalone",
  ".git",
  ".turbo",
])

/** 解析 yaml 文本 → 协议包校验。 */
export function parsePackagingRegistry(text: string): PackagingRegistryFile {
  const raw = Bun.YAML.parse(text) as unknown
  return parsePackagingRegistryObject(raw, "plugins.registry.yaml")
}

export function loadPackagingRegistry(yamlPath: string): PackagingRegistryFile {
  if (!existsSync(yamlPath)) {
    throw new Error(`找不到打包登记文件: ${yamlPath}`)
  }
  return parsePackagingRegistry(readFileSync(yamlPath, "utf8"))
}

/** 本次 profile 的绝对壳目录。 */
export function resolveShellAbsolute(
  registry: PackagingRegistryFile,
  profile: PackagingProfile,
  repoRoot: string
): string {
  return resolve(repoRoot, resolveShellDir(registry, profile))
}

/** 相对 repo root 的壳目录字符串（供 `paths(root, shellRel)`）。 */
export function shellRelForProfile(
  registry: PackagingRegistryFile,
  profileName: string
): string {
  return resolveShellDir(registry, lookupProfile(registry, profileName))
}

export function resolveFromPath(from: string, repoRoot: string): string {
  return isAbsolute(from) ? from : resolve(repoRoot, from)
}

function shouldCopyEntry(src: string): boolean {
  const name = basename(src)
  if (SKIP_NAMES.has(name)) return false
  if (name.endsWith(".tsbuildinfo")) return false
  return true
}

function removeDest(dest: string): void {
  try {
    lstatSync(dest)
  } catch {
    return
  }
  rmSync(dest, { recursive: true, force: true })
}

/**
 * profile 声明的 domain **复制**进打包面。
 *
 * 不能用链接（symlink / junction）：链接后 `domains/<id>` 的真实路径落在
 * `innate-fe-examples/` 克隆里，pnpm 的 `--frozen-lockfile` 新鲜度检查会沿
 * 链接解析 `workspace:*`，把打包面成员的本地依赖判成 outdated——CI（Linux）
 * 必挂（本地 Windows junction 恰好不触发，曾掩盖该问题）。复制 + workspace
 * install 还能把 node_modules 隔离在打包面内，不写进源目录。
 */
export function copyDomainDir(
  from: string,
  dest: string,
  fromLabel: string
): MaterializeAction {
  // 源目录必须先校验：不留悬空目标 —— 构建时该 domain 会**静默消失**
  // （scanDomains 追不到 stat 就跳过了），比直接报错难查得多。
  if (!existsSync(from)) {
    throw new Error(`domain 源目录不存在: ${from}`)
  }
  mkdirSync(dirname(dest), { recursive: true })
  removeDest(dest)
  try {
    cpSync(from, dest, { recursive: true, filter: shouldCopyEntry })
    writePackagingMarker(dest, fromLabel)
    return "copied"
  } catch (cpErr) {
    throw new Error(
      `复制 domain 失败（copy: ${errMsg(cpErr)}）：${from} → ${dest}`
    )
  }
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function writePackagingMarker(dest: string, fromLabel: string): void {
  writeFileSync(
    join(dest, PACKAGING_MARKER),
    `${JSON.stringify(
      { protocol: PACKAGING_PROTOCOL, from: fromLabel },
      null,
      2
    )}\n`,
    "utf8"
  )
}

export function materializeDomain(
  entry: DomainSelect,
  domainsDir: string,
  repoRoot: string,
  options: { refresh: boolean } = { refresh: false }
): MaterializeAction {
  const dest = join(domainsDir, entry.id)
  if (!entry.from) {
    if (!existsSync(dest)) {
      throw new Error(
        `domain "${entry.id}" 未写 from，且打包面不存在: ${relative(repoRoot, dest)}`
      )
    }
    return "in-place"
  }
  const fromAbs = resolveFromPath(entry.from, repoRoot)
  if (resolve(fromAbs) === resolve(dest)) return "in-place"
  if (!existsSync(fromAbs)) {
    throw new Error(`domain "${entry.id}" 的 from 不存在: ${fromAbs}`)
  }
  // dest 是**真实目录**才允许 skip（保护就地改动）；旧版 gen 留下的链接
  // （symlink / junction）必须重新物化成复制——链接会让 pnpm frozen 检查
  // 把 workspace:* 判成 outdated（见 copyDomainDir 注释）。
  let destStat: Stats | null = null
  try {
    destStat = lstatSync(dest)
  } catch {
    destStat = null
  }
  if (destStat && !destStat.isSymbolicLink() && !options.refresh) {
    return "skipped"
  }
  // 打包命令：复制前在 from 源目录执行（如代码生成、产物前置构建）。
  // 缺省不执行——domain 源码直接进壳，由壳的构建器消费。
  if (entry.buildCommand) runPluginBuildCommand(entry.buildCommand, fromAbs)
  return copyDomainDir(fromAbs, dest, entry.from)
}

/** 在插件目录执行 profile 里声明的打包命令（execSync 本身走 shell，Windows 也适用）。 */
export function runPluginBuildCommand(command: string, cwd: string): void {
  console.log(`[gen] $ ${command}（cwd ${cwd}）`)
  execSync(command, { cwd, stdio: "inherit" })
}

export function canSafelyRemovePacked(
  entry: DomainSelect,
  domainsDir: string,
  repoRoot: string
): { ok: true } | { ok: false; reason: string } {
  const dest = join(domainsDir, entry.id)
  if (!existsSync(dest)) return { ok: true }
  if (!entry.from) {
    return { ok: false, reason: "没有 from 原件，empty 不会销毁就地源码" }
  }
  const fromAbs = resolveFromPath(entry.from, repoRoot)
  if (resolve(fromAbs) === resolve(dest)) {
    return { ok: false, reason: "from 就是打包面本身" }
  }
  if (!existsSync(fromAbs)) {
    return { ok: false, reason: `原件不存在: ${fromAbs}` }
  }
  return { ok: true }
}

export function emptyPackagingSurface(
  originals: readonly DomainSelect[],
  domainsDir: string,
  repoRoot: string
): { removed: string[]; skipped: Array<{ id: string; reason: string }> } {
  const removed: string[] = []
  const skipped: Array<{ id: string; reason: string }> = []
  for (const entry of originals) {
    const dest = join(domainsDir, entry.id)
    if (!existsSync(dest)) continue
    const safety = canSafelyRemovePacked(entry, domainsDir, repoRoot)
    if (!safety.ok) {
      skipped.push({ id: entry.id, reason: safety.reason })
      continue
    }
    rmSync(dest, { recursive: true, force: true })
    removed.push(entry.id)
  }
  return { removed, skipped }
}

export function applyProfile(
  registry: PackagingRegistryFile,
  profileName: string,
  domainsDir: string,
  repoRoot: string,
  options: { refresh: boolean } = { refresh: false }
): {
  profile: PackagingProfile
  actions: Array<{ id: string; action: MaterializeAction }>
  removed: string[]
  skippedRemoves: Array<{ id: string; reason: string }>
} {
  const profile = lookupProfile(registry, profileName)

  // `all` 只认磁盘打包面：不 copy yaml 选中项，也不按 yaml 删包。
  if (isAllProfile(profileName)) {
    mkdirSync(domainsDir, { recursive: true })
    return { profile, actions: [], removed: [], skippedRemoves: [] }
  }

  const originals = collectOriginals(registry)
  const selectedIds = new Set(profile.domains.map((d) => d.id))
  const toRemove = originals.filter((entry) => !selectedIds.has(entry.id))
  const { removed, skipped: skippedRemoves } = emptyPackagingSurface(
    toRemove,
    domainsDir,
    repoRoot
  )

  const actions: Array<{ id: string; action: MaterializeAction }> = []
  for (const entry of profile.domains) {
    actions.push({
      id: entry.id,
      action: materializeDomain(entry, domainsDir, repoRoot, options),
    })
  }

  mkdirSync(domainsDir, { recursive: true })
  return { profile, actions, removed, skippedRemoves }
}

/** 所有 profile 里带独立 from 的 domain，供 empty 安全删除。 */
export function collectOriginals(
  registry: PackagingRegistryFile
): DomainSelect[] {
  const byId = new Map<string, DomainSelect>()
  for (const profile of Object.values(registry.profiles)) {
    for (const entry of profile.domains) {
      const prev = byId.get(entry.id)
      if (!prev || (entry.from && !prev.from)) byId.set(entry.id, entry)
    }
  }
  return [...byId.values()]
}

export function posixRelative(fromDir: string, toFile: string): string {
  let rel = relative(fromDir, toFile).split("\\").join("/")
  if (!rel.startsWith(".")) rel = `./${rel}`
  return rel
}
