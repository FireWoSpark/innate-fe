/**
 * 侧栏分组纯函数（壳与工具共用）。
 * 事实源：packages/plugin-protocol/src/plugin.ts（协议事实源）
 */
import { DEFAULT_NAV_GROUP, normalizeNavGroup } from "./plugin"

export interface NavGroupable {
  readonly label: string
  readonly order?: number
  readonly group?: string
}

export interface NavGroup<T extends NavGroupable = NavGroupable> {
  readonly name: string
  readonly items: readonly T[]
}

function compareNavItems(a: NavGroupable, b: NavGroupable): number {
  const ao = a.order ?? Number.POSITIVE_INFINITY
  const bo = b.order ?? Number.POSITIVE_INFINITY
  if (ao !== bo) return ao - bo
  return a.label.localeCompare(b.label)
}

/**
 * 按 `group` 分组：组内按 order → label；组间按首次出现顺序。
 * `default`（或缺省）组保留在结果中，壳侧可不渲染其标题。
 */
export function groupNavItems<T extends NavGroupable>(
  items: readonly T[]
): NavGroup<T>[] {
  const order: string[] = []
  const buckets = new Map<string, T[]>()

  for (const item of items) {
    const name = normalizeNavGroup(item.group)
    if (!buckets.has(name)) {
      buckets.set(name, [])
      order.push(name)
    }
    buckets.get(name)!.push(item)
  }

  return order.map((name) => ({
    name,
    items: [...(buckets.get(name) ?? [])].sort(compareNavItems),
  }))
}

export function isDefaultNavGroup(name: string): boolean {
  return normalizeNavGroup(name) === DEFAULT_NAV_GROUP
}
