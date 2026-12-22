/**
 * 路径 1：行为描述薄约定层（不改运行时）。
 * 运行时行为仍在 Base UI；本层只做类型 + 文档/llms 生成 + agent actions 声明。
 * 与 metadata.json 的 behaviors[] 同构——JSON 是 codegen 源，本文件是 TS 侧单一事实源类型。
 */

/** 行为来源：Base UI 已有 vs 本仓补充 */
export type BehaviorSource = "base-ui" | "innate" | "native"

/** 单个可组装行为块的机读描述 */
export interface BehaviorMeta {
  /** 行为标识，如 roving-focus / focus-recovery / typeahead */
  name: string
  /** 一句话：做什么、何时触发 */
  description: string
  /** 键盘绑定（APG 风格），如 ["ArrowLeft", "ArrowRight", "Home", "End"] */
  keys?: string[]
  /** 暴露给 slots/agent 的 api 方法名 */
  api?: string[]
  /** 行为实现在哪一层 */
  source: BehaviorSource
  /** 相关 data-* 状态属性 */
  dataAttrs?: string[]
}

/** 组件级行为声明（可直接喂 llms / tool 定义） */
export interface ComponentBehaviorMeta {
  /** 组件 id，与 metadata.json components[].id 对齐 */
  id: string
  /** 渲染 parts/slot 名（与 dataSlots 对应） */
  slots?: string[]
  /** 组件级键盘入口（根元素） */
  keys?: string[]
  /** agent 可调用动作（路径 1 声明面，非运行时桥） */
  agentActions?: string[]
  /** 该组件组装的行为块 */
  behaviors: BehaviorMeta[]
}

/**
 * 类型 + 透传：保证 behaviors 结构完整，便于将来加校验/生成。
 * 运行时不注入任何逻辑——与 definePrimitive 的元编程不同。
 */
export function defineBehaviorMeta<T extends ComponentBehaviorMeta>(
  meta: T
): T {
  return meta
}

/** L1 常见行为块目录（供组件 metadata 引用，避免各处重复字符串） */
export const behaviorCatalog = {
  rovingFocus: {
    name: "roving-focus",
    description: "单 Tab 焦点在组内箭头循环，Home/End 到端点",
    keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"],
    source: "base-ui",
  },
  typeahead: {
    name: "typeahead",
    description: "菜单/列表首字母跳转",
    keys: ["printable chars"],
    source: "base-ui",
  },
  popup: {
    name: "popup",
    description: "锚定浮层 + portal + 外点/Esc 关闭",
    keys: ["Escape"],
    source: "base-ui",
    dataAttrs: ["data-open", "data-anchor"],
  },
  modalFocusTrap: {
    name: "modal-focus-trap",
    description: "模态焦点陷阱与还原",
    keys: ["Tab", "Shift+Tab"],
    source: "base-ui",
  },
  selection: {
    name: "selection",
    description: "列表/表格选中态与多选",
    keys: ["Space", "Enter"],
    source: "base-ui",
    dataAttrs: ["data-selected"],
  },
  collapsible: {
    name: "collapsible",
    description: "展开/折叠切换",
    keys: ["Enter", "Space"],
    source: "base-ui",
    dataAttrs: ["data-open"],
  },
  sidebarCollapse: {
    name: "sidebar-collapse",
    description: "管理面侧栏折叠/展开与移动端 drawer",
    keys: [],
    source: "innate",
    dataAttrs: ["data-collapsible", "data-state"],
  },
  toastQueue: {
    name: "toast-queue",
    description: "Toast 队列展示与自动关闭",
    source: "innate",
  },
  press: {
    name: "press",
    description: "按压/切换激活态（按钮、开关、复选）",
    keys: ["Enter", "Space"],
    source: "native",
  },
  edit: {
    name: "edit",
    description: "文本/值编辑与清空（input、textarea、select 值）",
    keys: ["printable chars", "Backspace", "Delete"],
    source: "native",
    dataAttrs: ["data-uncontrolled", "value"],
  },
} as const satisfies Record<string, BehaviorMeta>

/** catalog 中所有合法行为名（供 metadata 门禁与 codegen 引用） */
export const behaviorNames: Set<string> = new Set(
  Object.values(behaviorCatalog).map((b) => b.name as string)
)
