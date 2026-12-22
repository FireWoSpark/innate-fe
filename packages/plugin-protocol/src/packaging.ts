/**
 * innate.web-plugin.packaging.v1 — 选包登记（对象形态，无 YAML / 无 IO）。
 * 事实源：packages/plugin-protocol/src/packaging.ts（协议校验的事实源）
 *
 * CLI 负责读文件 / 解析 YAML，再调用本模块校验。
 */
import { PLUGIN_ID_RE } from "./plugin"
import { isRecord } from "./util"

export const PACKAGING_PROTOCOL = "innate.web-plugin.packaging.v1" as const
/** 内置 profile：扫描打包面全部合法 domain + 全部已知 iframe。 */
export const ALL_PROFILE = "all" as const
/** 缺省宿主壳目录（相对 repo root）。 */
export const DEFAULT_SHELL_DIR = "shells/webshell" as const

export interface DomainSelect {
  readonly id: string
  readonly from?: string
  /**
   * 打包前在 from 源目录执行的构建命令（如 `pnpm build`）。
   * 缺省不执行任何构建——domain 源码直接进壳，由壳的构建器消费。
   */
  readonly buildCommand?: string
}

export interface IframeSelect {
  readonly id: string
  /**
   * iframe 插件所在目录（相对 repo root 或绝对路径）。
   * 缺省时从默认扫描根（apps/、fixtures/）查找同名目录的 plugin.json。
   * 与 domain 的 from 语义一致。
   */
  readonly from?: string
  /**
   * prepare 用的构建命令，覆盖该插件 package.json 的 `scripts.build`
   * （默认是 `pnpm --filter <包名> build`）。命令在插件目录执行。
   */
  readonly buildCommand?: string
}

export interface PackagingProfile {
  readonly domains: readonly DomainSelect[]
  readonly iframes: readonly IframeSelect[]
  /** 覆盖登记文件顶层 `shell`。 */
  readonly shell?: string
}

export interface PackagingRegistryFile {
  readonly protocol: typeof PACKAGING_PROTOCOL
  readonly version: 1
  readonly defaultProfile: string
  /** 宿主壳目录，相对 repo root；缺省 {@link DEFAULT_SHELL_DIR}。 */
  readonly shell?: string
  readonly profiles: Readonly<Record<string, PackagingProfile>>
}

export function isAllProfile(name: string): boolean {
  return name === ALL_PROFILE
}

export function emptyPackagingProfile(): PackagingProfile {
  return { domains: [], iframes: [] }
}

export function availableProfileNames(
  registry: PackagingRegistryFile
): string[] {
  const names = new Set([...Object.keys(registry.profiles), ALL_PROFILE])
  return [...names]
}

/** yaml 登记的 profile，或内置 `all`（yaml 未写也可）。 */
export function lookupProfile(
  registry: PackagingRegistryFile,
  profileName: string
): PackagingProfile {
  const listed = registry.profiles[profileName]
  if (listed) return listed
  if (isAllProfile(profileName)) return emptyPackagingProfile()
  throw new Error(
    `未知 profile "${profileName}"（可用：${availableProfileNames(registry).join(", ")}）`
  )
}

/**
 * 解析 shell 相对路径。
 * 优先级：profile.shell > 顶层 shell > {@link DEFAULT_SHELL_DIR}。
 */
export function resolveShellDir(
  registry: PackagingRegistryFile,
  profile: PackagingProfile
): string {
  const shell = profile.shell ?? registry.shell ?? DEFAULT_SHELL_DIR
  if (typeof shell !== "string" || shell.trim() === "") {
    throw new Error(`shell 必须是非空相对路径，收到 ${String(shell)}`)
  }
  return shell.replace(/\\/g, "/").replace(/\/+$/, "")
}

function assertPluginId(id: string, label: string): void {
  if (!PLUGIN_ID_RE.test(id)) {
    throw new Error(`${label} id 必须匹配 ${PLUGIN_ID_RE}，收到 "${id}"`)
  }
}

function normalizeSelectExtras(item: Record<string, unknown>): {
  buildCommand?: string
} {
  const buildCommand =
    typeof item.buildCommand === "string" && item.buildCommand.trim() !== ""
      ? item.buildCommand
      : undefined
  return buildCommand ? { buildCommand } : {}
}

function normalizeDomains(profile: string, value: unknown): DomainSelect[] {
  if (value == null) return []
  if (!Array.isArray(value)) {
    throw new Error(`profile "${profile}" domains 必须是数组`)
  }
  return value.map((item, i) => {
    if (typeof item === "string") {
      assertPluginId(item, `${profile}.domains[${i}]`)
      return { id: item }
    }
    if (!isRecord(item)) {
      throw new Error(
        `profile "${profile}" domains[${i}] 必须是对象或 id 字符串`
      )
    }
    const id = typeof item.id === "string" ? item.id : ""
    assertPluginId(id, `${profile}.domains[${i}]`)
    const from =
      typeof item.from === "string" && item.from ? item.from : undefined
    return { id, ...(from ? { from } : {}), ...normalizeSelectExtras(item) }
  })
}

function normalizeIframes(profile: string, value: unknown): IframeSelect[] {
  if (value == null) return []
  if (!Array.isArray(value)) {
    throw new Error(`profile "${profile}" iframes 必须是数组`)
  }
  return value.map((item, i) => {
    if (typeof item === "string") {
      assertPluginId(item, `${profile}.iframes[${i}]`)
      return { id: item }
    }
    if (!isRecord(item)) {
      throw new Error(
        `profile "${profile}" iframes[${i}] 必须是对象或 id 字符串`
      )
    }
    const id = typeof item.id === "string" ? item.id : ""
    assertPluginId(id, `${profile}.iframes[${i}]`)
    const from =
      typeof item.from === "string" && item.from ? item.from : undefined
    return { id, ...(from ? { from } : {}), ...normalizeSelectExtras(item) }
  })
}

function normalizeProfile(name: string, value: unknown): PackagingProfile {
  if (!isRecord(value)) {
    throw new Error(`profile "${name}" 必须是对象`)
  }
  const shell =
    value.shell === undefined
      ? undefined
      : (() => {
          if (typeof value.shell !== "string" || value.shell.trim() === "") {
            throw new Error(`profile "${name}" shell 必须是非空字符串`)
          }
          return value.shell.replace(/\\/g, "/").replace(/\/+$/, "")
        })()
  return {
    domains: normalizeDomains(name, value.domains),
    iframes: normalizeIframes(name, value.iframes),
    ...(shell !== undefined ? { shell } : {}),
  }
}

/**
 * 解析并校验已反序列化的 `plugins.registry.yaml` 对象。
 * （YAML 文本解析由 CLI / 调用方完成。）
 */
export function parsePackagingRegistry(
  raw: unknown,
  ctx = "plugins.registry.yaml"
): PackagingRegistryFile {
  if (!isRecord(raw)) throw new Error(`${ctx}: 根必须是对象`)
  if (raw.protocol !== PACKAGING_PROTOCOL) {
    throw new Error(
      `${ctx}: protocol 必须是 ${PACKAGING_PROTOCOL}，收到 ${String(raw.protocol)}`
    )
  }
  if (raw.version !== 1) {
    throw new Error(`${ctx}: version 必须是 1，收到 ${String(raw.version)}`)
  }
  const defaultProfile =
    typeof raw.defaultProfile === "string" && raw.defaultProfile
      ? raw.defaultProfile
      : "empty"
  if (!isRecord(raw.profiles)) {
    throw new Error(`${ctx}: 缺少 profiles`)
  }
  const profiles: Record<string, PackagingProfile> = {}
  for (const [name, value] of Object.entries(raw.profiles)) {
    profiles[name] = normalizeProfile(name, value)
  }
  if (!(defaultProfile in profiles)) {
    throw new Error(
      `${ctx}: defaultProfile "${defaultProfile}" 不在 profiles 中`
    )
  }
  const shell =
    raw.shell === undefined
      ? undefined
      : (() => {
          if (typeof raw.shell !== "string" || raw.shell.trim() === "") {
            throw new Error(`${ctx}: shell 必须是非空字符串`)
          }
          return raw.shell.replace(/\\/g, "/").replace(/\/+$/, "")
        })()
  return {
    protocol: PACKAGING_PROTOCOL,
    version: 1,
    defaultProfile,
    profiles,
    ...(shell !== undefined ? { shell } : {}),
  }
}
