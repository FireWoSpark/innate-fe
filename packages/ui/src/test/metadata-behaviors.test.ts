import { readFileSync, readdirSync, existsSync } from "node:fs"
import { resolve, join } from "node:path"
import { describe, expect, it } from "vitest"
import { behaviorCatalog, behaviorNames } from "../behavior-meta"

/**
 * metadata.json 与源码 data-slot 一致性 + behaviors 完整性门禁。
 * - 每个组件的 dataSlots[] 必须在对应 .tsx 源里出现
 * - 有 data-slot 的源文件，metadata 不得漏声明主 slot（源 ⊆ 允许；metadata ⊆ 源 必须）
 * - 除 utility/hook 外，components[] 应带 behaviors（可为空数组表示无交互行为）
 */

interface BehaviorMeta {
  name: string
  description: string
  source: string
  keys?: string[]
  dataAttrs?: string[]
}

interface ComponentMeta {
  id: string
  name: string
  intent: string
  description: string
  dataSlots: string[]
  variants: Record<string, string[]>
  requires: string[]
  behaviors?: BehaviorMeta[]
  agentActions?: string[]
}

interface Metadata {
  package: string
  layer: string
  components: ComponentMeta[]
}

const uiRoot = resolve(__dirname, "../..")
const meta = JSON.parse(
  readFileSync(join(uiRoot, "src/metadata.json"), "utf8")
) as Metadata

/** id → 源文件相对路径（非常规布局的特例） */
const sourceOverrides: Record<string, string> = {
  "theme-provider": "src/themes/theme-provider.tsx",
  "theme-selector": "src/themes/theme-selector.tsx",
  "use-mobile": "src/hooks/use-mobile.ts",
  highlighter: "src/lib/highlighter.ts",
  cn: "src/lib/utils.ts",
}

/** 无 DOM slot 的纯工具/Provider：跳过 data-slot 校验 */
const skipDataSlot = new Set([
  "cn",
  "use-mobile",
  "highlighter",
  "theme-provider",
  "direction",
  "locale-provider",
])

function sourcePathFor(id: string): string | null {
  const rel = sourceOverrides[id] ?? `src/components/ui/${id}.tsx`
  const abs = join(uiRoot, rel)
  return existsSync(abs) ? abs : null
}

function dataSlotsInSource(source: string): string[] {
  const found = new Set<string>()
  for (const m of source.matchAll(/data-slot=["']([^"']+)["']/g)) {
    found.add(m[1])
  }
  // useRender 组件（Base UI 风格）的根 slot 写在 state 里而非字面量
  // data-slot 属性，如 badge.tsx / item.tsx 的 `state: { slot: "badge" }`
  for (const m of source.matchAll(/\bslot:\s*["']([^"']+)["']/g)) {
    found.add(m[1])
  }
  return [...found]
}

describe("metadata ↔ source data-slot", () => {
  it("has no duplicate component ids", () => {
    const ids = meta.components.map((c) => c.id)
    const dups = ids.filter((id, i) => ids.indexOf(id) !== i)
    expect(dups).toEqual([])
  })

  it("every metadata dataSlot exists in the component source", () => {
    const failures: string[] = []
    for (const c of meta.components) {
      if (skipDataSlot.has(c.id)) continue
      const src = sourcePathFor(c.id)
      if (!src) {
        failures.push(`${c.id}: source file missing`)
        continue
      }
      const text = readFileSync(src, "utf8")
      const slots = new Set(dataSlotsInSource(text))
      for (const declared of c.dataSlots) {
        if (!slots.has(declared)) {
          failures.push(
            `${c.id}: metadata data-slot "${declared}" not found in source (have: ${[...slots].join(", ") || "none"})`
          )
        }
      }
    }
    expect(failures).toEqual([])
  })

  it("source data-slots are declared in metadata (when metadata lists any)", () => {
    const failures: string[] = []
    for (const c of meta.components) {
      if (skipDataSlot.has(c.id)) continue
      if (c.dataSlots.length === 0) continue
      const src = sourcePathFor(c.id)
      if (!src) continue
      const text = readFileSync(src, "utf8")
      const inSource = dataSlotsInSource(text)
      const declared = new Set(c.dataSlots)
      // 只要求：源里带组件前缀的主 slot 都在 metadata——子 part 可省略
      // 这里校验反向：metadata 列出的必须在源（上一条）；本条校验源中 id 前缀 slot 至少被覆盖一个
      const prefixed = inSource.filter(
        (s) => s === c.id || s.startsWith(`${c.id}-`)
      )
      if (prefixed.length > 0) {
        const covered = prefixed.some((s) => declared.has(s))
        if (!covered) {
          failures.push(
            `${c.id}: source has slots [${prefixed.join(", ")}] but metadata dataSlots=[${c.dataSlots.join(", ")}] shares none`
          )
        }
      }
    }
    expect(failures).toEqual([])
  })
})

describe("metadata behaviors completeness", () => {
  it("every component has a behaviors array", () => {
    const missing = meta.components
      .filter((c) => !Array.isArray(c.behaviors))
      .map((c) => c.id)
    expect(missing).toEqual([])
  })

  it("interactive intents declare at least one behavior or are pure display", () => {
    // 允许空：alert/empty/skeleton 等反馈件可无键盘行为；只拦「应有交互却完全没写」的高频类
    const mustHave = new Set([
      "dialog",
      "alert-dialog",
      "select",
      "combobox",
      "dropdown-menu",
      "context-menu",
      "menubar",
      "tabs",
      "sidebar",
      "popover",
      "tooltip",
      "sheet",
      "drawer",
    ])
    const failures = meta.components
      .filter((c) => mustHave.has(c.id) && (c.behaviors?.length ?? 0) === 0)
      .map((c) => c.id)
    expect(failures).toEqual([])
  })

  it("behavior entries have name/description/source", () => {
    const failures: string[] = []
    for (const c of meta.components) {
      for (const b of c.behaviors ?? []) {
        if (!b.name || !b.description || !b.source) {
          failures.push(`${c.id}: incomplete behavior ${JSON.stringify(b)}`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  it("source field is base-ui | innate | native", () => {
    const allowed = new Set(["base-ui", "innate", "native"])
    const failures: string[] = []
    for (const c of meta.components) {
      for (const b of c.behaviors ?? []) {
        if (!allowed.has(b.source)) {
          failures.push(`${c.id}.${b.name}: bad source ${b.source}`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  // B2：行为名必须落在 behaviorCatalog，禁止同义词漂移
  it("behavior names all exist in behaviorCatalog", () => {
    const failures: string[] = []
    for (const c of meta.components) {
      for (const b of c.behaviors ?? []) {
        if (!behaviorNames.has(b.name)) {
          failures.push(
            `${c.id}: unknown behavior "${b.name}" (catalog: ${[...behaviorNames].join(", ")})`
          )
        }
      }
    }
    expect(failures).toEqual([])
  })

  it("behavior source matches catalog when name is in catalog", () => {
    const byName = new Map<string, BehaviorMeta>(
      Object.values(behaviorCatalog).map((b) => [
        b.name as string,
        b as BehaviorMeta,
      ])
    )
    const failures: string[] = []
    for (const c of meta.components) {
      for (const b of c.behaviors ?? []) {
        const cat = byName.get(b.name)
        if (cat && cat.source !== b.source) {
          failures.push(
            `${c.id}.${b.name}: source "${b.source}" != catalog "${cat.source}"`
          )
        }
      }
    }
    expect(failures).toEqual([])
  })
})

describe("metadata agentActions (B1)", () => {
  it("agentActions are non-empty kebab/camel action strings", () => {
    const failures: string[] = []
    for (const c of meta.components) {
      for (const a of c.agentActions ?? []) {
        if (!/^[a-z][a-zA-Z0-9]*$/.test(a)) {
          failures.push(`${c.id}: bad action name "${a}"`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  it("components with agentActions declare behaviors or are form/shell", () => {
    // 有 tool 的组件应能描述其行为面；form 可仅 submit/reset
    const failures: string[] = []
    for (const c of meta.components) {
      if (!c.agentActions?.length) continue
      if ((c.behaviors?.length ?? 0) === 0 && c.intent !== "form") {
        failures.push(
          `${c.id}: has agentActions but empty behaviors (intent=${c.intent})`
        )
      }
    }
    expect(failures).toEqual([])
  })
})

describe("metadata coverage vs index exports", () => {
  it("components/ui/*.tsx entries appear in metadata", () => {
    const dir = join(uiRoot, "src/components/ui")
    const files = readdirSync(dir).filter(
      (f) => f.endsWith(".tsx") && !f.includes(".test.")
    )
    const ids = new Set(meta.components.map((c) => c.id))
    const missing = files
      .map((f) => f.replace(/\.tsx$/, ""))
      .filter((id) => !ids.has(id))
    expect(missing).toEqual([])
  })
})
