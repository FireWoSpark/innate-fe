/**
 * `innate-fe-cli install` — 消费方项目一键接入私有 npm 源。
 *
 *   innate-fe-cli install [--dev] [--no-publish] [--bump patch] [--only ui] [--url <url>] [--dir <dir>] [--dry-run]
 *
 * 在消费方项目（如 daily-work / innate-wip 这类独立仓）目录运行，串联完整链路：
 *   1. 定位 innate-fe 基础仓（--root > 环境变量 INNATE_FE_ROOT > 配置文件 > 自动发现）
 *   2. 把基础仓 packages/ 下的 @innate/* 与打包 CLI 自己发布到本地 Verdaccio
 *      （复用 registry publish，幂等：同版本跳过）
 *   3. 写消费方 .npmrc（@innate 作用域 → 私有源）
 *   4. 把消费方 package.json 里 @innate/* 的 workspace: 协议改写为 ^版本号；
 *      打包 CLI 写进 devDependencies（node_modules/.bin/innate-fe-cli）
 *   5. pnpm install；--dev 顺手拉起 dev
 *
 * 消费方由此**从私有源拿到 CLI**，不再引用本地基础仓的源码路径——基础仓在哪个
 * 目录、有没有检出，都与消费方无关。
 *
 * 与 `registry init` 的区别：init 只写 .npmrc；install 覆盖发布 + 改写 + 安装全流程，
 * 且不要求当前目录在基础仓内（基础仓位置可配置）。
 */
import { execSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { peekRepoRoot } from "../root"
import {
  FE_ROOT_CONFIG_BASENAME,
  globalFeRootConfigPath,
} from "../lib/fe-root-config"
import {
  CLI_PACKAGE_DIR,
  CLI_PACKAGE_NAME,
  DEFAULT_HOST,
  DEFAULT_PORT,
  INNATE_SCOPE,
  compareVersions,
  detectPm,
  discoverRootPublishables,
  latestPublishedVersion,
  mergeNpmrc,
  publishPackages,
  targetUrl,
  verdaccioDir,
  type RegistryFlags,
} from "./registry"

/** 基础仓根目录的环境变量名。 */
export const FE_ROOT_ENV = "INNATE_FE_ROOT"
/** 基础仓根目录的配置文件名（先找消费方目录，再找用户 home）。内容形如 {"feRoot": "D:/innate-workspace/framework/innate-fe"}。 */
export { FE_ROOT_CONFIG_BASENAME }
/** 自动发现时，在消费方每级祖先目录下尝试的约定子路径。 */
export const FE_ROOT_SIBLING_SUBDIRS = [
  "framework/innate-fe",
  "base/innate-fe",
  "innate-fe",
] as const

const DEP_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
] as const

// ---------------------------------------------------------------------------
// 基础仓定位（纯逻辑，可测）
// ---------------------------------------------------------------------------

export type FeRootSource = "flag" | "env" | "cwd" | "self" | "config" | "auto"

/**
 * CLI 自身源文件所在目录（bun 直跑时 = `<feRoot>/innate-fe-cli/src/commands`）。
 * 从这里向上找基础仓，就是「这份 CLI 代码属于哪棵树」。
 */
const SELF_DIR = import.meta.dir

/**
 * 基础仓必须**真有可发布的 @innate/* 包**。
 *
 * 只看「有 plugins.registry.yaml + 有 packages/ 目录」是不够的：消费方仓也会自带
 * 选包清单和自己的 packages/（放业务包，比如 agent-learning-workbench 的
 * packages/tutorial-kit）。那种目录不是基础仓——publish 去它的 packages/ 里找
 * @innate/* 只会得到「没有可发布的 @innate/* 包」。
 *
 * 所以判定加一条硬标准：这个目录里至少有一个 @innate/* 的可发布包
 * （packages/ 下的包，或仓根的打包 CLI 自己）。
 */
export function isPublishableFeRoot(
  dir: string,
  exists: (p: string) => boolean = existsSync,
  hasPublishable: (dir: string) => boolean = hasPublishableInnatePackage
): boolean {
  if (!exists(join(dir, "plugins.registry.yaml"))) return false
  if (!exists(join(dir, "packages")) && !exists(join(dir, CLI_PACKAGE_DIR))) {
    return false
  }
  return hasPublishable(dir)
}

/** 目录里是否至少有一个可发布的 @innate/* 包（读 packages/ 与打包 CLI 自己的 manifest）。 */
function hasPublishableInnatePackage(dir: string): boolean {
  try {
    return discoverRootPublishables(dir).length > 0
  } catch {
    return false
  }
}

/**
 * 消费方目录：从 startDir 向上找 pnpm workspace 根（有 pnpm-workspace.yaml + package.json）。
 *
 * install 要写 .npmrc、改 package.json、跑 pnpm install——这些都该在 **workspace 根**做。
 * 在子目录（比如 domains/<id>）里跑时若直接用 cwd，.npmrc 会写进子目录、pnpm install
 * 也会把子目录当成独立项目装一遍。找不到 workspace 根就退回 cwd。
 */
export function resolveConsumerDir(
  startDir: string,
  exists: (p: string) => boolean = existsSync
): string {
  const start = resolve(startDir)
  let current = start
  while (true) {
    if (
      exists(join(current, "pnpm-workspace.yaml")) &&
      exists(join(current, "package.json"))
    ) {
      return current
    }
    const parent = resolve(current, "..")
    if (parent === current) return start
    current = parent
  }
}

export interface ResolveFeRootIo {
  /** --root 传入的目录（缺省读 CLI 已设置的根）。 */
  flagRoot?: string
  env?: Record<string, string | undefined>
  homeDir?: string
  /** 判定「人就在这棵树里」的起点目录（缺省当前工作目录）。 */
  cwdDir?: string
  /** 判定「CLI 自己属于哪棵树」的起点目录（缺省 CLI 源文件所在目录）。 */
  selfDir?: string
  existsSync?: (p: string) => boolean
  readFile?: (p: string) => string
}

export interface FeRootResolution {
  root: string
  source: FeRootSource
  /** 命中的配置文件路径（source=config 时给出）。 */
  detail?: string
}

/**
 * 定位 innate-fe 基础仓（有 plugins.registry.yaml，且**真有可发布的 @innate/* 包**的目录）。
 *
 * 优先级：--root > 环境变量 INNATE_FE_ROOT > **当前目录所在的基础仓** >
 * **CLI 自己所在的基础仓** > 消费方目录所在的基础仓 > 配置文件（消费方目录 → home）>
 * 约定子路径自动发现。
 * 只有选包清单、没有 @innate/* 包的目录会跳过（比如消费方自己的仓），继续往后找。
 *
 * 「当前目录所在的基础仓」排在配置文件前面：人站在哪棵检出里，就该发布哪棵树——
 * 配置文件常常还指着另一份旧检出，发出去的内容就不是刚改的那份了。要把这份路径
 * 固定下来，用 `innate-fe-cli fe-root set <dir>`。
 *
 * 「CLI 自己所在的基础仓」让「哪棵树」不必靠猜：bun 直跑
 * `<feRoot>/innate-fe-cli/src/index.ts` 时，CLI 自己就在那棵树里；从私有源装的
 * bundle 落在消费方的 node_modules 下，向上找到的是消费方仓——它没有 @innate/* 包，
 * 判定会自动跳过它，不会把消费方误当成基础仓。
 */
export function resolveFeRoot(
  consumerDir: string,
  io: ResolveFeRootIo = {}
): FeRootResolution {
  const exists = io.existsSync ?? ((p: string) => existsSync(p))
  const isFeRoot = (p: string | undefined): p is string =>
    Boolean(p && isPublishableFeRoot(p, exists))

  const flagRoot = io.flagRoot ?? peekRepoRoot()
  if (isFeRoot(flagRoot)) return { root: flagRoot, source: "flag" }

  const env = io.env ?? process.env
  const envRoot = env[FE_ROOT_ENV]
  if (isFeRoot(envRoot)) return { root: resolve(envRoot), source: "env" }

  // 人就在某棵检出里 → 用这棵（最新的那棵树），比配置文件里的旧指针准
  const cwdRoot = findBaseRepo(io.cwdDir ?? process.cwd(), exists)
  if (cwdRoot) return { root: cwdRoot, source: "cwd" }

  // CLI 自己就来自某棵树（bun 直跑 <feRoot>/innate-fe-cli/src/index.ts）→ 不用任何配置
  const selfRoot = findBaseRepo(io.selfDir ?? SELF_DIR, exists)
  if (selfRoot) return { root: selfRoot, source: "self" }

  // 消费方就在基础仓内（消费方目录向上命中）
  const consumerRoot = findBaseRepo(consumerDir, exists)
  if (consumerRoot) return { root: consumerRoot, source: "auto" }

  const home = io.homeDir ?? homedir()
  const readFile = io.readFile ?? ((p: string) => readFileSync(p, "utf8"))
  for (const cfgPath of [
    join(consumerDir, FE_ROOT_CONFIG_BASENAME),
    join(home, FE_ROOT_CONFIG_BASENAME),
  ]) {
    if (!exists(cfgPath)) continue
    let cfg: { feRoot?: string }
    try {
      cfg = JSON.parse(readFile(cfgPath)) as { feRoot?: string }
    } catch (err) {
      throw new Error(
        `配置文件不是合法 JSON: ${cfgPath}（${err instanceof Error ? err.message : String(err)}）`
      )
    }
    if (isFeRoot(cfg.feRoot)) {
      return { root: resolve(cfg.feRoot), source: "config", detail: cfgPath }
    }
  }

  // 约定子路径：消费方每级祖先下的 framework/innate-fe、base/innate-fe、innate-fe
  let current = resolve(consumerDir)
  while (true) {
    for (const sub of FE_ROOT_SIBLING_SUBDIRS) {
      const candidate = join(current, sub)
      if (isFeRoot(candidate)) return { root: candidate, source: "auto" }
    }
    const parent = resolve(current, "..")
    if (parent === current) break
    current = parent
  }
  throw new Error(`找不到 innate-fe 基础仓（需同时有 plugins.registry.yaml 与可发布的 @innate/* 包）。按优先级尝试：
  1. 命令行 --root <dir>
  2. 环境变量 ${FE_ROOT_ENV}=<dir>
  3. 当前目录所在的基础仓
  4. 配置文件 ${FE_ROOT_CONFIG_BASENAME}（消费方目录或 ~，内容 {"feRoot":"<基础仓路径>"}）
  5. 自动发现：当前目录向上的 ${FE_ROOT_SIBLING_SUBDIRS.join(" / ")}`)
}

/** 从 startDir 向上找基础仓（有选包清单且真有 @innate/* 可发布包）。 */
function findBaseRepo(
  startDir: string,
  exists: (p: string) => boolean
): string | undefined {
  let current = resolve(startDir)
  while (true) {
    if (isPublishableFeRoot(current, exists)) return current
    const parent = resolve(current, "..")
    if (parent === current) return undefined
    current = parent
  }
}

// ---------------------------------------------------------------------------
// package.json 里 workspace: 协议改写（纯逻辑，可测）
// ---------------------------------------------------------------------------

export interface WorkspaceDepRewrite {
  field: (typeof DEP_FIELDS)[number]
  name: string
  from: string
  to: string
}

export interface RewriteResult {
  next: Record<string, unknown>
  changes: WorkspaceDepRewrite[]
  /** 消费方引用了但发布集合里没有的可安装包（private 或不在 packages/）。 */
  missing: string[]
}

/**
 * 把可从 registry 安装的依赖改写为版本范围（配合发布身份重命名）：
 * - `workspace:*` → `^<published version>`；范围型 `workspace:^1.0.0` 保留范围
 * - renames 命中的条目（如 @innate/ui → @variableway/ui）同时改键名
 * - 已是普通范围的条目不动（幂等，除非命中 rename）；不在 published/renames 里的包不动
 */
export function rewriteWorkspaceDeps(
  pkg: Record<string, unknown>,
  published: Map<string, string>,
  renames?: Map<string, string>
): RewriteResult {
  const next = { ...pkg }
  const changes: WorkspaceDepRewrite[] = []
  const missing: string[] = []
  for (const field of DEP_FIELDS) {
    const deps = pkg[field]
    if (!deps || typeof deps !== "object") continue
    const rewritten: Record<string, string> = {
      ...(deps as Record<string, string>),
    }
    for (const [name, range] of Object.entries(
      deps as Record<string, string>
    )) {
      const renamed = renames?.get(name)
      const known = published.has(name) || renamed !== undefined
      if (!known) {
        // 原作用域下带 workspace: 协议却不在发布集合（private / 不在 packages/）→ 报 missing
        if (
          name.startsWith(`${INNATE_SCOPE}/`) &&
          typeof range === "string" &&
          range.startsWith("workspace:") &&
          !missing.includes(name)
        ) {
          missing.push(name)
        }
        continue
      }
      const target = renamed ?? name
      const version = published.get(target) ?? published.get(name)
      const needsRange =
        typeof range === "string" && range.startsWith("workspace:")
      if (needsRange && !version) {
        if (!missing.includes(name)) missing.push(name)
        continue
      }
      const toRange = needsRange
        ? range === "workspace:*"
          ? `^${version}`
          : range!.replace(/^workspace:/, "")
        : range!
      if (target === name && toRange === range) continue
      delete rewritten[name]
      rewritten[target] = toRange
      changes.push({ field, name, from: range, to: `${target}@${toRange}` })
    }
    next[field] = rewritten
  }
  return { next, changes, missing }
}

// ---------------------------------------------------------------------------
// 纯消费方模式：只从 registry 取版本，不碰本地基础仓（纯逻辑，可测）
// ---------------------------------------------------------------------------

/**
 * 消费方 package.json 里引用到的 @innate/* 包名（去重，保持出现顺序）。
 *
 * 纯消费方模式（`--refresh` / `--no-publish`）靠它知道"该去 registry 查哪些包"，
 * 不需要知道任何本地路径——消费方只该关心"我依赖哪些 @innate/* 包"。
 */
export function collectInnateDepNames(pkg: Record<string, unknown>): string[] {
  const out: string[] = []
  for (const field of DEP_FIELDS) {
    const deps = pkg[field]
    if (!deps || typeof deps !== "object") continue
    for (const name of Object.keys(deps as Record<string, string>)) {
      if (!name.startsWith(`${INNATE_SCOPE}/`)) continue
      if (!out.includes(name)) out.push(name)
    }
  }
  return out
}

/**
 * 把 @innate/* 依赖的范围刷新到 registry 上的最新版本（`^<version>`）。
 *
 * 只动 @innate/* 的条目；其它依赖、其它作用域一律不动。registry 上还没有的包
 * 进 missing（调用方决定是警告还是报错）。
 */
export function refreshInnateRanges(
  pkg: Record<string, unknown>,
  versions: Map<string, string>,
  renames?: Map<string, string>
): RewriteResult {
  const next = { ...pkg }
  const changes: WorkspaceDepRewrite[] = []
  const missing: string[] = []
  for (const field of DEP_FIELDS) {
    const deps = pkg[field]
    if (!deps || typeof deps !== "object") continue
    const rewritten: Record<string, string> = {
      ...(deps as Record<string, string>),
    }
    for (const [name, range] of Object.entries(
      deps as Record<string, string>
    )) {
      if (!name.startsWith(`${INNATE_SCOPE}/`)) continue
      const renamed = renames?.get(name)
      const target = renamed ?? name
      const version = versions.get(target) ?? versions.get(name)
      if (!version) {
        if (!missing.includes(name)) missing.push(name)
        continue
      }
      const toRange = `^${version}`
      if (target === name && toRange === range) continue
      delete rewritten[name]
      rewritten[target] = toRange
      changes.push({ field, name, from: range, to: `${target}@${toRange}` })
    }
    next[field] = rewritten
  }
  return { next, changes, missing }
}

// ---------------------------------------------------------------------------
// 消费方 devDependencies 里的打包 CLI（纯逻辑，可测）
// ---------------------------------------------------------------------------

/** install 之前消费方可能用过的、无 scope 的旧 CLI 包名。 */
export const LEGACY_CLI_PACKAGE_NAME = "innate-fe-cli"

/**
 * 确保消费方 devDependencies 里有私有源版的打包 CLI（`@innate/innate-fe-cli`，
 * `--publish-as` 时为改写后的名字），版本跟随发布。顺带清掉旧的无 scope 键。
 * 幂等：已是目标 range 时不改写（键序保持稳定）。
 */
export function ensureCliDevDependency(
  pkg: Record<string, unknown>,
  cliName: string,
  version: string
): { next: Record<string, unknown>; change?: string } {
  const range = `^${version}`
  const original =
    (pkg.devDependencies as Record<string, string> | undefined) ?? {}
  const hadLegacy = LEGACY_CLI_PACKAGE_NAME in original
  const dev = { ...original }
  delete dev[LEGACY_CLI_PACKAGE_NAME]
  if (dev[cliName] === range && !hadLegacy) {
    return { next: pkg }
  }
  dev[cliName] = range
  const sortedDev: Record<string, string> = {}
  for (const key of Object.keys(dev).sort()) sortedDev[key] = dev[key]!
  return {
    next: { ...pkg, devDependencies: sortedDev },
    change: hadLegacy
      ? `${LEGACY_CLI_PACKAGE_NAME} → ${cliName}@${range}`
      : `${cliName}@${range}`,
  }
}

// ---------------------------------------------------------------------------
// 命令入口
// ---------------------------------------------------------------------------

export interface InstallFlags {
  dir?: string
  dev: boolean
  publish: boolean
  /** 纯消费方模式：把所有 @innate/* 的范围刷到 registry 最新版本（不发布、不需要基础仓）。 */
  refresh: boolean
  bump?: string
  only?: string[]
  url?: string
  /** registry token（发布与远端源读元数据用）；缺省走环境变量。 */
  token?: string
  /** 发布身份（scope，如 @variableway），透传给 registry publish，并决定 .npmrc 作用域行。 */
  publishAs?: string
  dryRun: boolean
}

export function parseInstallArgs(args: string[]): InstallFlags {
  const flags: InstallFlags = {
    dev: false,
    publish: true,
    refresh: false,
    dryRun: false,
  }
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    switch (a) {
      case "--dev":
        flags.dev = true
        break
      case "--refresh":
        flags.refresh = true
        flags.publish = false
        break
      case "--no-publish":
        flags.publish = false
        break
      case "--dry-run":
        flags.dryRun = true
        break
      case "--dir":
        flags.dir = args[++i]
        break
      case "--url":
        flags.url = args[++i]?.replace(/\/+$/, "")
        break
      case "--token":
        flags.token = args[++i]
        break
      case "--bump":
        flags.bump = args[++i]
        break
      case "--publish-as":
        flags.publishAs = args[++i]
        if (!flags.publishAs?.startsWith("@")) {
          console.error("--publish-as 需要形如 @variableway 的 scope")
          process.exit(2)
        }
        break
      case "--only":
        flags.only = args[++i]!.split(",")
          .map((s) => s.trim())
          .filter(Boolean)
        break
      case "--help":
      case "-h":
        printInstallUsage()
        break
      default:
        if (!a.startsWith("--")) {
          console.error(`未知参数: ${a}`)
          printInstallUsage(2)
        }
    }
  }
  return flags
}

export function printInstallUsage(code = 0): never {
  console.log(`用法: innate-fe-cli install [flags]

在消费方项目目录一键接入私有 npm 源：发布基础仓 @innate/*（含打包 CLI 自己）
→ 写 .npmrc → 把 package.json 的 workspace: 改写为版本范围 → CLI 写进
devDependencies → pnpm install。装完后 CLI 来自 node_modules/.bin/innate-fe-cli，
不再引用本地基础仓源码路径。

  --dev            安装完成后拉起 pnpm dev
  --no-publish     跳过发布，直接用 registry 上已有版本（只做 .npmrc / 改写 / 安装，不需要基础仓）
  --refresh        纯消费方模式：把所有 @innate/* 的范围刷到 registry 上的最新版本
                   （不发布、不需要基础仓；包名取自消费方自己的 package.json）
  --bump patch     发布时给包升版本（改过基础仓源码后用；同版本号默认跳过）
  --only ui,...    只发布指定包（缺省全部可发布的 @innate/*）
  --url <url>      目标 registry（默认 http://127.0.0.1:4873；给了则视为远端私有库，不拉起本机 Verdaccio）
  --token <tok>    registry token（发布与远端源读元数据）；缺省读 NPM_TOKEN / NODE_AUTH_TOKEN / FE_REGISTRY_TOKEN
  --publish-as <scope>  发布身份（如 @variableway）：monorepo 包名不动，发布时改写为该
                    scope，消费方依赖名与 .npmrc 作用域行随之切换（GitHub Packages 的
                    scope=owner 限制下，@innate 组织不可用时用它）
  --dir <dir>      消费方目录（默认当前目录；子目录里跑会自动上溯到 pnpm workspace 根）
  --dry-run        只打印动作，不执行

基础仓定位优先级: --root <dir> > 环境变量 ${FE_ROOT_ENV} > 当前目录所在的基础仓
> CLI 自己所在的基础仓 > 消费方目录所在的基础仓 > 配置文件 ${FE_ROOT_CONFIG_BASENAME}
（消费方目录或 ~，内容 {"feRoot":"<基础仓路径>"}）> 自动发现（向上的
${FE_ROOT_SIBLING_SUBDIRS.join(" / ")}）

基础仓只在**发布**时需要：--refresh / --no-publish 是纯消费方模式，只读 registry，
不需要任何本地路径。

固定基础仓路径: innate-fe-cli fe-root set <dir>   # 写全局配置 ${globalFeRootConfigPath()}`)
  process.exit(code)
}

const SOURCE_LABEL: Record<FeRootSource, string> = {
  flag: "--root",
  env: `环境变量 ${FE_ROOT_ENV}`,
  cwd: "当前目录",
  self: "CLI 所在的基础仓",
  config: "配置文件",
  auto: "自动发现",
}

export async function runInstall(args: string[]): Promise<void> {
  const flags = parseInstallArgs(args.filter((a) => a !== "install"))
  const cwd = resolve(flags.dir ?? process.cwd())
  // 在子目录（如 domains/<id>）里跑时，.npmrc / package.json / pnpm install 都该落在
  // workspace 根，不是当前目录。
  const consumerDir = flags.dir ? cwd : resolveConsumerDir(cwd)
  if (consumerDir !== cwd) {
    console.log(
      `  消费方目录: ${consumerDir}（当前目录在 workspace 内，已上溯到根）`
    )
  }
  const pkgPath = join(consumerDir, "package.json")
  if (!existsSync(pkgPath)) {
    throw new Error(
      `当前目录不是 npm 项目（找不到 package.json）: ${consumerDir}`
    )
  }

  const regFlags: RegistryFlags = {
    port: DEFAULT_PORT,
    host: DEFAULT_HOST,
    only: flags.only,
    bump: flags.bump,
    dryRun: flags.dryRun,
    url: flags.url,
    token: flags.token,
    publishAs: flags.publishAs,
  }
  const url = targetUrl(regFlags)
  const npmrcScope = flags.publishAs ?? INNATE_SCOPE
  if (!regFlags.url) {
    console.log(
      `  本地私有源: ${url}（本地全局实例，状态目录 ${verdaccioDir()}）`
    )
  }

  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as Record<
    string,
    unknown
  >

  // 两种模式：
  // - 发布模式（默认）：要发包 → 需要基础仓；版本表来自基础仓 + registry 实际版本
  // - 纯消费方模式（--refresh / --no-publish）：不发布 → **不需要基础仓**；
  //   包名来自消费方自己的 package.json，版本直接查 registry
  const publishMode = flags.publish && !flags.refresh
  const published = new Map<string, string>()
  const renames = new Map<string, string>()
  const absent: string[] = []

  if (publishMode) {
    const fe = resolveFeRoot(consumerDir)
    console.log(
      `  innate-fe 基础仓: ${fe.root}（${SOURCE_LABEL[fe.source]}${fe.detail ? ` ${fe.detail}` : ""}）`
    )
    if (fe.source === "cwd" || fe.source === "self" || fe.source === "auto") {
      console.log(
        `  要固定这份路径（不带 --root 的命令也用它）：innate-fe-cli fe-root set ${fe.root}`
      )
    }
    await publishPackages(fe.root, regFlags)
    // 版本以 **registry 实际版本**为准（registry 上比本地新时按 registry 改写）
    const discovered = discoverRootPublishables(fe.root)
    for (const p of discovered) {
      const finalName =
        flags.publishAs && p.name.startsWith(`${INNATE_SCOPE}/`)
          ? `${flags.publishAs}${p.name.slice(INNATE_SCOPE.length)}`
          : p.name
      let version = p.version
      if (!flags.dryRun) {
        const onRegistry = await latestPublishedVersion(
          url,
          finalName,
          regFlags.token
        )
        if (onRegistry) {
          if (compareVersions(onRegistry, p.version) > 0) {
            console.warn(
              `  ⚠ ${finalName}：registry 上是 ${onRegistry}（本地 ${p.version}），按 registry 版本改写`
            )
          }
          version = onRegistry
        }
      }
      published.set(finalName, version)
      published.set(p.name, version)
      if (finalName !== p.name) renames.set(p.name, finalName)
    }
  } else {
    console.log(
      flags.refresh
        ? `  (--refresh) 纯消费方模式：把 @innate/* 依赖刷新到 ${url} 上的最新版本（不发布、不需要基础仓）`
        : `  (--no-publish) 跳过发布，使用 ${url} 上已有版本（不需要基础仓）`
    )
    // 包名来自消费方自己的 package.json + 打包 CLI 自己
    const names = [...collectInnateDepNames(pkg), CLI_PACKAGE_NAME]
    for (const name of names) {
      const finalName =
        flags.publishAs && name.startsWith(`${INNATE_SCOPE}/`)
          ? `${flags.publishAs}${name.slice(INNATE_SCOPE.length)}`
          : name
      const onRegistry = await latestPublishedVersion(
        url,
        finalName,
        regFlags.token
      )
      if (onRegistry) {
        published.set(finalName, onRegistry)
        published.set(name, onRegistry)
        if (finalName !== name) renames.set(name, finalName)
      } else {
        absent.push(finalName)
        if (finalName !== name) renames.set(name, finalName)
      }
    }
  }
  if (absent.length > 0) {
    console.warn(
      `  ⚠ registry ${url} 上还没有：${absent.join(", ")}（这些包装不到，范围保持原样）`
    )
  }

  // .npmrc：作用域路由到私有源；远端源补 token 占位行。--publish-as 时作用域行随之切换
  const npmrcPath = join(consumerDir, ".npmrc")
  const existing = existsSync(npmrcPath) ? readFileSync(npmrcPath, "utf8") : ""
  const merged = mergeNpmrc(
    existing,
    url,
    regFlags.url ? "NPM_TOKEN" : undefined,
    npmrcScope
  )
  console.log(
    `  写入 ${npmrcPath}:\n${merged
      .split("\n")
      .map((l) => `    ${l}`)
      .join("\n")}`
  )
  if (!flags.dryRun) writeFileSync(npmrcPath, merged, "utf8")

  // package.json 改写：
  // - 默认 / --no-publish：`workspace:` → 版本范围（已是普通范围的不动）
  // - --refresh：所有 @innate/* 的范围都刷到 registry 最新（`^<version>`）
  const rewritten = flags.refresh
    ? refreshInnateRanges(pkg, published, renames)
    : rewriteWorkspaceDeps(pkg, published, renames)
  const { next, changes, missing } = rewritten
  if (missing.length > 0 && !flags.refresh) {
    throw new Error(
      `以下依赖不可安装：${missing.join(", ")}（private、不在基础仓 packages/ 下，` +
        `或 --no-publish 时 registry 上还没有）。检查引用、给对应包去掉 private，或先发布一次`
    )
  }
  if (missing.length > 0 && flags.refresh) {
    console.warn(
      `  ⚠ registry 上还没有这些包，范围保持原样：${missing.join(", ")}`
    )
  }
  // 打包 CLI 也从私有源装进 devDependencies——消费方不再依赖本地基础仓检出
  const cliName = renames.get(CLI_PACKAGE_NAME) ?? CLI_PACKAGE_NAME
  const cliVersion = published.get(CLI_PACKAGE_NAME)
  if (cliVersion === undefined && !flags.dryRun) {
    throw new Error(
      `registry ${url} 上还没有 ${cliName}，装不到打包 CLI。` +
        `先在基础仓里跑一次 \`innate-fe-cli registry publish\`（把它发上去），再回来 install`
    )
  }
  const cli =
    cliVersion !== undefined
      ? ensureCliDevDependency(next, cliName, cliVersion)
      : { next, change: undefined }
  if (cli.change) {
    console.log(`  CLI: ${cli.change}（devDependencies，来自私有源）`)
  }
  const finalPkg = cli.next
  const changed = changes.length > 0 || cli.change !== undefined
  if (changes.length > 0) {
    for (const c of changes) {
      console.log(`  ${c.name}: ${c.from} → ${c.to}（${c.field}）`)
    }
  }
  if (!flags.dryRun && changed) {
    writeFileSync(pkgPath, `${JSON.stringify(finalPkg, null, 2)}\n`, "utf8")
  }
  if (!changed) {
    console.log(
      flags.refresh
        ? "  package.json 无需改写（@innate/* 的范围已是 registry 最新）"
        : "  package.json 无需改写（没有 @innate/* 的 workspace: 依赖）"
    )
  }

  if (flags.dryRun) {
    console.log("(dry-run) 到此为止，未执行安装")
    return
  }

  const pm = detectPm()
  const devCmd = pm === "pnpm" ? "pnpm dev" : "npm run dev"
  console.log(`\n  $ ${pm} install`)
  execSync(`${pm} install`, { cwd: consumerDir, stdio: "inherit" })
  console.log(`\n✔ 安装完成（registry ${url}）。启动：${devCmd}`)
  console.log(
    `  打包 CLI 已装为依赖：node_modules/.bin/innate-fe-cli（或 pnpm exec innate-fe-cli）`
  )
  if (flags.refresh) {
    console.log(`  之后跟进最新版本：innate-fe-cli install --refresh`)
  } else {
    console.log(`  基础仓源码更新后重装：innate-fe-cli install --bump patch`)
  }
  if (flags.dev) {
    console.log(`\n  $ ${devCmd}`)
    execSync(devCmd, { cwd: consumerDir, stdio: "inherit" })
  }
}
