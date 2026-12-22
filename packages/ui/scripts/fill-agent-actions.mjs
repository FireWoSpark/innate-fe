#!/usr/bin/env node
/**
 * B1：为交互组件批量补 agentActions[]（幂等，已有非空则跳过）。
 * 跑法：node scripts/fill-agent-actions.mjs
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const metaPath = path.resolve(__dirname, "../src/metadata.json")
const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"))

/** id → agent 可调用动作（tool enum；声明面，非运行时桥） */
const actions = {
  button: ["click"],
  "button-group": ["select"],
  toggle: ["toggle"],
  "toggle-group": ["select"],
  switch: ["toggle"],
  checkbox: ["toggle"],
  "checkbox-group": ["toggle"],
  "radio-group": ["select"],
  input: ["setValue", "clear"],
  textarea: ["setValue"],
  "number-field": ["increment", "decrement", "setValue"],
  select: ["open", "close", "setValue"],
  combobox: ["open", "close", "setValue", "clear"],
  autocomplete: ["open", "close", "setValue", "clear"],
  "native-select": ["setValue"],
  slider: ["setValue"],
  calendar: ["selectDate", "setValue"],
  "input-otp": ["setValue"],
  dialog: ["open", "close"],
  "alert-dialog": ["open", "close"],
  sheet: ["open", "close"],
  drawer: ["open", "close"],
  popover: ["open", "close"],
  "hover-card": ["open", "close"],
  tooltip: ["show", "hide"],
  tabs: ["select"],
  collapsible: ["toggle"],
  accordion: ["expand", "collapse", "toggle"],
  sidebar: ["collapse", "expand", "toggle"],
  "dropdown-menu": ["open", "close", "select"],
  "context-menu": ["open", "close", "select"],
  menubar: ["open", "close", "select"],
  command: ["open", "close", "execute"],
  pagination: ["goToPage", "next", "previous"],
  toolbar: ["focus"],
  form: ["submit", "reset"],
  sonner: ["dismiss", "dismissAll"],
}

let filled = 0
let skipped = 0
const missing = []
for (const c of meta.components) {
  if (c.agentActions && c.agentActions.length > 0) {
    skipped++
    continue
  }
  const list = actions[c.id]
  if (list === undefined) {
    // 无动作的组件保持缺省（不生成 tool）
    continue
  }
  c.agentActions = list
  filled++
}

// 校验：actions 表里的 id 必须存在
const ids = new Set(meta.components.map((c) => c.id))
for (const id of Object.keys(actions)) {
  if (!ids.has(id)) missing.push(id)
}
if (missing.length) {
  console.error("[fill-agent-actions] unknown ids:", missing.join(", "))
  process.exit(1)
}

fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n")
const withA = meta.components.filter((c) => c.agentActions?.length).length
console.log(
  `[fill-agent-actions] filled=${filled} skipped=${skipped} withAgentActions=${withA}`
)
