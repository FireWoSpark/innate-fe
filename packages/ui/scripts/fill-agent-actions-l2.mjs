#!/usr/bin/env node
/**
 * B1：为 L2 交互组件补 agentActions（幂等）。
 * 跑法：node ../ui/scripts/fill-agent-actions-l2.mjs
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// scripts 位于 packages/ui/scripts → L2 在 ../admin-composites
const metaPath = path.resolve(__dirname, "../../admin-composites/src/metadata.json")
const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"))

const actions = {
  "nav-secondary": ["navigate"],
  "nav-specific-scenes": ["navigate", "toggleSection"],
  "scene-spec-example-tabs": ["selectTab"],
  "spec-page-shell": [],
  "site-header": [],
  "page-container": [],
}

for (const c of meta.components) {
  if (c.agentActions?.length) continue
  const list = actions[c.id]
  if (list && list.length) c.agentActions = list
}

fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n")
const withA = meta.components.filter((c) => c.agentActions?.length).length
console.log(`[fill-agent-actions-l2] withAgentActions=${withA}`)
