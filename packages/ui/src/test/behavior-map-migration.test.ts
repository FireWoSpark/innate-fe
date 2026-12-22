import { readFileSync, existsSync } from "node:fs"
import { resolve, join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  assertMappingCoversCatalog,
  collectKeys,
  describeComponentRuntime,
  getBehaviorMapping,
  listBehaviorMappingNames,
  mapComponentBehaviors,
} from "../behavior-map"
import {
  behaviorCatalog,
  behaviorNames,
  defineBehaviorMeta,
  type BehaviorMeta,
  type BehaviorSource,
} from "../behavior-meta"

/**
 * 阶段 C：behavior 映射适配层 + 迁移回归契约。
 * 守护：catalog ↔ map ↔ metadata ↔ inventory ↔ scene YAML 的对接面不漂移。
 */

const uiRoot = resolve(__dirname, "../..")
const repoRoot = resolve(uiRoot, "../..")
/** examples 仓在 CI 可能未克隆；缺文件时跳过跨仓断言（本地 gen/开发必有） */
const examplesRoot = resolve(repoRoot, "innate-fe-examples/examples")
const hasExamples = existsSync(examplesRoot)

interface BehaviorMetaJson {
  name: string
  description: string
  source: BehaviorSource | string
  keys?: string[]
  dataAttrs?: string[]
}

function asBehaviorMeta(b: BehaviorMetaJson): BehaviorMeta {
  return {
    name: b.name,
    description: b.description,
    source: b.source as BehaviorSource,
    keys: b.keys,
    dataAttrs: b.dataAttrs,
  }
}

interface ComponentJson {
  id: string
  behaviors?: BehaviorMetaJson[]
  agentActions?: string[]
  dataSlots?: string[]
  variants?: Record<string, string[]>
}

function behaviorsOf(c: ComponentJson | undefined): BehaviorMeta[] {
  return (c?.behaviors ?? []).map(asBehaviorMeta)
}

interface Inventory {
  version: number
  tools: Array<{
    function: {
      name: string
      parameters: {
        properties: {
          action?: { enum?: string[] }
          componentId?: { const?: string }
        }
      }
    }
    metadata?: { layer?: string }
  }>
  layers: {
    L1: { components: ComponentJson[] }
    L2: { components: ComponentJson[] }
  }
}

function readJson<T>(abs: string): T {
  return JSON.parse(readFileSync(abs, "utf8")) as T
}

const meta = readJson<{ components: ComponentJson[] }>(
  join(uiRoot, "src/metadata.json")
)
const inventory = readJson<Inventory>(
  join(uiRoot, "docs/component-inventory.json")
)

describe("behavior-map 覆盖 catalog", () => {
  it("mapping covers every catalog name and has no extras", () => {
    const result = assertMappingCoversCatalog()
    expect(result.missingInMap).toEqual([])
    expect(result.extraInMap).toEqual([])
    expect(result.ok).toBe(true)
  })

  it("every mapping resolves with runtime module and note", () => {
    const failures: string[] = []
    for (const name of listBehaviorMappingNames()) {
      const m = getBehaviorMapping(name)
      if (!m) {
        failures.push(`${name}: null`)
        continue
      }
      if (!m.runtimeModule || !m.runtimeNote) {
        failures.push(`${name}: missing runtime fields`)
      }
      if (!behaviorNames.has(name)) {
        failures.push(`${name}: not in behaviorNames`)
      }
    }
    expect(failures).toEqual([])
  })

  it("catalog descriptions stay aligned with mapping name/source", () => {
    const failures: string[] = []
    for (const entry of Object.values(behaviorCatalog)) {
      const m = getBehaviorMapping(entry.name)
      if (!m) {
        failures.push(`no map for ${entry.name}`)
        continue
      }
      if (m.source !== entry.source) {
        failures.push(
          `${entry.name}: map source ${m.source} != catalog ${entry.source}`
        )
      }
      const catalogKeys = "keys" in entry && entry.keys ? entry.keys : []
      if (m.keys.join("|") !== catalogKeys.join("|")) {
        failures.push(`${entry.name}: keys mismatch map vs catalog`)
      }
    }
    expect(failures).toEqual([])
  })
})

describe("mapComponentBehaviors / describeComponentRuntime", () => {
  it("maps every metadata behavior without unknown runtime", () => {
    const failures: string[] = []
    for (const c of meta.components) {
      const mapped = mapComponentBehaviors(behaviorsOf(c))
      for (const m of mapped) {
        if (m.runtimeModule === "unknown") {
          failures.push(`${c.id}.${m.name}`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  it("describeComponentRuntime aggregates keys and modules", () => {
    const tabs = meta.components.find((c) => c.id === "tabs")
    expect(tabs).toBeTruthy()
    const behs = behaviorsOf(tabs)
    const d = describeComponentRuntime("tabs", behs)
    expect(d.behaviors.length).toBeGreaterThan(0)
    expect(d.runtimeModules.length).toBeGreaterThan(0)
    expect(d.keys).toContain("ArrowLeft")
    expect(collectKeys(behs)).toEqual(d.keys)
  })

  it("defineBehaviorMeta is identity passthrough", () => {
    const input = {
      id: "x",
      behaviors: [
        {
          name: "press",
          description: "d",
          source: "native" as const,
        },
      ],
    }
    expect(defineBehaviorMeta(input)).toBe(input)
  })
})

describe("迁移回归：inventory tools 契约", () => {
  it("inventory version is 2 and tools array present", () => {
    expect(inventory.version).toBe(2)
    expect(Array.isArray(inventory.tools)).toBe(true)
  })

  it("tool count equals components with agentActions (L1+L2)", () => {
    const expected =
      inventory.layers.L1.components.filter((c) => c.agentActions?.length)
        .length +
      inventory.layers.L2.components.filter((c) => c.agentActions?.length)
        .length
    expect(inventory.tools.length).toBe(expected)
    expect(inventory.tools.length).toBeGreaterThan(0)
  })

  it("each tool action enum matches its component agentActions", () => {
    const byId = new Map<string, ComponentJson>()
    for (const c of inventory.layers.L1.components) byId.set(c.id, c)
    for (const c of inventory.layers.L2.components) byId.set(c.id, c)

    const failures: string[] = []
    for (const t of inventory.tools) {
      const id = t.function.parameters.properties.componentId?.const
      const actions = t.function.parameters.properties.action?.enum
      const comp = id ? byId.get(id) : undefined
      if (!comp) {
        failures.push(`${t.function.name}: unknown componentId ${id}`)
        continue
      }
      if (!actions || actions.join("|") !== (comp.agentActions ?? []).join("|")) {
        failures.push(
          `${t.function.name}: enum [${actions?.join(",")}] != agentActions [${comp.agentActions?.join(",")}]`
        )
      }
      if (!t.function.name.startsWith("innate_ui_")) {
        failures.push(`${t.function.name}: bad tool name prefix`)
      }
    }
    expect(failures).toEqual([])
  })

  it("tool metadata.behaviors names are catalog names", () => {
    const failures: string[] = []
    for (const t of inventory.tools) {
      const behs =
        (
          t as unknown as {
            metadata?: { behaviors?: Array<{ name: string }> }
          }
        ).metadata?.behaviors ?? []
      for (const b of behs) {
        if (!behaviorNames.has(b.name)) failures.push(b.name)
      }
    }
    expect(failures).toEqual([])
  })
})

describe("迁移回归：scene mapping 与 YAML 双格式", () => {
  const scenesPath = join(repoRoot, "packages/scene-specs/data/scenes.json")
  const scenesYamlPath = join(repoRoot, "packages/scene-specs/data/scenes.yaml")
  const mappingsPath = join(repoRoot, "packages/scene-specs/data/mappings.json")
  const mappingsYamlPath = join(
    repoRoot,
    "packages/scene-specs/data/mappings.yaml"
  )

  it("scenes.json has 7 patterns with authoritativeView", () => {
    const scenes = readJson<{
      patterns: Array<{ id: string; authoritativeView: string }>
      specific: unknown[]
    }>(scenesPath)
    expect(scenes.patterns).toHaveLength(7)
    for (const p of scenes.patterns) {
      expect(p.authoritativeView).toContain("scene-views")
    }
    expect(scenes.specific.length).toBeGreaterThanOrEqual(70)
  })

  it("YAML twins exist alongside JSON", () => {
    expect(existsSync(scenesYamlPath)).toBe(true)
    expect(existsSync(mappingsYamlPath)).toBe(true)
    // 粗校验：YAML 头注释 + 关键键出现（完整解析无 yaml 依赖时用文本锚点）
    const scenesYaml = readFileSync(scenesYamlPath, "utf8")
    expect(scenesYaml).toContain("patterns:")
    expect(scenesYaml).toContain("authoritativeView:")
    const mappingsYaml = readFileSync(mappingsYamlPath, "utf8")
    expect(mappingsYaml).toContain("patterns:")
    expect(mappingsYaml).toContain("specFile:")
  })

  it("both apps scene-components share the same 7 pattern keys", () => {
    if (!hasExamples) {
      // CI 未克隆 innate-fe-examples：跳过跨仓断言
      return
    }
    const t = readJson<{
      patterns: Record<string, unknown>
    }>(
      join(
        repoRoot,
        "innate-fe-examples/examples/admin-tanstack/scene-components.json"
      )
    )
    const n = readJson<{ patterns: Record<string, unknown> }>(
      join(
        repoRoot,
        "innate-fe-examples/examples/admin-nextjs/scene-components.json"
      )
    )
    const tk = Object.keys(t.patterns).sort()
    const nk = Object.keys(n.patterns).sort()
    expect(tk).toEqual(nk)
    expect(tk).toHaveLength(7)
    // YAML twin
    expect(
      existsSync(
        join(
          repoRoot,
          "innate-fe-examples/examples/admin-tanstack/scene-components.yaml"
        )
      )
    ).toBe(true)
    expect(
      existsSync(
        join(
          repoRoot,
          "innate-fe-examples/examples/admin-nextjs/scene-components.yaml"
        )
      )
    ).toBe(true)
  })

  it("every pattern id has mappings.json entry", () => {
    const scenes = readJson<{ patterns: Array<{ id: string }> }>(scenesPath)
    const mappings = readJson<{ patterns: Record<string, { specFile: string }> }>(
      mappingsPath
    )
    for (const p of scenes.patterns) {
      expect(mappings.patterns[p.id]).toBeTruthy()
      expect(mappings.patterns[p.id].specFile).toContain("-scene-spec.md")
    }
  })
})

describe("迁移回归：统一组件层对接", () => {
  it("admin-composites exports scene tabs and shell adapters", () => {
    const indexPath = join(
      repoRoot,
      "packages/admin-composites/src/index.ts"
    )
    const src = readFileSync(indexPath, "utf8")
    for (const name of [
      "SceneSpecExampleTabs",
      "PatternScenePageBody",
      "SpecPageShell",
      "NavSecondary",
      "SiteHeader",
      "MarkdownContent",
    ]) {
      expect(src).toContain(name)
    }
  })

  it("both admin apps import unified scene-views (one impl per spec)", () => {
    if (!hasExamples) return
    for (const app of ["admin-tanstack", "admin-nextjs"]) {
      const comps = readFileSync(
        join(
          repoRoot,
          `innate-fe-examples/examples/${app}/scene-components.json`
        ),
        "utf8"
      )
      expect(comps).toContain("@innate/scene-catalog/scene-views")
    }
  })

  it("L2 metadata declares behaviors for nav and tabs composites", () => {
    const l2 = readJson<{ components: ComponentJson[] }>(
      join(repoRoot, "packages/admin-composites/src/metadata.json")
    )
    const nav = l2.components.find((c) => c.id === "nav-secondary")
    const tabs = l2.components.find((c) => c.id === "scene-spec-example-tabs")
    expect(nav?.behaviors?.length ?? 0).toBeGreaterThan(0)
    expect(tabs?.behaviors?.length ?? 0).toBeGreaterThan(0)
    // L2 行为名也必须能被 map 解析
    for (const c of [nav, tabs]) {
      for (const b of c?.behaviors ?? []) {
        expect(getBehaviorMapping(b.name)).not.toBeNull()
      }
    }
  })
})
