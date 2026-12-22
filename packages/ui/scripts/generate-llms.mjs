#!/usr/bin/env node
// Generate package docs/llms.txt from metadata.json + scene-specs data.
// Sources: packages/ui/src/metadata.json, packages/admin-composites/src/metadata.json,
//          packages/ai-ui/src/metadata.json, packages/scene-specs/data/*.json,
//          examples/*/scene-components.json
// Outputs: packages/ui/docs/llms.txt, packages/admin-composites/docs/llms.txt,
//          packages/ai-ui/docs/llms.txt
// Run: pnpm --filter @innate/ui generate:llms
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uiRoot = path.resolve(__dirname, "..")
const repoRoot = path.resolve(uiRoot, "../..")
const compositesRoot = path.resolve(uiRoot, "../admin-composites")
const aiUiRoot = path.resolve(uiRoot, "../ai-ui")
const specsData = path.resolve(repoRoot, "packages/scene-specs/data")
const examplesRoot = path.resolve(repoRoot, "innate-fe-examples/examples")

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"))
}

function mustExist(file, errors) {
  if (!fs.existsSync(file)) {
    errors.push(`missing: ${file}`)
    return null
  }
  return readJson(file)
}

const errors = []

const uiMeta = mustExist(path.join(uiRoot, "src/metadata.json"), errors)
const l2Meta = mustExist(
  path.join(compositesRoot, "src/metadata.json"),
  errors
)
const aiUiMeta = mustExist(path.join(aiUiRoot, "src/metadata.json"), errors)
const scenes = mustExist(path.join(specsData, "scenes.json"), errors)
const mappings = mustExist(path.join(specsData, "mappings.json"), errors)

const appMaps = {}
for (const app of ["admin-tanstack", "admin-nextjs"]) {
  const file = path.join(examplesRoot, app, "scene-components.json")
  const data = mustExist(file, errors)
  if (data) appMaps[app] = data
}

if (errors.length) {
  console.error("[generate-llms] abort:")
  for (const e of errors) console.error(" -", e)
  process.exit(1)
}

// ── 校验：index.ts 导出的 ui 文件在 metadata 有条目 ──
const indexPath = path.join(uiRoot, "src/index.ts")
const indexSrc = fs.readFileSync(indexPath, "utf8")
const exportPaths = [...indexSrc.matchAll(/from "\.\/([^"]+)"/g)].map((m) =>
  m[1].replace(/\\/g, "/")
)
const knownIds = new Set(uiMeta.components.map((c) => c.id))
const knownAi = new Set(uiMeta.aiElements.map((c) => c.id))
const skipExport = new Set([
  "behavior-meta",
  "behavior-map",
  "lib/utils",
  "hooks/use-mobile",
])
const missing = []
for (const p of exportPaths) {
  const base = p.split("/").pop()
  if (
    !knownIds.has(base) &&
    !knownAi.has(base) &&
    !skipExport.has(p) &&
    !skipExport.has(base) &&
    !p.startsWith("lib/") &&
    !p.startsWith("hooks/")
  ) {
    missing.push(p)
  }
}
// hooks/lib 允许无组件条目；组件目录必须有
if (missing.length) {
  console.warn(
    `[generate-llms] warn: index exports without metadata (${missing.length}):`,
    missing.join(", ")
  )
}

function componentLine(c, importFrom) {
  const variants = Object.entries(c.variants ?? {})
    .map(([k, v]) => `${k}=[${v.join("|")}]`)
    .join(" ")
  const slots = (c.dataSlots ?? []).length
    ? ` data-slot=${c.dataSlots.join(",")}`
    : ""
  const req = (c.requires ?? []).length
    ? ` requires=${c.requires.join("+")}`
    : ""
  const behaviors = (c.behaviors ?? [])
    .map((b) => {
      const keys = b.keys?.length ? ` keys=[${b.keys.join("|")}]` : ""
      return `${b.name}(${b.source})${keys}`
    })
    .join(", ")
  const beh = behaviors ? ` behaviors: ${behaviors}` : ""
  const acts = (c.agentActions ?? []).length
    ? ` actions=[${c.agentActions.join("|")}]`
    : ""
  return `- **${c.name}** \`${importFrom}\` — ${c.description} [intent=${c.intent}]${slots}${variants ? ` ${variants}` : ""}${req}${beh}${acts}`
}

/**
 * B1：agentActions → OpenAI 风格 tool 定义片段（供 CLI / agent 直接消费）。
 * 命名对齐 tambo 的 show_component_* 前缀习惯，此处用 innate_ui_<id>。
 */
function buildToolForComponent(c, layer) {
  if (!c.agentActions?.length) return null
  const properties = {
    action: {
      type: "string",
      enum: c.agentActions,
      description: "要执行的组件动作",
    },
    componentId: {
      type: "string",
      const: c.id,
      description: "组件标识",
    },
  }
  for (const [key, values] of Object.entries(c.variants ?? {})) {
    if (values.length) {
      properties[key] = {
        type: "string",
        enum: values,
        description: `CVA variant: ${key}`,
      }
    }
  }
  return {
    type: "function",
    function: {
      name: `innate_ui_${c.id}`,
      description: `[${layer}] ${c.description} 行为: ${(c.behaviors ?? [])
        .map((b) => b.name)
        .join(", ") || "无"}。`,
      parameters: {
        type: "object",
        properties,
        required: ["action", "componentId"],
        additionalProperties: false,
      },
    },
    metadata: {
      layer,
      package: layer === "L1" ? "@innate/ui" : "@innate/admin-composites",
      intent: c.intent,
      dataSlots: c.dataSlots ?? [],
      behaviors: (c.behaviors ?? []).map((b) => ({
        name: b.name,
        source: b.source,
        keys: b.keys ?? [],
      })),
      agentActions: c.agentActions,
      /** 阶段 C：行为运行时落点摘要（behavior-map） */
      behaviorRuntime: (c.behaviors ?? []).map((b) => ({
        name: b.name,
        runtimeModule: runtimeModuleFor(b.name),
      })),
    },
  }
}

/** 与 src/behavior-map.ts 对齐的轻量查表（codegen 不 import TS） */
function runtimeModuleFor(name) {
  const table = {
    "roving-focus": "@base-ui/react (roving focus internals)",
    typeahead: "@base-ui/react (typeahead)",
    popup: "@base-ui/react/popup + Portal",
    "modal-focus-trap": "@base-ui/react/dialog (modal)",
    selection: "@base-ui/react (selection group)",
    collapsible: "@base-ui/react/collapsible + accordion",
    "sidebar-collapse": "@innate/ui/sidebar (SidebarProvider)",
    "toast-queue": "sonner (Toaster)",
    press: "native button/input + CVA active: styles",
    edit: "native input/textarea + controlled value",
  }
  return table[name] ?? "unknown"
}

function buildUiLlms() {
  const lines = []
  lines.push(`# ${uiMeta.package} — LLM index`)
  lines.push("")
  lines.push(
    "Innate FE L1 primitives（shadcn + Tailwind v4 + Base UI）。唯一 primitive 来源；app/domain 禁止新建 components/ui/ 拷贝。"
  )
  lines.push("")
  lines.push("## Conventions")
  lines.push("- 类名合并用 `cn()`；状态变体走 CVA `variant`；图标 lucide + `data-icon`")
  lines.push("- 样式只用语义 token（bg-primary / text-muted-foreground），禁硬编码色")
  lines.push(
    "- 选型顺序：@innate/ui → L2 admin-composites → 插件 wrapper → 仓库级新 primitive 走 fe-ui"
  )
  lines.push(
    "- 行为描述见 `behaviors[]`（defineBehaviorMeta / behavior-meta.ts）；运行时仍在 Base UI，本层只做机读声明"
  )
  lines.push("")
  lines.push("## Components")
  lines.push("")
  const byIntent = new Map()
  for (const c of uiMeta.components) {
    if (!byIntent.has(c.intent)) byIntent.set(c.intent, [])
    byIntent.get(c.intent).push(c)
  }
  for (const intent of [...byIntent.keys()].sort()) {
    lines.push(`### intent: ${intent}`)
    for (const c of byIntent.get(intent)) {
      lines.push(componentLine(c, uiMeta.importFrom))
    }
    lines.push("")
  }
  lines.push("## AI Elements")
  lines.push("")
  for (const c of uiMeta.aiElements) {
    lines.push(
      `- **${c.name}** \`${uiMeta.importFrom}\` — ${c.description} [intent=${c.intent}]`
    )
  }
  lines.push("")
  const l1Tools = uiMeta.components
    .map((c) => buildToolForComponent(c, "L1"))
    .filter(Boolean)
  if (l1Tools.length) {
    lines.push("## Agent tools (from agentActions)")
    lines.push("")
    lines.push(
      "机读完整定义见 `docs/component-inventory.json` → `tools[]`。下列为名称与动作摘要。"
    )
    lines.push("")
    for (const t of l1Tools) {
      const acts = t.function.parameters.properties.action.enum.join("|")
      lines.push(
        `- \`${t.function.name}\` actions=[${acts}] — ${t.function.description.slice(0, 120)}…`
      )
    }
    lines.push("")
  }
  return lines.join("\n")
}

function buildL2Llms() {
  const lines = []
  lines.push(`# ${l2Meta.package} — LLM index`)
  lines.push("")
  lines.push(
    "L2 ToB 管理面组合件。插件页优先复用这里，不要在 app 内重写整页壳/导航。"
  )
  lines.push("")
  lines.push("## Components")
  lines.push("")
  for (const c of l2Meta.components) {
    lines.push(componentLine(c, l2Meta.importFrom))
  }
  lines.push("")
  lines.push("## Relation to L1")
  lines.push("")
  lines.push(
    "L1 清单见同组织内 `@innate/ui/docs/llms.txt`。分层：D0 token → L1 → L2 → 插件页。"
  )
  lines.push("")
  return lines.join("\n")
}

/**
 * AI 工作台组合件：与 admin-composites 并列的另一族 L2（管理页形状之外）。
 * 只列组件，不带 scene 映射。
 */
function buildAiUiLlms() {
  const lines = []
  lines.push(`# ${aiUiMeta.package} — LLM index`)
  lines.push("")
  lines.push(
    "AI 工作台的 L2 组合件：外框、Dock、工具面板、输入框、起手页等。纯界面——不带路由、运行时和数据；组件保持纯展示，交互经回调交给调用方。"
  )
  lines.push("")
  lines.push("## Components")
  lines.push("")
  for (const c of aiUiMeta.components) {
    lines.push(componentLine(c, aiUiMeta.importFrom))
  }
  lines.push("")
  lines.push("## Relation to L1")
  lines.push("")
  lines.push(
    "建立在 `@innate/ui` 的 AI Elements（PromptInput、Conversation、Message、Persona、Artifact）之上；清单见 `@innate/ui/docs/llms.txt`。分层：D0 token → L1 → L2 → 插件页。"
  )
  lines.push("")
  return lines.join("\n")
}

function buildSceneSection() {
  const lines = []
  lines.push("## Scene mappings (pattern demos)")
  lines.push("")
  lines.push(
    "一规范一实现：权威 example 在 `@innate/scene-catalog/scene-views`；页体双 Tab 见 L2 `PatternScenePageBody` / `SceneSpecExampleTabs`。"
  )
  lines.push("")
  lines.push("| id | title | route | authoritativeView | specFile |")
  lines.push("|----|-------|-------|-------------------|----------|")
  for (const p of scenes.patterns) {
    const spec = mappings.patterns[p.id]?.specFile ?? ""
    lines.push(
      `| ${p.id} | ${p.title} | ${p.route} | \`${p.authoritativeView}\` | ${spec} |`
    )
  }
  lines.push("")
  lines.push("### App page mapping")
  lines.push("")
  for (const [app, map] of Object.entries(appMaps)) {
    lines.push(`**${app}** shell=\`${map.shell}\``)
    lines.push("")
    for (const [id, entry] of Object.entries(map.patterns)) {
      lines.push(`- ${id}: \`${entry.page}\` → \`${entry.exampleImport}\``)
    }
    lines.push("")
  }
  lines.push(
    `Specific scenes: ${scenes.specific.length} 条，按 primaryPatternId 复用 pattern 实现；数据源 \`packages/scene-specs/data/scenes.json\`。`
  )
  lines.push("")
  return lines.join("\n")
}

const uiLlms =
  buildUiLlms() +
  "\n## Scenes (cross-package)\n\n" +
  buildSceneSection()

const l2Llms = buildL2Llms() + buildSceneSection()

const aiUiLlms = buildAiUiLlms()

const uiDocs = path.join(uiRoot, "docs")
const l2Docs = path.join(compositesRoot, "docs")
const aiUiDocs = path.join(aiUiRoot, "docs")
fs.mkdirSync(uiDocs, { recursive: true })
fs.mkdirSync(l2Docs, { recursive: true })
fs.mkdirSync(aiUiDocs, { recursive: true })

fs.writeFileSync(path.join(uiDocs, "llms.txt"), uiLlms)
fs.writeFileSync(path.join(l2Docs, "llms.txt"), l2Llms)
fs.writeFileSync(path.join(aiUiDocs, "llms.txt"), aiUiLlms)

// 机器可读合并清单（供 CLI / tool 定义）
const l1Tools = uiMeta.components
  .map((c) => buildToolForComponent(c, "L1"))
  .filter(Boolean)
const l2Tools = l2Meta.components
  .map((c) => buildToolForComponent(c, "L2"))
  .filter(Boolean)

const inventory = {
  version: 2,
  generatedFrom: [
    "packages/ui/src/metadata.json",
    "packages/admin-composites/src/metadata.json",
    "packages/ai-ui/src/metadata.json",
    "packages/scene-specs/data/scenes.json",
  ],
  layers: {
    L1: {
      package: uiMeta.package,
      components: uiMeta.components,
      aiElements: uiMeta.aiElements,
    },
    L2: {
      package: l2Meta.package,
      components: l2Meta.components,
    },
    /** AI 工作台组合件，与管理面 L2 并列 */
    "L2-ai": {
      package: aiUiMeta.package,
      components: aiUiMeta.components,
    },
  },
  /** B1：OpenAI 风格 tool 定义（仅含 agentActions 的组件） */
  tools: [...l1Tools, ...l2Tools],
  scenes: {
    patterns: scenes.patterns,
    specificCount: scenes.specific.length,
    apps: Object.fromEntries(
      Object.entries(appMaps).map(([app, m]) => [
        app,
        { shell: m.shell, patterns: m.patterns, specific: m.specific },
      ])
    ),
  },
}
fs.writeFileSync(
  path.join(uiDocs, "component-inventory.json"),
  JSON.stringify(inventory, null, 2)
)
fs.writeFileSync(
  path.join(l2Docs, "component-inventory.json"),
  JSON.stringify(inventory, null, 2)
)

console.log("[generate-llms] wrote", path.join(uiDocs, "llms.txt"))
console.log("[generate-llms] wrote", path.join(l2Docs, "llms.txt"))
console.log("[generate-llms] wrote", path.join(aiUiDocs, "llms.txt"))
console.log(
  `[generate-llms] L1=${uiMeta.components.length}+ai${uiMeta.aiElements.length} L2=${l2Meta.components.length} L2-ai=${aiUiMeta.components.length} tools=${inventory.tools.length} patterns=${scenes.patterns.length} apps=${Object.keys(appMaps).join(",")}`
)
if (missing.length) process.exitCode = 0 // warn only
