/**
 * innate.plugin.v1 — 插件自描述协议。
 * 事实源：packages/plugin-protocol/src/plugin.ts（协议事实源）
 */
import { asString, isRecord } from "./util"

export const PLUGIN_PROTOCOL = "innate.plugin.v1" as const
/** 运行期 iframe 信封协议（壳侧 postMessage）。 */
export const WEB_PLUGIN_PROTOCOL = "innate.web-plugin.v1" as const

export const PLUGIN_MESSAGE_SOURCE = "innate-plugin" as const
export const SHELL_MESSAGE_SOURCE = "innate-shell" as const
export const SHELL_ACK_CHANNEL = "shell:ack" as const
export const SHELL_HELLO_CHANNEL = "shell:hello" as const

export type PluginKind = "domain" | "iframe"

export const PLUGIN_ID_RE = /^[a-z][a-z0-9-]*$/

/** 缺省侧栏分组名；该组不渲染组标题。 */
export const DEFAULT_NAV_GROUP = "default" as const

export interface PluginNavUi {
  readonly label: string
  readonly path?: string
  readonly icon?: string
  readonly order?: number
  /** 侧栏分组；缺省视为 {@link DEFAULT_NAV_GROUP}。 */
  readonly group?: string
}

export interface PluginHomeTileUi {
  readonly title: string
  readonly description: string
  readonly path: string
}

export interface PluginUi {
  readonly nav?: PluginNavUi
  /** 多入口；存在且非空时优先于 `nav`。 */
  readonly navItems?: readonly PluginNavUi[]
  readonly homeTile?: PluginHomeTileUi
}

interface PluginManifestBase {
  readonly protocol: typeof PLUGIN_PROTOCOL
  readonly id: string
  readonly kind: PluginKind
  readonly category: string
  readonly version: string
  readonly name?: string
  readonly ui?: PluginUi
}

export interface DomainPluginManifest extends PluginManifestBase {
  readonly kind: "domain"
  readonly entry: string
  readonly styles?: string
  readonly order?: number
}

export interface IframePluginManifestJson extends PluginManifestBase {
  readonly kind: "iframe"
  readonly runtime: "iframe"
  readonly iframeSrc: string
  readonly origins: readonly string[]
}

export type PluginManifest = DomainPluginManifest | IframePluginManifestJson

/**
 * 壳运行期 iframe 清单（innate.web-plugin.v1）。
 * 由 plugin.json（kind=iframe）经 toIframeRuntimeManifest 生成进 plugins.gen.ts。
 */
export interface IframeRuntimeManifest {
  readonly protocol: typeof WEB_PLUGIN_PROTOCOL
  readonly id: string
  readonly name: string
  readonly runtime: "iframe"
  readonly iframeSrc: string
  readonly origins: readonly string[]
  readonly nav?: {
    readonly label: string
    readonly icon?: string
    readonly order?: number
    readonly group?: string
  }
}

function parseNavItem(
  raw: Record<string, unknown>,
  field: string,
  ctx: string
): PluginNavUi {
  const group =
    raw.group === undefined
      ? undefined
      : asString(raw.group, `${field}.group`, ctx)
  return {
    label: asString(raw.label, `${field}.label`, ctx),
    ...(typeof raw.path === "string"
      ? { path: asString(raw.path, `${field}.path`, ctx) }
      : {}),
    ...(typeof raw.icon === "string"
      ? { icon: asString(raw.icon, `${field}.icon`, ctx) }
      : {}),
    ...(typeof raw.order === "number" ? { order: raw.order } : {}),
    ...(group !== undefined ? { group } : {}),
  }
}

function parseUi(raw: unknown, ctx: string): PluginUi | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw)) throw new Error(`${ctx}: "ui" 必须是对象`)
  let nav: PluginNavUi | undefined
  let navItems: PluginNavUi[] | undefined
  let homeTile: PluginHomeTileUi | undefined

  if (raw.nav !== undefined) {
    if (!isRecord(raw.nav)) throw new Error(`${ctx}: "ui.nav" 必须是对象`)
    nav = parseNavItem(raw.nav, "ui.nav", ctx)
  }

  if (raw.navItems !== undefined) {
    if (!Array.isArray(raw.navItems)) {
      throw new Error(`${ctx}: "ui.navItems" 必须是数组`)
    }
    navItems = raw.navItems.map((item, i) => {
      if (!isRecord(item)) {
        throw new Error(`${ctx}: "ui.navItems[${i}]" 必须是对象`)
      }
      return parseNavItem(item, `ui.navItems[${i}]`, ctx)
    })
  }

  if (raw.homeTile !== undefined) {
    if (!isRecord(raw.homeTile))
      throw new Error(`${ctx}: "ui.homeTile" 必须是对象`)
    homeTile = {
      title: asString(raw.homeTile.title, "ui.homeTile.title", ctx),
      description: asString(
        raw.homeTile.description,
        "ui.homeTile.description",
        ctx
      ),
      path: asString(raw.homeTile.path, "ui.homeTile.path", ctx),
    }
  }

  if (!nav && !(navItems && navItems.length > 0) && !homeTile) return undefined
  return {
    ...(nav ? { nav } : {}),
    ...(navItems && navItems.length > 0 ? { navItems } : {}),
    ...(homeTile ? { homeTile } : {}),
  }
}

/** 侧栏有效入口：`navItems` 优先，否则 `nav` 单元素，否则 `[]`。 */
export function resolveNavItems(
  ui: PluginUi | undefined
): readonly PluginNavUi[] {
  if (!ui) return []
  if (ui.navItems && ui.navItems.length > 0) return ui.navItems
  if (ui.nav) return [ui.nav]
  return []
}

/** 规范化分组名（缺省 / 空串 → default）。 */
export function normalizeNavGroup(group: string | undefined): string {
  if (group === undefined || group.trim() === "") return DEFAULT_NAV_GROUP
  return group
}

/** 校验相对 iframeSrc 必须声明 origins 含 "self"。 */
export function validateIframeOrigins(
  iframeSrc: string,
  origins: readonly string[],
  ctx: string
): void {
  if (iframeSrc.startsWith("/")) {
    if (!origins.includes("self")) {
      throw new Error(`${ctx}: 相对路径 iframeSrc 需要在 origins 中声明 "self"`)
    }
    return
  }
  let srcOrigin: string
  try {
    srcOrigin = new URL(iframeSrc).origin
  } catch {
    throw new Error(`${ctx}: iframeSrc 不是合法 URL: ${iframeSrc}`)
  }
  const allowed = origins.filter((o) => o !== "self")
  if (!allowed.includes(srcOrigin)) {
    throw new Error(
      `${ctx}: iframeSrc 的 origin (${srcOrigin}) 不在 origins 白名单内`
    )
  }
}

/**
 * 解析并校验 plugin.json / 等价对象。
 * @param ctx 插件目录或文件路径，用于错误信息
 */
export function parsePluginManifest(
  raw: unknown,
  ctx = "plugin.json"
): PluginManifest {
  if (!isRecord(raw)) throw new Error(`${ctx}: 根必须是对象`)
  if (raw.protocol !== PLUGIN_PROTOCOL) {
    throw new Error(
      `${ctx}: protocol 必须是 "${PLUGIN_PROTOCOL}"，收到 ${String(raw.protocol)}`
    )
  }
  const id = asString(raw.id, "id", ctx)
  if (!PLUGIN_ID_RE.test(id)) {
    throw new Error(`${ctx}: id 必须匹配 ${PLUGIN_ID_RE}: "${id}"`)
  }
  const kind = asString(raw.kind, "kind", ctx)
  if (kind !== "domain" && kind !== "iframe") {
    throw new Error(`${ctx}: kind 必须是 "domain" | "iframe"`)
  }
  const category = asString(raw.category, "category", ctx)
  const version = asString(raw.version, "version", ctx)
  const name =
    raw.name === undefined ? undefined : asString(raw.name, "name", ctx)
  const ui = parseUi(raw.ui, ctx)

  if (kind === "domain") {
    const entry =
      raw.entry === undefined
        ? "src/index.ts"
        : asString(raw.entry, "entry", ctx)
    const styles =
      raw.styles === undefined ? undefined : asString(raw.styles, "styles", ctx)
    const order =
      raw.order === undefined
        ? undefined
        : (() => {
            if (typeof raw.order !== "number")
              throw new Error(`${ctx}: "order" 必须是数字`)
            return raw.order
          })()
    return {
      protocol: PLUGIN_PROTOCOL,
      id,
      kind: "domain",
      category,
      version,
      name,
      entry,
      styles,
      order,
      ui,
    }
  }

  if (raw.runtime !== "iframe") {
    throw new Error(`${ctx}: kind=iframe 时 runtime 必须是 "iframe"`)
  }
  const iframeSrc = asString(raw.iframeSrc, "iframeSrc", ctx)
  if (!Array.isArray(raw.origins) || raw.origins.length === 0) {
    throw new Error(`${ctx}: origins 必须是非空字符串数组`)
  }
  if (!raw.origins.every((o) => typeof o === "string")) {
    throw new Error(`${ctx}: origins 每一项必须是字符串`)
  }
  const origins = raw.origins as string[]
  validateIframeOrigins(iframeSrc, origins, ctx)

  return {
    protocol: PLUGIN_PROTOCOL,
    id,
    kind: "iframe",
    category,
    version,
    name,
    runtime: "iframe",
    iframeSrc,
    origins,
    ui,
  }
}

export function isPluginManifest(raw: unknown): raw is PluginManifest {
  try {
    parsePluginManifest(raw)
    return true
  } catch {
    return false
  }
}

/** plugin.json (kind=iframe) → 壳运行期 innate.web-plugin.v1 清单。 */
export function toIframeRuntimeManifest(
  m: IframePluginManifestJson
): IframeRuntimeManifest {
  const items = resolveNavItems(m.ui)
  const primary = items[0]
  return {
    protocol: WEB_PLUGIN_PROTOCOL,
    id: m.id,
    name: m.name ?? m.id,
    runtime: "iframe",
    iframeSrc: m.iframeSrc,
    origins: m.origins,
    nav: primary
      ? {
          label: primary.label,
          icon: primary.icon,
          order: primary.order,
          ...(primary.group !== undefined ? { group: primary.group } : {}),
        }
      : undefined,
  }
}

export function isIframeRuntimeManifest(
  value: unknown
): value is IframeRuntimeManifest {
  if (!isRecord(value)) return false
  return (
    value.protocol === WEB_PLUGIN_PROTOCOL &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    value.runtime === "iframe" &&
    typeof value.iframeSrc === "string" &&
    Array.isArray(value.origins) &&
    value.origins.every((o) => typeof o === "string")
  )
}

/** 运行期白名单校验（相对路径需 self）。返回错误文案列表。 */
export function validateIframeRuntimeManifest(
  manifest: IframeRuntimeManifest
): string[] {
  try {
    validateIframeOrigins(
      manifest.iframeSrc,
      manifest.origins,
      `[${manifest.id}]`
    )
    return []
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)]
  }
}
