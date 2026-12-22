#!/usr/bin/env node
/**
 * 批量补全 metadata.json 中缺失的 behaviors[]。
 * 行为块与 src/behavior-meta.ts 的 behaviorCatalog 对齐；source=base-ui 表示运行时在 Base UI。
 * 幂等：已有非空 behaviors 的组件跳过。
 * 跑法：node scripts/fill-behaviors.mjs
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const metaPath = path.resolve(__dirname, "../src/metadata.json")
const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"))

/** @type {Record<string, Array<{name:string,description:string,keys?:string[],source:string,dataAttrs?:string[]}>>} */
const catalog = {
  alert: [],
  "alert-dialog": [
    { name: "popup", description: "模态确认浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "modal-focus-trap", description: "焦点陷阱与还原", keys: ["Tab", "Shift+Tab"], source: "base-ui" },
  ],
  "aspect-ratio": [],
  autocomplete: [
    { name: "popup", description: "建议列表浮层", keys: ["Escape", "ArrowDown", "ArrowUp"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "typeahead", description: "输入过滤/首字母跳转", keys: ["printable chars"], source: "base-ui" },
    { name: "roving-focus", description: "建议项焦点循环", keys: ["ArrowUp", "ArrowDown", "Home", "End"], source: "base-ui" },
  ],
  attachment: [],
  avatar: [],
  badge: [],
  breadcrumb: [],
  bubble: [],
  "button-group": [
    { name: "roving-focus", description: "组内按钮焦点循环", keys: ["ArrowLeft", "ArrowRight"], source: "base-ui" },
  ],
  calendar: [
    { name: "roving-focus", description: "日期格焦点移动", keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"], source: "base-ui" },
    { name: "typeahead", description: "日期首字母跳转", keys: ["printable chars"], source: "base-ui" },
  ],
  card: [],
  carousel: [
    { name: "roving-focus", description: "幻灯焦点/滚动", keys: ["ArrowLeft", "ArrowRight"], source: "base-ui" },
  ],
  chart: [],
  command: [
    { name: "typeahead", description: "命令过滤", keys: ["printable chars"], source: "base-ui" },
    { name: "roving-focus", description: "命令项焦点循环", keys: ["ArrowUp", "ArrowDown"], source: "base-ui" },
    { name: "popup", description: "CommandDialog 浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  checkbox: [{ name: "press", description: "勾选切换", keys: ["Space"], source: "native" }],
  "checkbox-group": [
    { name: "roving-focus", description: "组内焦点循环", keys: ["ArrowUp", "ArrowDown"], source: "base-ui" },
  ],
  "code-block": [],
  collapsible: [
    { name: "collapsible", description: "展开/折叠", keys: ["Enter", "Space"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  combobox: [
    { name: "popup", description: "选项浮层", keys: ["Escape", "ArrowDown", "ArrowUp"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "typeahead", description: "输入过滤", keys: ["printable chars"], source: "base-ui" },
    { name: "roving-focus", description: "选项焦点循环", keys: ["ArrowUp", "ArrowDown", "Home", "End"], source: "base-ui" },
  ],
  "context-menu": [
    { name: "popup", description: "右键浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "typeahead", description: "菜单首字母跳转", keys: ["printable chars"], source: "base-ui" },
    { name: "roving-focus", description: "菜单项焦点循环", keys: ["ArrowUp", "ArrowDown", "Home", "End"], source: "base-ui" },
  ],
  direction: [],
  "domain-page-layout": [],
  drawer: [
    { name: "popup", description: "抽屉浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "modal-focus-trap", description: "模态抽屉焦点陷阱", keys: ["Tab", "Shift+Tab"], source: "base-ui" },
  ],
  "dropdown-menu": [
    { name: "popup", description: "下拉浮层", keys: ["Escape", "ArrowDown"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "typeahead", description: "菜单首字母跳转", keys: ["printable chars"], source: "base-ui" },
    { name: "roving-focus", description: "菜单项焦点循环", keys: ["ArrowUp", "ArrowDown", "Home", "End"], source: "base-ui" },
  ],
  empty: [],
  field: [],
  fieldset: [],
  form: [],
  "hover-card": [
    { name: "popup", description: "悬停预览浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  input: [],
  "input-group": [],
  "input-otp": [
    { name: "roving-focus", description: "分格焦点移动", keys: ["ArrowLeft", "ArrowRight", "Home", "End"], source: "base-ui" },
  ],
  item: [],
  kbd: [],
  label: [],
  marker: [],
  menubar: [
    { name: "popup", description: "子菜单浮层", keys: ["Escape", "ArrowDown"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "typeahead", description: "菜单首字母跳转", keys: ["printable chars"], source: "base-ui" },
    { name: "roving-focus", description: "菜单项焦点循环", keys: ["ArrowLeft", "ArrowRight", "Home", "End"], source: "base-ui" },
  ],
  meter: [],
  message: [],
  "message-scroller": [],
  "navigation-menu": [
    { name: "popup", description: "内容面板浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "roving-focus", description: "触发器焦点循环", keys: ["ArrowLeft", "ArrowRight", "Home", "End"], source: "base-ui" },
  ],
  "number-field": [
    { name: "roving-focus", description: "步进焦点", keys: ["ArrowUp", "ArrowDown"], source: "base-ui" },
  ],
  "native-select": [],
  pagination: [
    { name: "roving-focus", description: "页码焦点循环", keys: ["ArrowLeft", "ArrowRight"], source: "base-ui" },
  ],
  popover: [
    { name: "popup", description: "锚定非模态浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  progress: [],
  questionnaire: [
    { name: "roving-focus", description: "选项焦点循环", keys: ["ArrowUp", "ArrowDown"], source: "base-ui" },
  ],
  "radio-group": [
    { name: "roving-focus", description: "单选焦点循环", keys: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], source: "base-ui" },
    { name: "selection", description: "选中态", keys: ["Space", "Enter"], source: "base-ui", dataAttrs: ["data-checked"] },
  ],
  resizable: [
    { name: "roving-focus", description: "分栏把手焦点", keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], source: "base-ui" },
  ],
  "scroll-area": [],
  separator: [],
  sheet: [
    { name: "popup", description: "侧边抽屉浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
    { name: "modal-focus-trap", description: "模态 Sheet 焦点陷阱", keys: ["Tab", "Shift+Tab"], source: "base-ui" },
  ],
  skeleton: [],
  slider: [
    { name: "roving-focus", description: "滑块焦点与步进", keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"], source: "base-ui" },
    { name: "selection", description: "拖拽取值", keys: ["Space"], source: "base-ui", dataAttrs: ["data-active"] },
  ],
  sonner: [{ name: "toast-queue", description: "Toast 队列与自动关闭", source: "innate" }],
  spinner: [],
  switch: [{ name: "press", description: "开关切换", keys: ["Space"], source: "native" }],
  table: [],
  textarea: [],
  "theme-provider": [],
  "theme-selector": [
    { name: "popup", description: "主题菜单浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  "locale-provider": [],
  "locale-selector": [
    { name: "popup", description: "语言菜单浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  toggle: [{ name: "press", description: "开关式按钮按下态", keys: ["Enter", "Space"], source: "native" }],
  "toggle-group": [
    { name: "roving-focus", description: "组内焦点循环", keys: ["ArrowLeft", "ArrowRight"], source: "base-ui" },
    { name: "selection", description: "互斥/多选", keys: ["Enter", "Space"], source: "base-ui", dataAttrs: ["data-pressed"] },
  ],
  tooltip: [
    { name: "popup", description: "提示浮层", keys: ["Escape"], source: "base-ui", dataAttrs: ["data-open"] },
  ],
  toolbar: [
    { name: "roving-focus", description: "工具栏焦点循环", keys: ["ArrowLeft", "ArrowRight", "Home", "End"], source: "base-ui" },
  ],
  trace: [{ name: "collapsible", description: "轨迹节折叠", keys: ["Enter", "Space"], source: "base-ui", dataAttrs: ["data-open"] }],
  "use-mobile": [],
  highlighter: [],
  cn: [],
}

let filled = 0
let skipped = 0
const missing = []
for (const c of meta.components) {
  if (c.behaviors && c.behaviors.length > 0) {
    skipped++
    continue
  }
  const behaviors = catalog[c.id]
  if (behaviors === undefined) {
    missing.push(c.id)
    continue
  }
  c.behaviors = behaviors
  filled++
}

if (missing.length) {
  console.error("[fill-behaviors] no catalog entry:", missing.join(", "))
  process.exit(1)
}

fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n")
const withB = meta.components.filter((c) => c.behaviors?.length).length
console.log(
  `[fill-behaviors] filled=${filled} skipped=${skipped} withBehaviors=${withB}/${meta.components.length}`
)
