/**
 * skills/ 门禁测试：目录清单、validate 通过、install 产物完整。
 * 跑法：bun test skills-scripts/（ci:check 的 scripts 单测自动覆盖）。
 */
import { describe, expect, it } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

import {
  listSkillDirectories,
  REPO_ROOT,
  SKILLS_ROOT,
} from "./skills-common.mjs"
import {
  checkSceneCatalogColumn,
  checkSceneCategoryMembers,
  checkSceneComponentNames,
  checkShellIconAllowlist,
} from "./skills-validate.mjs"

const SCRIPTS_ROOT = path.dirname(fileURLToPath(import.meta.url))

/** 端到端负向测试要拷的仓内路径——少拷一个就会多出一条无关的路径报错。 */
const TEMP_REPO_PATHS = [
  "skills",
  "skills-scripts",
  "docs",
  "scripts",
  "packages/scene-specs",
  "packages/scene-catalog/src",
  "packages/plugin-protocol",
  "packages/ui",
  "packages/admin-composites",
  "shells/webshell",
  "innate-fe-cli",
  "package.json",
  "plugins.registry.yaml",
  "pnpm-workspace.yaml",
  "README.md",
  "AGENTS.md",
]

/** 临时文件 + 用完即删。 */
function withTempFile(content, name, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skills-fixture-"))
  try {
    const file = path.join(dir, name)
    fs.writeFileSync(file, content)
    return fn(file)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

/** 拷贝整个仓（只要校验器读得到的那部分），改坏一处，跑完即删。 */
function withTempRepo(mutate, fn) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "skills-repo-"))
  try {
    for (const relative of TEMP_REPO_PATHS) {
      copyRecursive(path.join(REPO_ROOT, relative), path.join(temp, relative))
    }
    mutate(temp)
    return fn(temp)
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
}

/** 拷贝时跳过的目录——node_modules 里全是软链，拷进来又慢又没用。 */
const SKIP_COPY_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".turbo",
  "coverage",
])

function copyRecursive(source, destination) {
  const stat = fs.statSync(source)
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true })
    for (const entry of fs.readdirSync(source)) {
      if (SKIP_COPY_DIRS.has(entry)) continue
      copyRecursive(path.join(source, entry), path.join(destination, entry))
    }
    return
  }
  if (stat.isSymbolicLink()) return
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  fs.copyFileSync(source, destination)
}

/** 改速查表里某个场景行的 catalog 单元格（第 3 列）。 */
function mutateCatalogCell(content, sceneId, mutate) {
  const lines = content.split("\n")
  const index = lines.findIndex(
    (line) => line.trim().startsWith("|") && line.includes(`\`${sceneId}\``)
  )
  if (index === -1) throw new Error(`速查表里找不到场景 \`${sceneId}\` 的行`)
  const parts = lines[index].split("|").map((cell) => cell.trim())
  parts[3] = mutate(parts[3])
  lines[index] = `| ${parts.slice(1, 5).join(" | ")} |`
  return lines.join("\n")
}

/** 改 fe-overview 里「壳侧图标白名单」那一行。 */
function mutateIconWhitelist(content, mutate) {
  const lines = content.split("\n")
  const index = lines.findIndex((line) => line.includes("壳侧图标白名单"))
  if (index === -1) throw new Error("fe-overview 里找不到壳侧图标白名单那一行")
  lines[index] = mutate(lines[index])
  return lines.join("\n")
}

/** 改「按 category 补」那张表里某个 category 行的成员列（第 2 列）。 */
function mutateCategoryRow(content, category, mutate) {
  const lines = content.split("\n")
  const index = lines.findIndex(
    (line) =>
      /^\s*\|\s*`[a-z][a-z0-9-]*`\s*\|/.test(line) &&
      line.includes(`\`${category}\``)
  )
  if (index === -1) throw new Error(`category 表里找不到 ${category} 行`)
  const indent = lines[index].match(/^\s*/u)[0]
  const parts = lines[index].split("|").map((cell) => cell.trim())
  parts[2] = mutate(parts[2])
  lines[index] = `${indent}| ${parts.slice(1, 5).join(" | ")} |`
  return lines.join("\n")
}

const EXPECTED_SKILLS = [
  "fe-bootstrap",
  "fe-merge",
  "fe-overview",
  "fe-page",
  "fe-plan",
  "fe-profiles",
  "fe-starter",
  "fe-ui",
  "fe-verify",
  "innate-fe-cli",
]

describe("skills 目录（事实源）", () => {
  it("技能清单与 registry 一致（含 fe-plan / fe-page，排除 skill-system）", async () => {
    const skills = (await listSkillDirectories()).slice().sort()
    expect(skills).toEqual(EXPECTED_SKILLS)
  })

  it("每个技能都有 SKILL.md", () => {
    for (const skill of EXPECTED_SKILLS) {
      expect(fs.existsSync(path.join(SKILLS_ROOT, skill, "SKILL.md"))).toBe(
        true
      )
    }
  })

  it("README（技能清单 + 安装说明）与 skill-system/ 都在", () => {
    expect(fs.existsSync(path.join(SKILLS_ROOT, "README.md"))).toBe(true)
    expect(
      fs.existsSync(path.join(SKILLS_ROOT, "skill-system", "registry.md"))
    ).toBe(true)
    expect(
      fs.existsSync(path.join(SKILLS_ROOT, "skill-system", "skill-routing.md"))
    ).toBe(true)
  })
})

describe("skills-validate.mjs", () => {
  it("校验通过（路径 / 根脚本 / 索引无漂移）", () => {
    const r = spawnSync(
      "node",
      [path.join(SCRIPTS_ROOT, "skills-validate.mjs")],
      {
        cwd: REPO_ROOT,
        encoding: "utf8",
      }
    )
    expect(r.stdout).toContain("OK")
    expect(r.status).toBe(0)
  })

  it("场景 category 覆盖：映射表盖住 showcase 的全部分类", () => {
    // 运行时实测暴露过「速查表被当成白名单」的缺口，补的兜底是「按 category 找等价件」。
    // showcase 加了新分类而映射表没跟上 → 兜底路径跟着漏 → 这里必须报出来。
    const routes = path.join(
      REPO_ROOT,
      "innate-fe-examples/examples/web-showcase/src/app/components/routes.ts"
    )
    if (!fs.existsSync(routes)) return // 检出缺失 → 校验器降级为 warning，跳过
    const categories = new Set()
    for (const m of fs
      .readFileSync(routes, "utf8")
      .matchAll(/category:\s*"([^"]+)"/gu)) {
      categories.add(m[1])
    }
    expect(categories.size).toBeGreaterThan(0)
    const scenes = fs.readFileSync(
      path.join(SKILLS_ROOT, "fe-page/references/scenes.md"),
      "utf8"
    )
    for (const category of categories) {
      expect(scenes).toContain(`\`${category}\``)
    }
  })

  it("场景映射规则锚点还在（fail back 三步走 / 三态 / Dialog vs AlertDialog）", () => {
    const anchors = [
      ["fe-page/references/scenes.md", "### 表里没列到的，按 category 补"],
      ["fe-page/references/scenes.md", "### 三态与反馈"],
      [
        "fe-page/references/scenes.md",
        "### `Dialog` 与 `AlertDialog` 不是一个东西",
      ],
      ["fe-page/references/scenes.md", "别按组件名去 grep"],
      ["fe-page/SKILL.md", "才委派 fe-ui"],
    ]
    for (const [relative, anchor] of anchors) {
      const content = fs.readFileSync(path.join(SKILLS_ROOT, relative), "utf8")
      expect(content).toContain(anchor)
    }
  })
})

describe("场景组件名断言（可 import 才算数）", () => {
  const scenesPath = path.join(SKILLS_ROOT, "fe-page/references/scenes.md")

  it("真实现状：scenes.md 里的组件名都能 import", () => {
    expect(checkSceneComponentNames().errors).toEqual([])
  })

  it("负向：写一个库里没有的名字 → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = original.replace("`Badge`", "`Badge` `FakeWidget`")
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const { errors } = checkSceneComponentNames({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("`FakeWidget` 不是可 import 的名字")
    })
  })

  it("负向：把 showcase 的展示名当导出名 → 报错（Chart 不是导出，是 ChartContainer）", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = original.replace("`ChartContainer`", "`Chart`")
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const { errors } = checkSceneComponentNames({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("`Chart` 不是可 import 的名字")
    })
  })
})

describe("场景 category 成员断言（防串类 / 防假名）", () => {
  const scenesPath = path.join(SKILLS_ROOT, "fe-page/references/scenes.md")

  it("真实现状：category 表的成员名都真实存在且归类正确", () => {
    expect(checkSceneCategoryMembers().errors).toEqual([])
  })

  it("负向：列一个库里没有的名字 → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCategoryRow(
      original,
      "actions",
      (cell) => `${cell} \`FakeWidget\``
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const { errors } = checkSceneCategoryMembers({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("列了库里没有的组件名 `FakeWidget`")
    })
  })

  it("负向：把成员挂到错的 category → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCategoryRow(
      original,
      "forms",
      (cell) => `${cell} \`Badge\``
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const { errors } = checkSceneCategoryMembers({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("`Badge` 挂在 `forms` 下")
    })
  })

  it("负向：同一个组件挂到两个 category → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCategoryRow(
      original,
      "forms",
      (cell) => `${cell} \`Button\``
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const { errors } = checkSceneCategoryMembers({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("同时挂在")
    })
  })
})

describe("场景 catalog 列断言（防漂移）", () => {
  const scenesPath = path.join(SKILLS_ROOT, "fe-page/references/scenes.md")

  it("真实现状：catalog 列与 scene-view 逐场景对齐", () => {
    expect(checkSceneCatalogColumn()).toEqual([])
  })

  it("负向：catalog 列漏掉实际用的块 → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCatalogCell(original, "workspace-list", (cell) =>
      cell.replace("`TableCard`", "")
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const errors = checkSceneCatalogColumn({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("漏了它实际用的块 `TableCard`")
    })
  })

  it("负向：catalog 列写了没用过的块 → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCatalogCell(
      original,
      "record-detail",
      (cell) => `${cell} \`MetricCards\``
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const errors = checkSceneCatalogColumn({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("写了它**没用**的块 `MetricCards`")
    })
  })

  it("负向：catalog 列漏掉实际用的 L1 组件 → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCatalogCell(original, "approval-review", (cell) =>
      cell.replace("`Textarea`", "")
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const errors = checkSceneCatalogColumn({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("漏了它实际用的 L1 组件 `Textarea`")
    })
  })

  it("负向：catalog 列写了没用过的 L1 组件 → 报错", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = mutateCatalogCell(
      original,
      "integration-health",
      (cell) => `${cell} \`Slider\``
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const errors = checkSceneCatalogColumn({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("写了它**没用**的 L1 组件 `Slider`")
    })
  })

  it("负向：速查表结构坏掉（表头没了）→ 报错而不是静默放过", () => {
    const original = fs.readFileSync(scenesPath, "utf8")
    const broken = original.replace("catalog（L3 demo）", "（L3 demo）")
    expect(broken).not.toBe(original)
    withTempFile(broken, "scenes.md", (file) => {
      const errors = checkSceneCatalogColumn({ scenesPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("没解析出任何场景行")
    })
  })

  it("端到端：改坏速查表 → 整仓校验退出码非 0 并点名那个场景", () => {
    withTempRepo(
      (temp) => {
        const file = path.join(temp, "skills/fe-page/references/scenes.md")
        const original = fs.readFileSync(file, "utf8")
        fs.writeFileSync(
          file,
          mutateCatalogCell(original, "workspace-list", (cell) =>
            cell.replace("`TableCard`", "")
          )
        )
      },
      (temp) => {
        const result = spawnSync(
          "node",
          [path.join(temp, "skills-scripts/skills-validate.mjs")],
          { cwd: temp, encoding: "utf8" }
        )
        expect(result.status).not.toBe(0)
        expect(result.stdout).toContain("漏了它实际用的块 `TableCard`")
      }
    )
  }, 120_000)
})

describe("壳侧图标白名单断言（防漂移）", () => {
  const overviewPath = path.join(SKILLS_ROOT, "fe-overview", "SKILL.md")

  it("真实现状：白名单与 NAV_ICONS 两侧一致", () => {
    expect(checkShellIconAllowlist()).toEqual([])
  })

  it("负向：fe-overview 漏一个图标名 → 报错", () => {
    const original = fs.readFileSync(overviewPath, "utf8")
    const broken = mutateIconWhitelist(original, (line) =>
      line.replace("`Monitor`", "")
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "SKILL.md", (file) => {
      const errors = checkShellIconAllowlist({ overviewPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("白名单漏了 `Monitor`")
    })
  })

  it("负向：fe-overview 多写一个图标名 → 报错（选了在壳里会静默退化）", () => {
    const original = fs.readFileSync(overviewPath, "utf8")
    const broken = mutateIconWhitelist(original, (line) =>
      line.replace("`Monitor`", "`Monitor` `Zap`")
    )
    expect(broken).not.toBe(original)
    withTempFile(broken, "SKILL.md", (file) => {
      const errors = checkShellIconAllowlist({ overviewPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("白名单多写了 `Zap`")
    })
  })

  it("负向：白名单那一行被删了 → 报错而不是静默放过", () => {
    const original = fs.readFileSync(overviewPath, "utf8")
    const broken = original
      .split("\n")
      .filter((line) => !line.includes("壳侧图标白名单"))
      .join("\n")
    expect(broken).not.toBe(original)
    withTempFile(broken, "SKILL.md", (file) => {
      const errors = checkShellIconAllowlist({ overviewPath: file })
      expect(errors.length).toBeGreaterThan(0)
      expect(errors.join("\n")).toContain("找不到「壳侧图标白名单」那一行")
    })
  })
})

describe("skills-install.mjs", () => {
  it("安装产物完整（全部技能 + README 指回事实源）", () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "skills-test-"))
    try {
      const target = path.join(tempRoot, "skills-target")
      const r = spawnSync(
        "node",
        [path.join(SCRIPTS_ROOT, "skills-install.mjs"), "--target", target],
        { cwd: REPO_ROOT, encoding: "utf8" }
      )
      expect(r.status).toBe(0)

      const installed = fs
        .readdirSync(target)
        .filter((name) => name !== "README.md")
      expect(installed.sort()).toEqual(EXPECTED_SKILLS)
      for (const skill of EXPECTED_SKILLS) {
        fs.accessSync(path.join(target, skill, "SKILL.md"))
      }
      fs.accessSync(path.join(target, "fe-page", "references", "scenes.md"))
      fs.accessSync(
        path.join(target, "fe-plan", "references", "plan-template.md")
      )
      fs.accessSync(
        path.join(target, "fe-overview", "references", "repo-map.md")
      )
      // 安装副本的 README 指回事实源
      const readme = fs.readFileSync(path.join(target, "README.md"), "utf8")
      expect(readme).toContain("事实源")
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true })
    }
  })
})
