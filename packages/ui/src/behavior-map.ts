/**
 * 阶段 C：behavior 映射适配层（对接面，不改 Base UI 运行时）。
 *
 * 职责：
 * 1. behaviorCatalog 名 → 运行时落点（Base UI 模块 / native / innate hook）
 * 2. 组件 metadata.behaviors[] → 可机读 BehaviorMapping[]
 * 3. 供迁移回归测试断言：catalog ⊆ map ⊆ metadata 可解析
 *
 * 与 behavior-meta.ts 分工：
 * - behavior-meta：声明「有哪些行为」（catalog + 类型）
 * - behavior-map：声明「行为接到哪」（runtime adapter 描述）
 */
import {
  behaviorCatalog,
  behaviorNames,
  type BehaviorMeta,
  type BehaviorSource,
} from "./behavior-meta"

/** 单个行为的运行时对接描述 */
export interface BehaviorMapping {
  name: string
  source: BehaviorSource
  /** 运行时落点：包/模块或 hook 名（文档与迁移用，非动态 import） */
  runtimeModule: string
  /** 一句话：在 innate-fe 里如何生效 */
  runtimeNote: string
  keys: string[]
  dataAttrs: string[]
  /** 迁移对照：旧分散写法 → 统一描述（无则省略） */
  migration?: Array<{ from: string; to: string }>
}

/** behavior 名 → 映射（键与 behaviorCatalog[].name 一致） */
const mappingTable: Record<string, BehaviorMapping> = {
  "roving-focus": {
    name: "roving-focus",
    source: "base-ui",
    runtimeModule: "@base-ui/react (roving focus internals)",
    runtimeNote:
      "Tabs/Menu/Toolbar/RadioGroup 等 wrap 内建；组内 Arrow/Home/End 焦点循环，无需业务代码。",
    keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"],
    dataAttrs: [],
    migration: [
      { from: "手写 onKeyDown 焦点数组", to: "使用 @innate/ui 对应 wrap" },
    ],
  },
  typeahead: {
    name: "typeahead",
    source: "base-ui",
    runtimeModule: "@base-ui/react (typeahead)",
    runtimeNote: "Menu/Select/Combobox 首字母跳转，Base UI 内建。",
    keys: ["printable chars"],
    dataAttrs: [],
  },
  popup: {
    name: "popup",
    source: "base-ui",
    runtimeModule: "@base-ui/react/popup + Portal",
    runtimeNote:
      "Popover/Menu/Tooltip/Select 浮层：anchor、外点关闭、Esc；data-open 由 Base UI 写入。",
    keys: ["Escape"],
    dataAttrs: ["data-open", "data-anchor"],
    migration: [
      { from: "自管 open state + click-outside", to: "Dialog/Popover/Menu wrap" },
    ],
  },
  "modal-focus-trap": {
    name: "modal-focus-trap",
    source: "base-ui",
    runtimeModule: "@base-ui/react/dialog (modal)",
    runtimeNote: "Dialog/AlertDialog/Sheet modal 变体的焦点陷阱与还原。",
    keys: ["Tab", "Shift+Tab"],
    dataAttrs: ["data-open"],
  },
  selection: {
    name: "selection",
    source: "base-ui",
    runtimeModule: "@base-ui/react (selection group)",
    runtimeNote: "Tabs/Checkbox/Radio/Slider 选中态；data-selected / data-checked。",
    keys: ["Space", "Enter"],
    dataAttrs: ["data-selected", "data-checked", "data-pressed"],
  },
  collapsible: {
    name: "collapsible",
    source: "base-ui",
    runtimeModule: "@base-ui/react/collapsible + accordion",
    runtimeNote: "Collapsible/Accordion/Trace 展开折叠，data-open。",
    keys: ["Enter", "Space"],
    dataAttrs: ["data-open"],
  },
  "sidebar-collapse": {
    name: "sidebar-collapse",
    source: "innate",
    runtimeModule: "@innate/ui/sidebar (SidebarProvider)",
    runtimeNote:
      "本仓 Sidebar 体系：collapsible 属性 + 移动端 drawer；data-collapsible/data-state。",
    keys: [],
    dataAttrs: ["data-collapsible", "data-state"],
    migration: [
      { from: "app 内自拼 SidebarProvider 状态", to: "SpecPageShell + AppSidebar 注入" },
    ],
  },
  "toast-queue": {
    name: "toast-queue",
    source: "innate",
    runtimeModule: "sonner (Toaster)",
    runtimeNote: "Toaster 挂载后 toast() 入队；L2 壳层统一挂 Toaster。",
    keys: [],
    dataAttrs: [],
    migration: [{ from: "各页自挂 Toaster", to: "AdminLayout / DashboardShell 统一挂" }],
  },
  press: {
    name: "press",
    source: "native",
    runtimeModule: "native button/input + CVA active: styles",
    runtimeNote:
      "Button/Switch/Checkbox 按压与 disabled；样式走 CVA，不另绑行为库。",
    keys: ["Enter", "Space"],
    dataAttrs: [],
  },
  edit: {
    name: "edit",
    source: "native",
    runtimeModule: "native input/textarea + controlled value",
    runtimeNote: "Input/Textarea/Select 值编辑；表单校验走 Field/Form（RHF）。",
    keys: ["printable chars", "Backspace", "Delete"],
    dataAttrs: ["value"],
    migration: [
      { from: "app 内散落 onChange", to: "Input + Field/Form 包装" },
    ],
  },
}

/** 行为名 → 映射；未登记返回 null（测试保证 catalog 全覆盖） */
export function getBehaviorMapping(name: string): BehaviorMapping | null {
  return mappingTable[name] ?? null
}

/** catalog 全部行为名（升序），供测试与文档 */
export function listBehaviorMappingNames(): string[] {
  return Object.keys(mappingTable).sort()
}

/** metadata 单组件 behaviors → 映射数组（未知名以 partial 映射保留，标 runtimeModule=unknown） */
export function mapComponentBehaviors(
  behaviors: readonly BehaviorMeta[] | undefined
): BehaviorMapping[] {
  if (!behaviors?.length) return []
  return behaviors.map((b) => {
    const hit = getBehaviorMapping(b.name)
    if (hit) return hit
    return {
      name: b.name,
      source: b.source,
      runtimeModule: "unknown",
      runtimeNote: "未在 behavior-map 登记；请补 mapping 或修正 behavior 名。",
      keys: b.keys ?? [],
      dataAttrs: b.dataAttrs ?? [],
    }
  })
}

/** 聚合键盘绑定（文档/测试用，去重保序） */
export function collectKeys(
  behaviors: readonly BehaviorMeta[] | undefined
): string[] {
  const out: string[] = []
  for (const b of behaviors ?? []) {
    for (const k of b.keys ?? []) {
      if (!out.includes(k)) out.push(k)
    }
  }
  return out
}

/** 组件级对接摘要（可进 llms / tool metadata.behaviorRuntime） */
export interface ComponentBehaviorRuntime {
  componentId: string
  behaviors: BehaviorMapping[]
  keys: string[]
  runtimeModules: string[]
}

export function describeComponentRuntime(
  componentId: string,
  behaviors: readonly BehaviorMeta[] | undefined
): ComponentBehaviorRuntime {
  const mapped = mapComponentBehaviors(behaviors)
  const modules: string[] = []
  for (const m of mapped) {
    if (!modules.includes(m.runtimeModule)) modules.push(m.runtimeModule)
  }
  return {
    componentId,
    behaviors: mapped,
    keys: collectKeys(behaviors),
    runtimeModules: modules,
  }
}

/** 自检：mapping 键集 === catalog 名集（迁移回归用） */
export function assertMappingCoversCatalog(): {
  ok: boolean
  missingInMap: string[]
  extraInMap: string[]
} {
  const catalog = [...behaviorNames].sort()
  const map = listBehaviorMappingNames()
  const missingInMap = catalog.filter((n) => !map.includes(n))
  const extraInMap = map.filter((n) => !behaviorNames.has(n))
  return {
    ok: missingInMap.length === 0 && extraInMap.length === 0,
    missingInMap,
    extraInMap,
  }
}

/** catalog 条目名集合的只读视图（兼容旧 import） */
export { behaviorCatalog, behaviorNames }
