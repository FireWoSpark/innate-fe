/**
 * @innate/web-domain — domain 插件与宿主之间的编译期契约。
 *
 * 一个 domain 通过 createWebDomain(id) 声明自己：
 *   - addRoute(outlet, factory)：把路由树挂到宿主的某个 outlet（布局由宿主注入）
 *   - addCapability(key, value)：向上层显式暴露能力（nav / homeTile / ...）
 *
 * 宿主通过 collectWebDomainRoutes 把所有 domain 的路由挂到 rootOutlets，
 * 通过 collectWebDomainCapabilities / collectNavItems 拉取能力。
 * 契约参考 cycle 的 webDomain builder；类型策略为「宽松路由 + 字面量 outlet +
 * 运行时防亡」（见 frondend/refine/tasks/T03-domain-contract.md）。
 */
import type { AnyRoute } from "@tanstack/react-router"

/** 宿主提供的挂载点。root 为隐式根 outlet，不在此列。 */
export const OUTLETS = {
  app: "app",
  admin: "admin",
} as const

export type Outlet = (typeof OUTLETS)[keyof typeof OUTLETS]

export function isOutlet(value: unknown): value is Outlet {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(OUTLETS, value)
  )
}

/** 路由工厂：接收宿主注入的 outlet 布局路由，返回挂接后的子路由。 */
export type DomainRouteFactory = (parent: AnyRoute) => AnyRoute

export interface DomainRouteSpec {
  readonly outlet: Outlet
  readonly factory: DomainRouteFactory
}

/** 导航能力：sidebar / header / 首页 tile 的统一数据源。 */
export interface NavCapability {
  label: string
  path: string
  /** lucide 图标名（宿主自行映射，避免 domain 强依赖图标库版本） */
  icon?: string
  order?: number
  /** 侧栏分组名；缺省由壳视为 default（不渲染组标题） */
  group?: string
}

/** 首页 tile 能力；group / order 缺省时继承同 domain 的导航配置。 */
export interface HomeTileCapability {
  title: string
  description: string
  path: string
  order?: number
  /** 首页分组名；缺省继承导航分组，再无导航配置时归入 default。 */
  group?: string
}

export interface WebDomain {
  readonly id: string
  readonly routes: readonly DomainRouteSpec[]
  readonly capabilities: Readonly<Record<string, unknown>>
  readonly enabled: boolean
}

export class WebDomainError extends Error {
  constructor(
    message: string,
    readonly domainId?: string
  ) {
    super(domainId ? `[${domainId}] ${message}` : message)
    this.name = "WebDomainError"
  }
}

const DOMAIN_ID_RE = /^[a-z][a-z0-9-]*$/

class WebDomainBuilder implements WebDomain {
  private constructor(
    readonly id: string,
    readonly routes: readonly DomainRouteSpec[],
    readonly capabilities: Readonly<Record<string, unknown>>,
    readonly enabled: boolean
  ) {}

  /** 内部构造入口；外部请使用 createWebDomain。 */
  static create(id: string): WebDomainBuilder {
    if (typeof id !== "string" || !DOMAIN_ID_RE.test(id)) {
      throw new WebDomainError(
        `domain id 必须匹配 /^[a-z][a-z0-9-]*$/（小写字母开头、连字符分隔），收到 "${String(id)}"`
      )
    }
    return new WebDomainBuilder(id, [], {}, true)
  }

  /** 不可变链式：每次返回新 builder，旧实例不受影响。 */
  addRoute(outlet: Outlet, factory: DomainRouteFactory): WebDomainBuilder {
    if (!isOutlet(outlet)) {
      throw new WebDomainError(
        `未知 outlet "${String(outlet)}"（可用：${Object.keys(OUTLETS).join(", ")}）`,
        this.id
      )
    }
    if (typeof factory !== "function") {
      throw new WebDomainError("addRoute 的 factory 必须是函数", this.id)
    }
    return new WebDomainBuilder(
      this.id,
      [...this.routes, { outlet, factory }],
      this.capabilities,
      this.enabled
    )
  }

  addCapability(key: string, value: unknown): WebDomainBuilder {
    if (!key || typeof key !== "string") {
      throw new WebDomainError(
        `capability key 必须是非空字符串，收到 "${String(key)}"`,
        this.id
      )
    }
    if (Object.prototype.hasOwnProperty.call(this.capabilities, key)) {
      throw new WebDomainError(`capability "${key}" 重复注册`, this.id)
    }
    return new WebDomainBuilder(
      this.id,
      this.routes,
      { ...this.capabilities, [key]: value },
      this.enabled
    )
  }

  /** 声明式禁用：宿主也可用 feature flag 覆盖。 */
  disabled(): WebDomainBuilder {
    return new WebDomainBuilder(this.id, this.routes, this.capabilities, false)
  }

  build(): WebDomain {
    return Object.freeze({
      id: this.id,
      routes: Object.freeze([...this.routes]),
      capabilities: Object.freeze({ ...this.capabilities }),
      enabled: this.enabled,
    }) as WebDomain
  }
}

export function createWebDomain(id: string): WebDomainBuilder {
  return WebDomainBuilder.create(id)
}

// ---------------------------------------------------------------------------
// 宿主侧收集
// ---------------------------------------------------------------------------

export interface OutletRouteAttachment {
  readonly domainId: string
  readonly outlet: Outlet
  readonly route: AnyRoute
}

export interface CollectOptions {
  /** 宿主提供但被禁用的 outlet：domain 仍使用时直接抛错，防止路由悄悄丢失。 */
  readonly disabledOutlets?: readonly Outlet[]
}

/**
 * 把所有启用 domain 的路由工厂挂到宿主 outlet 布局路由上。
 * 防亡：重复 domain id / 未知 outlet / 禁用 outlet / 同 outlet 下重复路由 id。
 */
export function collectWebDomainRoutes(
  domains: readonly WebDomain[],
  rootOutlets: Readonly<Partial<Record<Outlet, AnyRoute>>>,
  options: CollectOptions = {}
): OutletRouteAttachment[] {
  const seenDomainIds = new Set<string>()
  const attachments: OutletRouteAttachment[] = []

  for (const domain of domains) {
    if (seenDomainIds.has(domain.id)) {
      throw new WebDomainError("重复的 domain id", domain.id)
    }
    seenDomainIds.add(domain.id)

    if (!domain.enabled) continue

    for (const spec of domain.routes) {
      if (!isOutlet(spec.outlet) || !(spec.outlet in rootOutlets)) {
        throw new WebDomainError(
          `路由挂载到未知 outlet "${String(spec.outlet)}"（rootOutlets 提供：${Object.keys(rootOutlets).join(", ") || "无"}）`,
          domain.id
        )
      }
      if (options.disabledOutlets?.includes(spec.outlet)) {
        throw new WebDomainError(
          `outlet "${spec.outlet}" 已被宿主禁用，但 domain 仍在使用`,
          domain.id
        )
      }
      const parent = rootOutlets[spec.outlet]!
      attachments.push({
        domainId: domain.id,
        outlet: spec.outlet,
        route: spec.factory(parent),
      })
    }
  }

  const seenRouteKeys = new Set<string>()
  for (const attachment of attachments) {
    // TanStack 在组树前 route.id 经常是 undefined；用 options.path / options.id 才是声明值。
    const opts = attachment.route.options as { id?: string; path?: string }
    const routeId = opts.path ?? opts.id ?? attachment.domainId
    const key = `${attachment.outlet}::${routeId}`
    if (seenRouteKeys.has(key)) {
      throw new WebDomainError(
        `路由 id "${routeId}" 在 outlet "${attachment.outlet}" 下重复`,
        attachment.domainId
      )
    }
    seenRouteKeys.add(key)
  }

  return attachments
}

export interface DomainCapabilityEntry<T = unknown> {
  readonly domainId: string
  readonly value: T
}

/** 按 key 拉取所有启用 domain 的能力（显式协商，宿主不猜插件）。 */
export function collectWebDomainCapabilities<T = unknown>(
  domains: readonly WebDomain[],
  key: string
): DomainCapabilityEntry<T>[] {
  return domains
    .filter(
      (domain) =>
        domain.enabled &&
        Object.prototype.hasOwnProperty.call(domain.capabilities, key)
    )
    .map((domain) => ({
      domainId: domain.id,
      value: domain.capabilities[key] as T,
    }))
}

export interface DomainNavItem extends NavCapability {
  readonly domainId: string
}

function isNavCapability(value: unknown): value is NavCapability {
  if (typeof value !== "object" || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.label === "string" && typeof v.path === "string"
}

/** 收集 nav / navItems 能力并排序（order 升序，同序按 label）。 */
export function collectNavItems(
  domains: readonly WebDomain[]
): DomainNavItem[] {
  const items: DomainNavItem[] = []
  for (const domain of domains) {
    if (!domain.enabled) continue
    const navItems = domain.capabilities["navItems"]
    if (Array.isArray(navItems) && navItems.length > 0) {
      for (const value of navItems) {
        if (!isNavCapability(value)) {
          throw new WebDomainError(
            `navItems 项形状错误（需要 { label, path }）`,
            domain.id
          )
        }
        items.push({ domainId: domain.id, ...value })
      }
      continue
    }
    if (Object.prototype.hasOwnProperty.call(domain.capabilities, "nav")) {
      const value = domain.capabilities["nav"]
      if (!isNavCapability(value)) {
        throw new WebDomainError(
          `nav capability 形状错误（需要 { label, path }）`,
          domain.id
        )
      }
      items.push({ domainId: domain.id, ...value })
    }
  }
  return items.sort(
    (a, b) =>
      (a.order ?? 100) - (b.order ?? 100) || a.label.localeCompare(b.label)
  )
}

export function getEnabledDomains(domains: readonly WebDomain[]): WebDomain[] {
  return domains.filter((domain) => domain.enabled)
}

export * from "./standalone"
