import { afterAll, describe, expect, it } from "bun:test"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  applyCompatPatches,
  fixAliases,
  listShadcnComponents,
} from "./shadcn"

const tmp = mkdtempSync(join(tmpdir(), "innate-fe-cli-shadcn-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

function uiDir(name: string): string {
  const dir = join(tmp, name)
  mkdirSync(dir, { recursive: true })
  return dir
}

describe("listShadcnComponents", () => {
  it("跳过测试文件、自研文件与非 tsx", () => {
    const dir = uiDir("list")
    for (const f of [
      "button.tsx",
      "sheet.tsx",
      "accordion.tsx",
      "locale-provider.tsx",
      "locale-selector.tsx",
      "direction.tsx",
      "domain-page-layout.tsx",
      "locale-provider.test.tsx",
      "README.md",
    ]) {
      writeFileSync(join(dir, f), "")
    }
    expect(listShadcnComponents(dir)).toEqual(["accordion", "button", "sheet"])
  })

  it("目录不存在时返回空数组", () => {
    expect(listShadcnComponents(join(tmp, "missing"))).toEqual([])
  })
})

describe("fixAliases", () => {
  it("把 @/ alias 修成包内相对路径", () => {
    const dir = uiDir("fix")
    writeFileSync(
      join(dir, "sidebar.tsx"),
      [
        `import { useIsMobile } from "@/hooks/use-mobile"`,
        `import { Button } from "@/components/ui/button"`,
        `import { cn } from "@/lib/utils"`,
        `import { cn } from "@/components/utils"`,
        `} from "@/components/ui/sheet"`,
        ``,
      ].join("\n")
    )
    const result = fixAliases(dir)
    expect(result.fixed).toEqual(["sidebar.tsx"])
    expect(result.leftovers).toEqual([])
    const fixed = readFileSync(join(dir, "sidebar.tsx"), "utf8")
    expect(fixed).toContain(`from "../../hooks/use-mobile"`)
    expect(fixed).toContain(`from "./button"`)
    expect(fixed).toContain(`from "../../lib/utils"`)
    expect(fixed).toContain(`from "../utils"`)
    expect(fixed).toContain(`from "./sheet"`)
  })

  it("旧 @innate/ui alias：cn 映射到 lib/utils，其余报 leftover", () => {
    const dir = uiDir("legacy")
    writeFileSync(
      join(dir, "card.tsx"),
      [
        `import { cn } from "@innate/ui"`,
        `import { Button } from "@innate/ui/button"`,
        ``,
      ].join("\n")
    )
    const result = fixAliases(dir)
    expect(result.fixed).toEqual(["card.tsx"])
    expect(result.leftovers).toEqual(["card.tsx: @innate/ui/button"])
    const fixed = readFileSync(join(dir, "card.tsx"), "utf8")
    expect(fixed).toContain(`from "../../lib/utils"`)
    expect(fixed).toContain(`from "@innate/ui/button"`)
  })

  it("新 registry 裸包名 cn 映射到 lib/utils", () => {
    const dir = uiDir("bare-cn")
    writeFileSync(
      join(dir, "marker.tsx"),
      [`import { cn } from "cn"`, `import { Button } from "./button"`, ``].join(
        "\n"
      )
    )
    const result = fixAliases(dir)
    expect(result.fixed).toEqual(["marker.tsx"])
    expect(result.leftovers).toEqual([])
    const fixed = readFileSync(join(dir, "marker.tsx"), "utf8")
    expect(fixed).toContain(`from "../../lib/utils"`)
  })

  it("没有 alias 时不写盘", () => {
    const dir = uiDir("clean")
    writeFileSync(
      join(dir, "spinner.tsx"),
      `import { cn } from "../../lib/utils"\n`
    )
    const result = fixAliases(dir)
    expect(result.fixed).toEqual([])
    expect(result.leftovers).toEqual([])
  })

  it("修复 src/hooks/ 下 registry hook 的 alias（.ts 也扫）", () => {
    // fixAliases(componentsDir) 里 componentsDir = src/components/ui，
    // hooks 目录按 src/hooks 解析（上两级）
    const uiSrcDir = join(tmp, "hooks-src")
    const dir = join(uiSrcDir, "components", "ui")
    const hooksDir = join(uiSrcDir, "hooks")
    mkdirSync(dir, { recursive: true })
    mkdirSync(hooksDir, { recursive: true })
    writeFileSync(
      join(hooksDir, "use-highlighted-code.ts"),
      [
        `import * as React from "react"`,
        ``,
        `import { loadHighlighter } from "@/lib/highlighter"`,
        `import { useIsMobile } from "@/hooks/use-mobile"`,
        ``,
      ].join("\n")
    )
    const result = fixAliases(dir)
    expect(result.fixed).toEqual(["use-highlighted-code.ts"])
    expect(result.leftovers).toEqual([])
    const fixed = readFileSync(join(hooksDir, "use-highlighted-code.ts"), "utf8")
    // hooks 相对 src 只有一级：@/lib/x → ../lib/x
    expect(fixed).toContain(`from "../lib/highlighter"`)
    expect(fixed).toContain(`from "../hooks/use-mobile"`)
  })
})

describe("applyCompatPatches", () => {
  it("给上游 button.tsx 补 React 18 forwardRef（含 ref 透传）", () => {
    const dir = uiDir("patch-ui")
    const buttonDir = join(dir, "src", "components", "ui")
    mkdirSync(buttonDir, { recursive: true })
    writeFileSync(
      join(buttonDir, "button.tsx"),
      [
        `"use client"`,
        ``,
        `import { Button as ButtonPrimitive } from "@base-ui/react/button"`,
        `import { cva, type VariantProps } from "class-variance-authority"`,
        `import { cn } from "../../lib/utils"`,
        ``,
        `const buttonVariants = cva("group/button", {`,
        `  variants: {`,
        `    variant: { default: "bg-primary" },`,
        `  },`,
        `})`,
        ``,
        `function Button({`,
        `  className,`,
        `  variant = "default",`,
        `  size = "default",`,
        `  ...props`,
        `}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {`,
        `  return (`,
        `    <ButtonPrimitive`,
        `      data-slot="button"`,
        `      className={cn(buttonVariants({ variant, size, className }))}`,
        `      {...props}`,
        `    />`,
        `  )`,
        `}`,
        ``,
        `export { Button, buttonVariants }`,
        ``,
      ].join("\n")
    )
    const patched = applyCompatPatches(dir)
    expect(patched).toEqual(["button.tsx: React 18 forwardRef 兼容补丁"])
    const fixed = readFileSync(join(buttonDir, "button.tsx"), "utf8")
    expect(fixed).toContain(`import { forwardRef } from "react"`)
    expect(fixed).toContain(`const Button = forwardRef<`)
    expect(fixed).toContain(`ref={ref}`)
    expect(fixed).toContain(`})`)
  })

  it("已是 forwardRef 时不重复打补丁", () => {
    const dir = uiDir("patch-ui-2")
    const buttonDir = join(dir, "src", "components", "ui")
    mkdirSync(buttonDir, { recursive: true })
    writeFileSync(
      join(buttonDir, "button.tsx"),
      `import { forwardRef } from "react"\nexport { forwardRef }\n`
    )
    expect(applyCompatPatches(dir)).toEqual([])
  })

  it("registry pin 的 recharts 3.8.0 恢复为仓内 3.10.1", () => {
    const dir = uiDir("patch-ui-3")
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({
        name: "@innate/ui",
        dependencies: { recharts: "3.8.0" },
      })
    )
    const patched = applyCompatPatches(dir)
    expect(patched).toEqual([
      "package.json: recharts 3.8.0 → 3.10.1（registry pin 恢复）",
    ])
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
    expect(pkg.dependencies.recharts).toBe("3.10.1")
  })

  it("recharts 已是 3.10.1 时不写盘", () => {
    const dir = uiDir("patch-ui-4")
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({
        name: "@innate/ui",
        dependencies: { recharts: "3.10.1" },
      })
    )
    expect(applyCompatPatches(dir)).toEqual([])
    const raw = readFileSync(join(dir, "package.json"), "utf8")
    expect(JSON.parse(raw).dependencies.recharts).toBe("3.10.1")
  })
})
