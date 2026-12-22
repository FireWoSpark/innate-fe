import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, "..")
const specsDataDir = path.join(root, "../scene-specs/data")
const specsDir = path.join(root, "../scene-specs")
const out = path.join(root, "src/scene-spec-contents.ts")
const outMappings = path.join(root, "src/scene-mappings.ts")

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"))
}

/** 稳定 JSON→YAML（仅覆盖本仓 mapping 数据形态：对象/数组/标量）。 */
function toYaml(value, indent = 0) {
  const pad = "  ".repeat(indent)
  if (value === null || value === undefined) return "null"
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (typeof value === "string") {
    if (value === "") return '""'
    if (/^[\w.@:/-]+$/.test(value) && !value.includes("\n")) return value
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]"
    return value
      .map((item) => {
        const rendered = toYaml(item, indent + 1)
        if (item !== null && typeof item === "object" && !Array.isArray(item)) {
          // 对象数组：首行缩进挂 -
          const lines = rendered.split("\n")
          return `${pad}- ${lines[0].trimStart()}\n${lines
            .slice(1)
            .map((l) => l)
            .join("\n")}`
        }
        return `${pad}- ${rendered}`
      })
      .join("\n")
  }
  // object
  const keys = Object.keys(value)
  if (keys.length === 0) return "{}"
  return keys
    .map((k) => {
      const v = value[k]
      const rendered = toYaml(v, indent + 1)
      if (v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0) {
        return `${pad}${k}:\n${rendered}`
      }
      if (Array.isArray(v) && v.length > 0) {
        return `${pad}${k}:\n${rendered}`
      }
      return `${pad}${k}: ${rendered}`
    })
    .join("\n")
}

function writeYaml(file, data, headerComment) {
  const body = headerComment
    ? headerComment
        .split("\n")
        .map((l) => `# ${l}`)
        .join("\n") + "\n" + toYaml(data) + "\n"
    : toYaml(data) + "\n"
  fs.writeFileSync(file, body)
}

const scenes = readJson(path.join(specsDataDir, "scenes.json"))
const mappings = readJson(path.join(specsDataDir, "mappings.json"))

const errors = []

// patterns：spec 文件必须存在，且与 mappings 对齐
const records = {}
for (const pattern of scenes.patterns) {
  const mapping = mappings.patterns[pattern.id]
  if (!mapping) {
    errors.push(`mappings.patterns missing: ${pattern.id}`)
    continue
  }
  if (mapping.specFile !== pattern.docName) {
    errors.push(
      `mappings.specFile mismatch for ${pattern.id}: ${mapping.specFile} vs docName ${pattern.docName}`
    )
  }
  const filePath = path.join(specsDir, mapping.specFile)
  if (!fs.existsSync(filePath)) {
    errors.push(`spec file not found: ${mapping.specFile}`)
    continue
  }
  const content = fs.readFileSync(filePath, "utf8")
  records[pattern.id] = {
    content,
    href: mapping.href,
    sourcePath: `packages/scene-specs/${mapping.specFile}`,
    title: mapping.title,
  }
}

// specific：primaryPatternId 必须能落到 pattern
const patternIds = new Set(scenes.patterns.map((p) => p.id))
for (const scene of scenes.specific) {
  if (scene.primaryPatternId && !patternIds.has(scene.primaryPatternId)) {
    errors.push(
      `specific ${scene.id}: unknown primaryPatternId ${scene.primaryPatternId}`
    )
  }
}

// 各 app scene-components.json：pattern 键必须与 scenes 对齐
const examplesRoot = path.resolve(root, "../../innate-fe-examples/examples")
const appMappingFiles = [
  path.join(examplesRoot, "admin-tanstack/scene-components.json"),
  path.join(examplesRoot, "admin-nextjs/scene-components.json"),
]
for (const file of appMappingFiles) {
  if (!fs.existsSync(file)) {
    errors.push(`app mapping missing: ${file}`)
    continue
  }
  const appMap = readJson(file)
  for (const id of Object.keys(appMap.patterns ?? {})) {
    if (!patternIds.has(id)) {
      errors.push(`${path.basename(path.dirname(file))}: unknown pattern ${id}`)
    }
  }
  for (const id of patternIds) {
    if (!appMap.patterns?.[id]) {
      errors.push(`${path.basename(path.dirname(file))}: missing pattern ${id}`)
    }
  }
}

if (errors.length > 0) {
  console.error("[generate-specs] validation failed:")
  for (const e of errors) console.error(" -", e)
  process.exit(1)
}

const body = `// Generated from packages/scene-specs — run: pnpm --filter @innate/scene-catalog generate:specs

export interface SceneSpecRecord {
  content: string
  href: string
  sourcePath: string
  title: string
}

export const sceneSpecContents = ${JSON.stringify(records, null, 2)} as const satisfies Record<string, SceneSpecRecord>
`

fs.writeFileSync(out, body)

const mappingsBody = `// Generated from packages/scene-specs/data — run: pnpm --filter @innate/scene-catalog generate:specs
// AI Agent 可读 mapping：sceneId → 规范文档 / 权威实现 / 各 app 页面。

export interface PatternSceneMapping {
  id: string
  title: string
  route: string
  docHref: string
  docName: string
  category: string
  intent: string
  description: string
  icon: string
  status: string
  authoritativeView: string
  specSource: string
}

export interface SpecificSceneMapping {
  id: string
  title: string
  section: string
  navGroup?: string
  description: string
  icon: string
  supportLevel: string
  primaryPatternId: string | null
}

export interface AppSceneComponentMapping {
  route: string
  page: string
  exampleImport: string
  specSource: string
}

export const patternSceneMappings = ${JSON.stringify(
  scenes.patterns.map((p) => ({
    ...p,
    specSource: `packages/scene-specs/${mappings.patterns[p.id].specFile}`,
  })),
  null,
  2
)} as const satisfies readonly PatternSceneMapping[]

export const specificSceneMappings = ${JSON.stringify(
  scenes.specific,
  null,
  2
)} as const satisfies readonly SpecificSceneMapping[]

export const sceneSectionMeta = ${JSON.stringify(
  scenes.sections,
  null,
  2
)} as const

/** 各 app 的 sceneId → 页面组件 mapping（权威 example 均指向 scene-views） */
export const appSceneComponents = ${JSON.stringify(
  Object.fromEntries(
    appMappingFiles.map((file) => {
      const appMap = readJson(file)
      return [appMap.app, appMap]
    })
  ),
  null,
  2
)} as const
`

fs.writeFileSync(outMappings, mappingsBody)

// ── YAML 双格式（AI Agent / 人类可读；JSON 仍是 codegen 主源）──
const yamlHeader =
  "Generated from JSON twin — run: pnpm --filter @innate/scene-catalog generate:specs\nJSON is the codegen source of truth; YAML is the agent-facing export."
writeYaml(path.join(specsDataDir, "scenes.yaml"), scenes, yamlHeader)
writeYaml(path.join(specsDataDir, "mappings.yaml"), mappings, yamlHeader)

for (const file of appMappingFiles) {
  const appMap = readJson(file)
  const yamlPath = file.replace(/\.json$/, ".yaml")
  writeYaml(
    yamlPath,
    appMap,
    `Generated from ${path.basename(file)} — run: pnpm --filter @innate/scene-catalog generate:specs`
  )
}

console.log("Generated", out)
console.log("Generated", outMappings)
console.log("Generated", path.join(specsDataDir, "scenes.yaml"))
console.log("Generated", path.join(specsDataDir, "mappings.yaml"))
for (const file of appMappingFiles) {
  console.log("Generated", file.replace(/\.json$/, ".yaml"))
}
console.log(
  `Validated ${scenes.patterns.length} patterns, ${scenes.specific.length} specific scenes, ${appMappingFiles.length} app mappings`
)
