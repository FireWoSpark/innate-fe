import { describe, expect, it } from "bun:test"
import { buildScaffold, type ScaffoldOptions } from "./scaffold"

const base: ScaffoldOptions = {
  dir: "/tmp/demo",
  name: "demo-app",
  template: "iframe",
  registry: "http://127.0.0.1:4873",
  port: 4003,
  uiVersion: "^0.1.9",
  cliVersion: "^0.1.5",
}

function byPath(files: { path: string; content: string }[], p: string) {
  const hit = files.find((f) => f.path === p)
  if (!hit) throw new Error(`缺文件: ${p}`)
  return hit.content
}

describe("buildScaffold · iframe 模板", () => {
  const files = buildScaffold(base)
  const paths = files.map((f) => f.path)

  it("关键文件齐", () => {
    for (const p of [
      "package.json",
      "pnpm-workspace.yaml",
      "tsconfig.json",
      "next.config.ts",
      "postcss.config.mjs",
      "plugin.json",
      ".npmrc",
      ".gitignore",
      "README.md",
      "src/app/layout.tsx",
      "src/app/page.tsx",
      "src/styles/globals.css",
    ]) {
      expect(paths).toContain(p)
    }
  })

  it("package.json 带 @innate/ui、CLI、packageManager 与 dev/build 脚本", () => {
    const pkg = JSON.parse(byPath(files, "package.json"))
    expect(pkg.name).toBe("demo-app")
    expect(pkg.dependencies["@innate/ui"]).toBe("^0.1.9")
    expect(pkg.devDependencies["@innate/innate-fe-cli"]).toBe("^0.1.5")
    // @types/node 缺了 Next 会在 build 时自动补装（慢 + 改锁文件）
    expect(pkg.devDependencies["@types/node"]).toBeDefined()
    expect(pkg.packageManager).toMatch(/^pnpm@/)
    expect(pkg.scripts.dev).toContain("--port 4003")
    expect(pkg.scripts.build).toContain("next build")
  })

  it("plugin.json 是 innate.plugin.v1 且指向 /plugins/<id>/", () => {
    const manifest = JSON.parse(byPath(files, "plugin.json"))
    expect(manifest.protocol).toBe("innate.plugin.v1")
    expect(manifest.kind).toBe("iframe")
    expect(manifest.iframeSrc).toBe("/plugins/demo-app/index.html")
  })

  it(".npmrc 写 @innate 作用域行", () => {
    const npmrc = byPath(files, ".npmrc")
    expect(npmrc).toContain("@innate:registry=http://127.0.0.1:4873")
  })

  it("next.config 有 transpilePackages 与 basePath 支持", () => {
    const cfg = byPath(files, "next.config.ts")
    expect(cfg).toContain('transpilePackages: ["@innate/ui"]')
    expect(cfg).toContain("PLUGIN_BASE_PATH")
  })

  it("tsconfig 一次就对（Next 16 build 不会再就地修补）", () => {
    const tsconfig = JSON.parse(byPath(files, "tsconfig.json"))
    // Next 会校验并就地改 jsx / include；构建中途被改就会打断预渲染
    expect(tsconfig.compilerOptions.jsx).toBe("react-jsx")
    expect(tsconfig.include).toContain(".next/types/**/*.ts")
    expect(tsconfig.include).toContain("next-env.d.ts")
    expect(tsconfig.compilerOptions.plugins).toEqual([{ name: "next" }])
  })

  it("样式入口引 @innate/ui/globals.css", () => {
    expect(byPath(files, "src/styles/globals.css")).toContain(
      '@import "@innate/ui/globals.css"'
    )
  })
})

describe("buildScaffold · domain 模板", () => {
  const files = buildScaffold({ ...base, template: "domain" })
  const paths = files.map((f) => f.path)

  it("不生成 Next 那一套（domain 编译进壳）", () => {
    expect(paths).not.toContain("next.config.ts")
    expect(paths).not.toContain("plugin.json")
    expect(paths).toContain("src/domain.ts")
  })

  it("README 说明怎么挂到宿主仓", () => {
    const readme = byPath(files, "README.md")
    expect(readme).toContain("plugins.registry.yaml")
    expect(readme).toContain("domains:")
  })
})

describe("buildScaffold · 确定性", () => {
  it("同样的入参产出同样的文件", () => {
    expect(buildScaffold(base)).toEqual(buildScaffold(base))
  })
})
