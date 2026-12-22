import fs from "node:fs/promises"
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

import {
  SKILLS_ROOT,
  REPO_ROOT as REPO_ROOT_COMMON,
  listSkillDirectories,
} from "./skills-common.mjs"

const RECOMMENDED_SECTIONS = [
  ["## When to use", "## 何时使用"],
  ["## Inputs required", "## 必填输入"],
  ["## Workflow", "## 工作流"],
  ["## Definition of done", "## 完成标准"],
]

const REPO_ROOT = REPO_ROOT_COMMON
const ROOT_SCRIPTS =
  JSON.parse(readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"))
    .scripts ?? {}

/** 技能正文里以这些前缀开头的反引号 token 当作仓内路径校验。 */
const PREFIXED_PATHS = [
  "docs/",
  "packages/",
  "scripts/",
  "shells/",
  "innate-fe-cli/",
]
/** 仓根文件也参与路径校验。 */
const ROOT_FILES = new Set([
  "README.md",
  "AGENTS.md",
  "plugins.registry.yaml",
  "pnpm-workspace.yaml",
  "package.json",
])
/** 空目录 / gitignore 的打包面，克隆后可能不存在，跳过。 */
const SKIP_DIRS = new Set(["domains/", "apps/"])
const COMMAND_PREFIXES = [
  "pnpm",
  "bun",
  "npm",
  "npx",
  "bunx",
  "node",
  "git",
  "gh",
  "bash",
  "sh",
  "powershell",
  "cd",
  "set",
  "test",
  "curl",
  "oxfmt",
  "oxlint",
  "prettier",
  "tsc",
  "vite",
  "next",
  "vitest",
]
const MAX_DESCRIPTION_LENGTH = 900
/** CLI 子命令的事实源 = innate-fe-cli usage 行里的清单。 */
const CLI_USAGE_RE = /用法: innate-fe-cli <([a-z0-9|_-]+)>/
/** examples 检出位置（框架仓内由 clone-reference 自动克隆，gitignored）。 */
const EXAMPLES_CHECKOUT = path.join(REPO_ROOT, "innate-fe-examples")
/**
 * 除 skills/ 以外，agent 同样当事实源读的仓内文档目录。
 * 之前只校验 skills/，packages/scene-specs 的路径漂移因此长期没人发现——
 * spec 里的「参考实现」指针失效，agent 会照着不存在的路径找实现。
 */
const EXTRA_DOC_ROOTS = [path.join(REPO_ROOT, "packages", "scene-specs")]
/** 演进日志按约定「旧条目不改」，记录的是历史状态（含已修掉的旧路径），不参与路径校验。 */
const HISTORICAL_FILES = new Set([
  path.join(SKILLS_ROOT, "skill-system", "evolution-log.md"),
])
/**
 * 场景→组件映射的关键锚点。这些是运行时实测暴露缺口后补上的规则
 * （B / E 两轮各自引入了速查表没列到的组件），删掉任何一条，
 * agent 就会重新掉进「表里没有 → 自由发挥 → 要么造重复件要么自造」的老路。
 */
const SCENE_MAPPING_ANCHORS = [
  ["fe-page/references/scenes.md", "### 表里没列到的，按 category 补"],
  ["fe-page/references/scenes.md", "### 三态与反馈"],
  [
    "fe-page/references/scenes.md",
    "### `Dialog` 与 `AlertDialog` 不是一个东西",
  ],
  // 第 ① 步的查法：index.ts 是 export * 汇总，按组件名 grep 搜不到
  ["fe-page/references/scenes.md", "别按组件名去 grep"],
  ["fe-page/SKILL.md", "才委派 fe-ui"],
]

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
  if (!match) return null
  const lines = match[1].split("\n")
  const fields = {}

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const separator = line.indexOf(":")
    if (separator === -1) continue
    const key = line.slice(0, separator).trim()
    let value = line.slice(separator + 1).trim()

    // YAML 折叠块（description: > / |）；原实现只取到 ">"，长度检查会失真。
    if (key === "description" && (value === ">" || value === "|")) {
      const parts = []
      i += 1
      while (
        i < lines.length &&
        (lines[i].startsWith("  ") || lines[i].trim() === "")
      ) {
        parts.push(lines[i].trim())
        i += 1
      }
      i -= 1
      value = parts.join(" ").trim()
    }

    if (key) fields[key] = value
  }
  return fields
}

async function listMarkdownFiles(dir) {
  const out = []
  const entries = await fs.readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await listMarkdownFiles(full)))
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push(full)
    }
  }
  return out
}

function extractCodeTokens(markdown) {
  const tokens = []
  for (const match of markdown.matchAll(/`([^`\n]+)`/g)) {
    tokens.push(match[1].trim())
  }
  return tokens
}

/**
 * 把反引号 token 归一成仓内路径；不是路径就返回 null。
 * examples/ 是另一个仓，只标记不检查（CI 里没有该检出）。
 */
function toRepoPath(token) {
  const value = token.replace(/[.,;:!?，。；：、]+$/u, "").trim()
  if (!value) return null
  if (value.startsWith("./") || value.startsWith("../")) return null
  if (/[\s*<>{}|$@()…]/u.test(value)) return null
  if (value.includes("://")) return null
  if (COMMAND_PREFIXES.some((p) => value === p || value.startsWith(`${p} `))) {
    return null
  }
  if (SKIP_DIRS.has(value)) return null
  if (value === "examples" || value.startsWith("examples/")) {
    return { value, external: true }
  }
  if (
    !PREFIXED_PATHS.some((prefix) => value.startsWith(prefix)) &&
    !ROOT_FILES.has(value)
  ) {
    return null
  }
  return { value, external: false }
}

function checkPathReferences(markdownFiles) {
  const errors = []
  for (const file of markdownFiles) {
    const content = readFileSync(file, "utf8")
    for (const token of extractCodeTokens(content)) {
      const ref = toRepoPath(token)
      if (!ref || ref.external) continue
      if (!existsSync(path.join(REPO_ROOT, ref.value))) {
        errors.push(
          `${path.relative(REPO_ROOT, file)}: referenced path not found: ${ref.value}`
        )
      }
    }
  }
  return errors
}

function checkCommandReferences(markdownFiles) {
  const errors = []
  for (const file of markdownFiles) {
    const content = readFileSync(file, "utf8")
    for (const token of extractCodeTokens(content)) {
      const run = token.match(/^pnpm run ([a-zA-Z][\w:-]*)$/)
      if (run && !ROOT_SCRIPTS[run[1]]) {
        errors.push(
          `${path.relative(REPO_ROOT, file)}: pnpm run ${run[1]} is not a root script`
        )
      }
      // 裸 dev:<name> 也是根脚本别名；不存在就是漂移（本次修掉的 dev:admin）。
      const bareAlias = token.match(/^(dev:[a-z0-9-]+)$/)
      if (bareAlias && !ROOT_SCRIPTS[bareAlias[1]]) {
        errors.push(
          `${path.relative(REPO_ROOT, file)}: ${bareAlias[1]} is not a root script alias`
        )
      }
    }
  }
  return errors
}

async function checkSkillIndexes(skillNames) {
  const errors = []
  const files = [
    path.join(SKILLS_ROOT, "skill-system", "registry.md"),
    path.join(SKILLS_ROOT, "skill-system", "README.md"),
    path.join(SKILLS_ROOT, "README.md"),
  ]
  for (const file of files) {
    const content = await fs.readFile(file, "utf8")
    const missing = skillNames.filter((name) => !content.includes(name))
    if (missing.length > 0) {
      errors.push(
        `${path.relative(REPO_ROOT, file)}: missing skill(s): ${missing.join(", ")}`
      )
    }
  }
  return errors
}

/**
 * 读 CLI 的子命令清单（事实源 = usage 行）。
 * 返回 null 表示没解析出来——此时不做校验，不误报。
 */
function readCliSubcommands() {
  const file = path.join(
    REPO_ROOT,
    "innate-fe-cli",
    "src",
    "commands",
    "cli.ts"
  )
  if (!existsSync(file)) return null
  const content = readFileSync(file, "utf8")
  const match = content.match(CLI_USAGE_RE)
  if (!match) return null
  const subs = match[1]
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
  return subs.length > 0 ? new Set(subs) : null
}

/** 技能里写错的 CLI 子命令名 —— 之前完全无校验，靠人眼发现。 */
function checkCliSubcommands(markdownFiles, subcommands) {
  const errors = []
  if (!subcommands) return errors
  for (const file of markdownFiles) {
    const content = readFileSync(file, "utf8")
    for (const token of extractCodeTokens(content)) {
      const match = token.match(
        /^(?:bun\s+innate-fe-cli\/src\/index\.ts|innate-fe-cli|innate-fe)\s+([a-z][a-z0-9-]*)/
      )
      if (!match) continue
      const sub = match[1]
      if (!subcommands.has(sub)) {
        errors.push(
          `${path.relative(REPO_ROOT, file)}: 未知的 CLI 子命令: ${sub}`
        )
      }
    }
  }
  return errors
}

/** 列出检出下的全部相对路径（文件 + 目录），用于通配符匹配。 */
function listRelativePaths(root, current = root) {
  const out = []
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue
    const full = path.join(current, entry.name)
    const rel = path.relative(root, full).split(path.sep).join("/")
    out.push(rel)
    if (entry.isDirectory()) out.push(...listRelativePaths(root, full))
  }
  return out
}

/** `*` → 单层通配；只支持单星（仓内路径惯例足够）。 */
function globToRegExp(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/gu, "\\$&")
  return new RegExp(`^${escaped.replace(/\*/gu, "[^/]*")}$`, "u")
}

/**
 * 技能里引用的 examples 路径 —— examples 是另一个仓，之前标 external 不校验，
 * 写错路径只能靠人眼发现。检出存在时硬校验，缺失时降级为 warning。
 * 通配符（如 `*-scene-view.tsx`）要**至少匹配一个文件**，否则同样是死引用。
 */
function checkExamplePaths(markdownFiles) {
  const errors = []
  const warnings = []
  if (!existsSync(EXAMPLES_CHECKOUT)) {
    warnings.push(
      "examples 检出不存在（innate-fe-examples/），跳过 examples 路径校验"
    )
    return { errors, warnings }
  }
  const allPaths = listRelativePaths(EXAMPLES_CHECKOUT)
  for (const file of markdownFiles) {
    if (HISTORICAL_FILES.has(file)) continue
    const content = readFileSync(file, "utf8")
    for (const token of extractCodeTokens(content)) {
      const value = token.replace(/[.,;:!?，。；：、]+$/u, "").trim()
      if (!value.startsWith("examples/")) continue
      // 占位符（<id>）不是具体路径，跳过；带 * 的走通配匹配。
      if (/[<>{}]/u.test(value)) continue
      if (value.includes("*")) {
        const re = globToRegExp(value.replace(/\/+$/u, ""))
        if (!allPaths.some((p) => re.test(p))) {
          errors.push(
            `${path.relative(REPO_ROOT, file)}: examples 通配路径无匹配: ${value}`
          )
        }
        continue
      }
      const rest = value.slice("examples/".length).replace(/\/+$/u, "")
      if (!rest) continue
      if (!existsSync(path.join(EXAMPLES_CHECKOUT, value))) {
        errors.push(
          `${path.relative(REPO_ROOT, file)}: examples 路径不存在: ${value}`
        )
      }
    }
  }
  return { errors, warnings }
}

/**
 * 技能之间的相对链接（./x.md、../y/z.md）——重命名技能目录时最容易静默断链，
 * 之前完全无校验。链到目录（./skill-system/）按存在性判定。
 */
function checkRelativeLinks(markdownFiles) {
  const errors = new Set()
  for (const file of markdownFiles) {
    const content = readFileSync(file, "utf8")
    for (const match of content.matchAll(/\]\((\.{1,2}\/[^)#\s]+)/g)) {
      const rel = match[1]
      const target = path.resolve(path.dirname(file), rel)
      if (!existsSync(target)) {
        errors.add(
          `${path.relative(REPO_ROOT, file)}: 相对链接目标不存在: ${rel}`
        )
      }
    }
  }
  return [...errors]
}

/**
 * 打包面前缀的死指针。
 *
 * `domains/` 在本仓是 gen 复制出来的**打包面**（真实目录），`apps/` 已随示例迁出整体消失。
 * 源码在 examples 仓——所以文档里把源码文件写成 `domains/<plugin>/src/...` 或
 * `apps/<app>/src/...` 就是死指针，agent 会照着找不到实现。
 *
 * 只校验**文件级**指针（含扩展名）：`domains/`、`domains/<id>`、`domains/my-domain`
 * 这类目录/概念引用放行（前者是打包面本身，后者是 gen 的输出名）。
 */
function checkDeadSurfacePaths(markdownFiles) {
  const errors = new Set()
  for (const file of markdownFiles) {
    const content = readFileSync(file, "utf8")
    for (const token of extractCodeTokens(content)) {
      const value = token.replace(/[.,;:!?，。；：、]+$/u, "").trim()
      if (!/^(?:domains|apps)\//u.test(value)) continue
      if (/[\s*<>{}|$@()…]/u.test(value)) continue
      if (!/\.[A-Za-z0-9]+$/u.test(value)) continue
      if (existsSync(path.join(REPO_ROOT, value))) continue
      errors.add(
        `${path.relative(REPO_ROOT, file)}: 死指针（源码在 examples 仓，不在 ${value.split("/")[0]}/）: ${value}`
      )
    }
  }
  return [...errors]
}

/**
 * 触发策略（哪些技能可被模型自动触发）的唯一事实源 = registry.md 的「触发」列。
 * 断言它与各 SKILL.md frontmatter 的 disable-model-invocation 一致。
 */
function checkTriggerPolicy(skillNames) {
  const errors = []
  const warnings = []
  const registry = path.join(SKILLS_ROOT, "skill-system", "registry.md")
  if (!existsSync(registry)) {
    warnings.push("registry.md 缺失，触发策略未校验")
    return { errors, warnings }
  }
  const content = readFileSync(registry, "utf8")
  const policy = new Map()
  for (const line of content.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("|")) continue
    const cells = trimmed
      .replace(/^\|/u, "")
      .replace(/\|$/u, "")
      .split("|")
      .map((c) => c.trim())
    if (cells.length < 5) continue
    const name = cells[0].replace(/`/gu, "")
    if (!skillNames.includes(name)) continue
    const trigger = cells[3]
    if (trigger === "自动" || trigger === "手动") {
      policy.set(name, trigger)
    }
  }
  for (const name of skillNames) {
    const expected = policy.get(name)
    if (!expected) {
      errors.push(`registry.md 缺少技能 ${name} 的「触发」列`)
      continue
    }
    const skillPath = path.join(SKILLS_ROOT, name, "SKILL.md")
    const frontmatter = parseFrontmatter(readFileSync(skillPath, "utf8"))
    const manual =
      frontmatter?.["disable-model-invocation"] === "true" ? "手动" : "自动"
    if (manual !== expected) {
      errors.push(
        `${name}: 触发策略与 registry.md 不一致（registry=${expected}，frontmatter=${manual}）`
      )
    }
  }
  return { errors, warnings }
}

/**
 * 场景→组件的 category 覆盖：scenes.md 的 category 表必须覆盖 showcase
 * `componentRoutes[].category` 的全部分类。
 *
 * 为什么要有这条断言：运行时实测里 B / E 两轮各自引入了速查表没列到的组件
 * （`RadioGroup` / `Dialog` / 三态三件套），agent 只能自由发挥——
 * 补的兜底规则是「按 category 找等价件」，所以**category 层一旦漏了分类，
 * 兜底路径就跟着漏**。showcase 加了新分类而映射表没跟上时，同一个缺口会重演。
 */
function checkSceneCategoryCoverage() {
  const errors = []
  const warnings = []
  const routesPath = path.join(
    EXAMPLES_CHECKOUT,
    "examples/web-showcase/src/app/components/routes.ts"
  )
  const scenesPath = path.join(
    SKILLS_ROOT,
    "fe-page",
    "references",
    "scenes.md"
  )
  if (!existsSync(routesPath)) {
    warnings.push(
      "showcase 路由表不存在（innate-fe-examples/），跳过场景 category 覆盖校验"
    )
    return { errors, warnings }
  }
  const categories = new Set()
  for (const match of readFileSync(routesPath, "utf8").matchAll(
    /category:\s*"([^"]+)"/gu
  )) {
    categories.add(match[1])
  }
  if (categories.size === 0) {
    warnings.push(
      "showcase 路由表里没解析出 category，跳过场景 category 覆盖校验"
    )
    return { errors, warnings }
  }
  const scenes = readFileSync(scenesPath, "utf8")
  // 只认「表里没列到的，按 category 补」这一节里的表：首格是反引号包住的分类名。
  // 表格嵌在有序列表里，行首有缩进。
  const start = scenes.indexOf("### 表里没列到的，按 category 补")
  const section = start === -1 ? "" : scenes.slice(start)
  const mapped = new Set()
  for (const line of section.split("\n")) {
    const cell = line.match(/^\s*\|\s*`([a-z][a-z0-9-]*)`\s*\|/u)
    if (cell) mapped.add(cell[1])
  }
  for (const category of categories) {
    if (!mapped.has(category)) {
      errors.push(
        `fe-page/references/scenes.md: category 表未覆盖 showcase 分类 \`${category}\`（事实源 examples/web-showcase/src/app/components/routes.ts）`
      )
    }
  }
  return { errors, warnings }
}

/**
 * 收集一个目录下所有导出的名字（component 名 + type 名）。
 * 用 `export { ... }` 与 `export function/const/class/type` 两种写法。
 */
function collectExportNames(dir) {
  const names = new Map()
  if (!existsSync(dir)) return names
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".tsx") && !file.endsWith(".ts")) continue
    const source = readFileSync(path.join(dir, file), "utf8")
    for (const match of source.matchAll(/export\s*\{([^}]*)\}/gs)) {
      for (const part of match[1].split(",")) {
        const name = part
          .trim()
          .split(" as ")[0]
          .trim()
          .replace(/^type\s+/u, "")
        if (name) names.set(name, file)
      }
    }
    for (const match of source.matchAll(
      /export\s+(?:function|const|class|type|interface)\s+([A-Za-z][A-Za-z0-9]*)/gu
    )) {
      names.set(match[1], file)
    }
  }
  return names
}

/**
 * `scenes.md` 里的组件名必须**真的能 import**。
 *
 * 为什么查这个：showcase 的 `name` 是**展示名**，跟 `@innate/ui` 的**导出名**不一定一致——
 * 实测过 4 个：showcase 叫 `Chart` / `Sonner` / `Resizable` / `Direction`，
 * 但库里根本没有这四个导出（真实的是 `ChartContainer` / `Toaster` /
 * `ResizablePanelGroup` / `DirectionProvider`）。表里写错的名字，agent 照着
 * `import { Chart } from "@innate/ui"` 会直接编译不过。
 *
 * 顺带把「反引号 = 可 import 的组件名」这条约定钉住。
 */
export function checkSceneComponentNames(options = {}) {
  const errors = []
  const warnings = []
  const scenesPath =
    options.scenesPath ??
    path.join(SKILLS_ROOT, "fe-page", "references", "scenes.md")
  if (!existsSync(scenesPath)) {
    errors.push(`fe-page/references/scenes.md: 文件不存在（${scenesPath}）`)
    return { errors, warnings }
  }
  const known = new Map()
  for (const [source, dir] of [
    [
      "@innate/ui",
      path.join(REPO_ROOT, "packages", "ui", "src", "components", "ui"),
    ],
    [
      "admin-composites",
      path.join(REPO_ROOT, "packages", "admin-composites", "src"),
    ],
  ]) {
    for (const [name, file] of collectExportNames(dir))
      known.set(name, `${source}/${file}`)
  }
  const blocks = path.join(
    REPO_ROOT,
    "packages",
    "scene-catalog",
    "src",
    "scene-blocks.tsx"
  )
  if (existsSync(blocks)) {
    for (const match of readFileSync(blocks, "utf8").matchAll(
      /export\s+function\s+([A-Z][A-Za-z0-9]*)/gu
    )) {
      known.set(match[1], "scene-blocks")
    }
  }
  if (known.size === 0) {
    warnings.push("没解析到任何导出名，跳过场景组件名校验")
    return { errors, warnings }
  }
  const content = readFileSync(scenesPath, "utf8")
  const mentioned = new Set()
  for (const match of content.matchAll(/`([A-Z][A-Za-z0-9]*)`/gu)) {
    mentioned.add(match[1])
  }
  if (mentioned.size === 0) {
    errors.push("scenes.md 里没解析出任何反引号组件名（结构变了？）")
    return { errors, warnings }
  }
  for (const name of mentioned) {
    if (!known.has(name)) {
      errors.push(
        `fe-page/references/scenes.md: \`${name}\` 不是可 import 的名字（@innate/ui / scene-blocks / admin-composites 里都没有这个导出）`
      )
    }
  }
  return { errors, warnings }
}

/**
 * category 表的「典型成员」列必须是 showcase 里真实存在的组件。
 *
 * 为什么是**单向**：表头写的是「典型成员（节选）」——不要求穷尽 showcase 的全部成员。
 * 但**不能有假名、过期名或串类**：那会让 agent 照着一个不存在的东西去选型，
 * 或者在错误的类目里找等价件。
 *
 * 单向的另一面是「表里没列的 showcase 成员不算错」——那是编辑取舍，不是漂移。
 */
export function checkSceneCategoryMembers(options = {}) {
  const errors = []
  const warnings = []
  const scenesPath =
    options.scenesPath ??
    path.join(SKILLS_ROOT, "fe-page", "references", "scenes.md")
  const routesPath =
    options.routesPath ??
    path.join(
      EXAMPLES_CHECKOUT,
      "examples/web-showcase/src/app/components/routes.ts"
    )
  if (!existsSync(scenesPath)) {
    errors.push(`fe-page/references/scenes.md: 文件不存在（${scenesPath}）`)
    return { errors, warnings }
  }
  if (!existsSync(routesPath)) {
    warnings.push(
      "showcase 路由表不存在（innate-fe-examples/），跳过 category 成员校验"
    )
    return { errors, warnings }
  }

  // showcase：slug → category
  const categoryBySlug = new Map()
  for (const match of readFileSync(routesPath, "utf8").matchAll(
    /slug:\s*"([^"]+)"[\s\S]*?category:\s*"([^"]+)"/gu
  )) {
    categoryBySlug.set(match[1], match[2])
  }
  if (categoryBySlug.size === 0) {
    warnings.push("showcase 路由表里没解析出 category，跳过 category 成员校验")
    return { errors, warnings }
  }

  // @innate/ui 的导出名 → showcase slug → category。
  // （showcase 的 `name` 是展示名，可能跟导出名不一致，所以走 slug。）
  const uiExports = collectExportNames(
    path.join(REPO_ROOT, "packages", "ui", "src", "components", "ui")
  )
  const owner = new Map()
  for (const [name, file] of uiExports) {
    const slug = file.replace(/\.(tsx|ts)$/u, "")
    const category = categoryBySlug.get(slug)
    if (category) owner.set(name, category)
  }
  if (owner.size === 0) {
    warnings.push("没解析到 @innate/ui 的导出，跳过 category 成员校验")
    return { errors, warnings }
  }

  // 表：category → 成员名[]
  const scenes = readFileSync(scenesPath, "utf8")
  const start = scenes.indexOf("### 表里没列到的，按 category 补")
  const section = start === -1 ? "" : scenes.slice(start)
  const rows = []
  for (const line of section.split("\n")) {
    const cell = line.match(/^\s*\|\s*`([a-z][a-z0-9-]*)`\s*\|([^|]*)\|/u)
    if (!cell) continue
    const names = [...cell[2].matchAll(/`([A-Za-z][A-Za-z0-9]*)`/gu)].map(
      (m) => m[1]
    )
    rows.push({ category: cell[1], names })
  }
  if (rows.length === 0) {
    errors.push(
      "fe-page/references/scenes.md: category 表里没解析出任何行（表头或结构变了？）"
    )
    return { errors, warnings }
  }

  // 同一个组件名不能同时挂在两个 category 下（串类）
  const seen = new Map()
  for (const row of rows) {
    for (const name of row.names) {
      const previous = seen.get(name)
      if (previous && previous !== row.category) {
        errors.push(
          `fe-page/references/scenes.md: 组件 \`${name}\` 同时挂在 \`${previous}\` 与 \`${row.category}\` 两个 category 下（事实源 examples/web-showcase/src/app/components/routes.ts）`
        )
      }
      seen.set(name, row.category)
    }
  }
  for (const row of rows) {
    for (const name of row.names) {
      if (!owner.has(name)) {
        errors.push(
          `fe-page/references/scenes.md: category \`${row.category}\` 列了库里没有的组件名 \`${name}\`（事实源 packages/ui/src/components/ui/ 与 examples/web-showcase/src/app/components/routes.ts）`
        )
        continue
      }
      const actual = owner.get(name)
      if (actual !== row.category) {
        errors.push(
          `fe-page/references/scenes.md: 组件 \`${name}\` 挂在 \`${row.category}\` 下，但它在 showcase 里属于 \`${actual}\`（事实源 examples/web-showcase/src/app/components/routes.ts）`
        )
      }
    }
  }
  return { errors, warnings }
}

/**
 * 壳侧图标白名单：fe-overview §3 那行把 NAV_ICONS 的名字写死了，
 * 壳改了白名单而技能没跟上 → agent 会选一个壳不认的名字，静默退化成 Plug。
 *
 * 两个方向都要查：
 * - 漏了 → agent 不知道有这个名字，只能瞎猜；
 * - 多写了 → agent 照着选了一个壳里没有的名字，壳里静默退化成 Plug，
 *   插件单独跑时看正常、挂进壳才暴露（Run F 之后补的检查项）。
 *
 * `options` 让单测能注入改坏的文件；默认指向仓内事实源。
 */
export function checkShellIconAllowlist(options = {}) {
  const errors = []
  const navPath =
    options.navPath ??
    path.join(REPO_ROOT, "shells/webshell/src/components/shell-nav.ts")
  const overviewPath =
    options.overviewPath ?? path.join(SKILLS_ROOT, "fe-overview", "SKILL.md")
  if (!existsSync(navPath) || !existsSync(overviewPath)) return errors
  const source = readFileSync(navPath, "utf8")
  const block = source.match(/NAV_ICONS[^=]*=\s*\{([^}]*)\}/u)
  if (!block) {
    errors.push(
      "shells/webshell/src/components/shell-nav.ts: 解析不到 NAV_ICONS（图标白名单的事实源）"
    )
    return errors
  }
  const names = new Set()
  for (const part of block[1].split(",")) {
    const name = part.trim().split(":")[0].trim()
    if (/^[A-Z][A-Za-z0-9]*$/u.test(name)) names.add(name)
  }
  if (names.size === 0) {
    errors.push(
      "shells/webshell/src/components/shell-nav.ts: NAV_ICONS 里没解析出任何图标名"
    )
    return errors
  }
  const overview = readFileSync(overviewPath, "utf8")
  const line = overview
    .split("\n")
    .find((item) => item.includes("壳侧图标白名单"))
  if (!line) {
    errors.push(
      "fe-overview/SKILL.md: 找不到「壳侧图标白名单」那一行（§3 的选型表）"
    )
    return errors
  }
  // 白名单 = 那一行里 `NAV_ICONS` 之后、第一个句号之前的反引号大驼峰
  const tail = line.slice(line.indexOf("NAV_ICONS") + "NAV_ICONS".length)
  const listed = new Set()
  for (const match of tail.split("。")[0].matchAll(/`([A-Z][A-Za-z0-9]*)`/gu)) {
    listed.add(match[1])
  }
  if (listed.size === 0) {
    errors.push(
      "fe-overview/SKILL.md: 壳侧图标白名单那一行里解析不出图标名（格式漂了？）"
    )
    return errors
  }
  for (const name of names) {
    if (!listed.has(name)) {
      errors.push(
        `fe-overview/SKILL.md: 壳侧图标白名单漏了 \`${name}\`（事实源 shells/webshell/src/components/shell-nav.ts 的 NAV_ICONS）`
      )
    }
  }
  for (const name of listed) {
    if (!names.has(name)) {
      errors.push(
        `fe-overview/SKILL.md: 壳侧图标白名单多写了 \`${name}\`（事实源 shells/webshell/src/components/shell-nav.ts 的 NAV_ICONS 里没有这个名字，选了会在壳里静默退化成 \`Plug\`）`
      )
    }
  }
  return errors
}

/**
 * 场景速查表的 catalog 列 = scene-view 的实际组合。
 *
 * 为什么要有这条断言：那张表是 agent 写 demo 时照着抄的清单，
 * 一旦 demo 改了（换块、删块）而表没跟上，agent 就会照着过时组合写——
 * 静态评审看不出来（文档读起来处处都对），只有真去比对 scene-view 才能发现。
 * 实测就发现过：catalog 列 7 个场景**全部**与实际实现不符，
 * 连 `MetricCards` / `TableCard` / `InfoListCard` 这些块都用错了场景。
 *
 * 比对两个维度：
 * 1. L2/L3 块（scene-blocks 的导出）——名字要一一对上；
 * 2. L1 primitive（@innate/ui 的导入）——按「族」记（`Card` 覆盖 `CardHeader`），
 *    族下面多写几个子件不算错，但族本身不能漏、也不能写没有的。
 *
 * `options` 让单测能注入改坏的文件；默认指向仓内事实源。
 */
export function checkSceneCatalogColumn(options = {}) {
  const errors = []
  const scenesPath =
    options.scenesPath ??
    path.join(SKILLS_ROOT, "fe-page", "references", "scenes.md")
  const viewsRoot =
    options.viewsRoot ??
    path.join(REPO_ROOT, "packages", "scene-catalog", "src")
  const blocksPath =
    options.blocksPath ?? path.join(viewsRoot, "scene-blocks.tsx")
  if (!existsSync(scenesPath)) {
    errors.push(`fe-page/references/scenes.md: 文件不存在（${scenesPath}）`)
    return errors
  }
  if (!existsSync(blocksPath)) {
    errors.push(
      `packages/scene-catalog/src/scene-blocks.tsx: 文件不存在（${blocksPath}）`
    )
    return errors
  }

  // 已知 L2/L3 块 = scene-blocks.tsx 的导出
  const knownBlocks = new Set()
  for (const match of readFileSync(blocksPath, "utf8").matchAll(
    /export\s+function\s+([A-Z][A-Za-z0-9]*)/gu
  )) {
    knownBlocks.add(match[1])
  }
  if (knownBlocks.size === 0) {
    errors.push(
      "packages/scene-catalog/src/scene-blocks.tsx: 一个块导出都没解析到（格式漂了？）"
    )
    return errors
  }

  // 表头驱动的解析：先认表头（列里带 catalog），再按同样的列数读数据行。
  // 不用宽松正则满地匹配——文档里还有别的表（category 表是缩进在列表里的），
  // 宽松匹配会把它们也当成场景行吃进来。
  const cells = parseSceneCatalogTable(readFileSync(scenesPath, "utf8"))
  if (cells.size === 0) {
    errors.push(
      "fe-page/references/scenes.md: 没解析出任何场景行（速查表的表头或结构变了？）"
    )
    return errors
  }

  const blocksRe =
    /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*"[^"]*scene-blocks"/gu
  const uiRe = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*"@innate\/ui"/gu
  for (const [scene, cell] of cells) {
    const files = sceneViewFiles(viewsRoot, scene)
    if (files.length === 0) continue
    const used = new Set()
    const usedUi = new Set()
    for (const file of files) {
      const source = readFileSync(file, "utf8")
      for (const match of source.matchAll(blocksRe)) {
        for (const part of match[1].split(",")) {
          const name = part.trim().split(" as ")[0].trim()
          if (name) used.add(name)
        }
      }
      for (const match of source.matchAll(uiRe)) {
        for (const part of match[1].split(",")) {
          const raw = part.trim().split(" as ")[0].trim()
          // 纯类型导入（`type ChartConfig`）不是组件，不参与组件比对
          if (raw.startsWith("type ")) continue
          const name = raw.replace(/^type\s+/u, "")
          // cn 是工具函数，不是 primitive
          if (/^[A-Z][A-Za-z0-9]*$/u.test(name)) usedUi.add(name)
        }
      }
    }

    // catalog 单元格里反引号包住的名字：块名 / L1 族名
    const listed = new Set()
    for (const match of cell.matchAll(/`([A-Z][A-Za-z0-9]*)`/gu)) {
      listed.add(match[1])
    }

    for (const block of used) {
      if (!listed.has(block)) {
        errors.push(
          `fe-page/references/scenes.md: 场景 \`${scene}\` 的 catalog 列漏了它实际用的块 \`${block}\`（事实源 packages/scene-catalog/src/scene-views/）`
        )
      }
    }
    for (const block of knownBlocks) {
      if (!used.has(block) && listed.has(block)) {
        errors.push(
          `fe-page/references/scenes.md: 场景 \`${scene}\` 的 catalog 列写了它**没用**的块 \`${block}\`（过时项；事实源 packages/scene-catalog/src/scene-views/）`
        )
      }
    }

    // L1 按「族」比对：列里写 `Card` 能覆盖 `CardHeader`；
    // 但列里写一个场景压根没用到的族，同样是漂移。
    const listedUi = [...listed].filter((name) => !knownBlocks.has(name))
    for (const name of usedUi) {
      if (!listedUi.some((family) => name.startsWith(family))) {
        errors.push(
          `fe-page/references/scenes.md: 场景 \`${scene}\` 的 catalog 列漏了它实际用的 L1 组件 \`${name}\`（事实源 packages/scene-catalog/src/scene-views/）`
        )
      }
    }
    for (const family of listedUi) {
      if (![...usedUi].some((name) => name.startsWith(family))) {
        errors.push(
          `fe-page/references/scenes.md: 场景 \`${scene}\` 的 catalog 列写了它**没用**的 L1 组件 \`${family}\`（过时项；事实源 packages/scene-catalog/src/scene-views/）`
        )
      }
    }
  }
  return errors
}

/**
 * 速查表里那张场景表 → Map<场景 id, catalog 列文本>。
 * 表头驱动：认列里带 "catalog" 的那张表，之后按它的列数读数据行。
 */
function parseSceneCatalogTable(content) {
  const cells = new Map()
  let columns = null
  for (const line of content.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("|")) {
      if (columns && trimmed !== "") break
      continue
    }
    const parts = trimmed
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim())
    if (parts.every((cell) => /^-+$/u.test(cell))) continue // 分隔行
    if (columns === null) {
      if (parts.some((cell) => cell.includes("catalog"))) columns = parts
      continue
    }
    if (parts.length !== columns.length) break
    const id = parts[0].match(/`([a-z-]+)`/u)
    if (!id) continue
    cells.set(id[1], parts[2])
  }
  return cells
}

/** 场景 id → 它对应的 scene-view 源文件（dashboard 是目录，其余是单文件）。 */
function sceneViewFiles(viewsRoot, scene) {
  const dir = path.join(viewsRoot, "scene-views")
  const single = path.join(dir, `${scene}-scene-view.tsx`)
  if (existsSync(single)) return [single]
  const sub = path.join(dir, scene)
  if (!existsSync(sub)) return []
  return readdirSync(sub)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => path.join(sub, file))
}

/**
 * 场景→组件映射的规则锚点还在不在（见 SCENE_MAPPING_ANCHORS）。
 * 这些规则是行为层补出来的，静态评审看不出来，只能靠断言钉住。
 */
function checkSceneMappingAnchors() {
  const errors = []
  for (const [relative, anchor] of SCENE_MAPPING_ANCHORS) {
    const file = path.join(SKILLS_ROOT, relative)
    if (!existsSync(file)) {
      errors.push(`${relative}: 文件缺失，无法校验规则锚点`)
      continue
    }
    if (!readFileSync(file, "utf8").includes(anchor)) {
      errors.push(`${relative}: 缺少规则锚点「${anchor}」`)
    }
  }
  return errors
}

async function validateSkill(skillName) {
  const errors = []
  const warnings = []
  const skillPath = path.join(SKILLS_ROOT, skillName, "SKILL.md")
  let content
  try {
    content = await fs.readFile(skillPath, "utf8")
  } catch {
    return {
      errors: [],
      warnings: [
        `Skipping ${skillName}: no SKILL.md (remove empty skill folder)`,
      ],
    }
  }

  const frontmatter = parseFrontmatter(content)
  if (!frontmatter) {
    errors.push("Missing valid YAML frontmatter")
  } else {
    if (!frontmatter.name) errors.push("Frontmatter missing `name`")
    if (!frontmatter.description)
      errors.push("Frontmatter missing `description`")
    else {
      const length = frontmatter.description.replace(/\s+/g, " ").trim().length
      if (length > MAX_DESCRIPTION_LENGTH) {
        warnings.push(
          `description is ${length} chars (recommended <= ${MAX_DESCRIPTION_LENGTH})`
        )
      }
    }
  }

  for (const alternatives of RECOMMENDED_SECTIONS) {
    if (!alternatives.some((section) => content.includes(section))) {
      warnings.push(
        `Missing recommended section: ${alternatives[0]} (or ${alternatives[1]})`
      )
    }
  }

  return { errors, warnings }
}

async function main() {
  const skills = await listSkillDirectories()
  const failures = []
  const allWarnings = []

  for (const skill of skills) {
    const { errors, warnings } = await validateSkill(skill)
    if (errors.length > 0) failures.push({ skill, errors })
    if (warnings.length > 0) allWarnings.push({ skill, warnings })
  }

  // 漂移检查：扫每个技能目录下的全部 Markdown。
  const markdownFiles = (
    await Promise.all(
      skills.map((skill) => listMarkdownFiles(path.join(SKILLS_ROOT, skill)))
    )
  ).flat()
  const triggerCheck = checkTriggerPolicy(skills)
  const exampleCheck = checkExamplePaths(markdownFiles)
  const sceneCategoryCheck = checkSceneCategoryCoverage()
  const sceneMemberCheck = checkSceneCategoryMembers()
  const sceneNameCheck = checkSceneComponentNames()
  const crossChecks = [
    ...checkPathReferences(markdownFiles),
    ...checkCommandReferences(markdownFiles),
    ...checkCliSubcommands(markdownFiles, readCliSubcommands()),
    ...checkRelativeLinks(markdownFiles),
    ...checkDeadSurfacePaths(markdownFiles),
    ...(await checkSkillIndexes(skills)),
    ...triggerCheck.errors,
    ...exampleCheck.errors,
    ...checkSceneMappingAnchors(),
    ...sceneCategoryCheck.errors,
    ...sceneMemberCheck.errors,
    ...sceneNameCheck.errors,
    ...checkSceneCatalogColumn(),
    ...checkShellIconAllowlist(),
  ]
  if (crossChecks.length > 0) {
    failures.push({ skill: "repo-drift", errors: crossChecks })
  }
  if (triggerCheck.warnings.length > 0) {
    allWarnings.push({
      skill: "trigger-policy",
      warnings: triggerCheck.warnings,
    })
  }
  if (exampleCheck.warnings.length > 0) {
    allWarnings.push({
      skill: "examples-paths",
      warnings: exampleCheck.warnings,
    })
  }
  if (sceneCategoryCheck.warnings.length > 0) {
    allWarnings.push({
      skill: "scene-category",
      warnings: sceneCategoryCheck.warnings,
    })
  }
  if (sceneMemberCheck.warnings.length > 0) {
    allWarnings.push({
      skill: "scene-category-members",
      warnings: sceneMemberCheck.warnings,
    })
  }
  if (sceneNameCheck.warnings.length > 0) {
    allWarnings.push({
      skill: "scene-component-names",
      warnings: sceneNameCheck.warnings,
    })
  }

  // 场景规范（packages/scene-specs）同样当事实源校验：路径 + 相对链接 + examples 路径。
  // 只跑这三项——spec 不写 CLI 子命令与根脚本别名，跑那两项纯属误报。
  const specMarkdown = (
    await Promise.all(EXTRA_DOC_ROOTS.map((dir) => listMarkdownFiles(dir)))
  ).flat()
  const specExampleCheck = checkExamplePaths(specMarkdown)
  const specChecks = [
    ...checkPathReferences(specMarkdown),
    ...checkRelativeLinks(specMarkdown),
    ...checkDeadSurfacePaths(specMarkdown),
    ...specExampleCheck.errors,
  ]
  if (specChecks.length > 0) {
    failures.push({ skill: "scene-specs-drift", errors: specChecks })
  }
  if (specExampleCheck.warnings.length > 0) {
    allWarnings.push({
      skill: "scene-specs-paths",
      warnings: specExampleCheck.warnings,
    })
  }

  if (allWarnings.length > 0) {
    console.log("Warnings:")
    for (const entry of allWarnings) {
      console.log(`\n${entry.skill}`)
      for (const warning of entry.warnings) {
        console.log(`- ${warning}`)
      }
    }
  }

  if (failures.length === 0) {
    console.log(`\nValidated ${skills.length} skill(s): OK`)
    console.log(
      "  检查项：仓内路径 · 根脚本别名 · CLI 子命令 · 相对链接 · examples 路径 · 索引 · 触发策略 · 打包面死指针 · 场景规范路径 · 场景 category 覆盖 · 场景 category 成员真实 · 场景组件名可 import · 场景映射规则锚点 · 场景 catalog 列对齐 · 壳侧图标白名单"
    )
    console.log("  注意：examples 检出缺失时该项会降级为 warning，不算通过")
    return
  }

  for (const failure of failures) {
    console.log(`\n${failure.skill}`)
    for (const error of failure.errors) {
      console.log(`- ${error}`)
    }
  }
  process.exitCode = 1
}

// 直接跑才做全量校验；被单测 import 时只取函数。
// （导出检查函数是为了让单测能注入改坏的文件做负向验证。）
// 注意要比较 realpath：macOS 上 /var/folders 等是 symlink，
// node 的 argv[1] 不解析 symlink，import.meta.url 却是 realpath——
// 直接比字符串会在软链路径下误判成「不是入口」，脚本静默不执行。
const invokedDirectly = (() => {
  const arg = process.argv[1]
  if (!arg) return false
  try {
    return (
      realpathSync(path.resolve(arg)) ===
      realpathSync(fileURLToPath(import.meta.url))
    )
  } catch {
    return false
  }
})()
if (invokedDirectly) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
