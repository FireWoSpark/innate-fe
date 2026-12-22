/**
 * `innate-fe-cli shadcn` — @innate/ui 原语的 shadcn 更新入口（跨平台，不依赖 bash）。
 *
 *   innate-fe-cli shadcn diff                       # 预览上游改动（只读）
 *   innate-fe-cli shadcn update [--dry-run]         # 批量覆盖已安装原语，修 alias，跑 typecheck
 *   innate-fe-cli shadcn add <name> [--overwrite]   # 新增或刷新单个原语，修 alias
 *
 * shadcn CLI 按 packages/ui/components.json 的 aliases 写 import（`@/components/ui/x`
 * 等）；包内部必须用相对路径，所以每次写盘后由 fixAliases 修回。
 */
import { execSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { getRepoRoot } from "../root"

/**
 * 本仓库自研文件：不是 shadcn 原语（上游没有同名 recipe），
 * update 扫描时直接跳过，避免被上游覆盖或误报失败。
 * 新增自研文件时在这里登记。
 */
const VENDORED_UI_FILES: readonly string[] = [
  "locale-provider.tsx",
  "locale-selector.tsx",
  "domain-page-layout.tsx",
  "direction.tsx",
  // 手动 wrap @base-ui/react 的原语：shadcn registry 没有同名 recipe
  "autocomplete.tsx",
  "checkbox-group.tsx",
  "fieldset.tsx",
  "meter.tsx",
  "number-field.tsx",
  "toolbar.tsx",
]

export function printShadcnUsage(code = 0): never {
  console.log(`用法: innate-fe-cli shadcn <diff|update|add> [flags]

  diff                        预览上游改动（只读，透传 npx shadcn@latest diff）
  update [--dry-run]          覆盖 packages/ui/src/components/ui/ 已安装原语，修 alias，跑 typecheck
  add <name> [--overwrite]    新增或刷新单个原语，修 alias

  --dry-run     只打印将要执行的命令，不写盘
  --root <dir>  （全局）仓库根，默认向上找 plugins.registry.yaml`)
  process.exit(code)
}

/** 扫描 src/components/ui/，返回可交给 `shadcn add` 的组件名（去掉 .tsx）。 */
export function listShadcnComponents(componentsDir: string): string[] {
  if (!existsSync(componentsDir)) return []
  return readdirSync(componentsDir)
    .filter(
      (f) =>
        f.endsWith(".tsx") &&
        !f.endsWith(".test.tsx") &&
        !VENDORED_UI_FILES.includes(f)
    )
    .map((f) => f.replace(/\.tsx$/, ""))
    .sort()
}

/** fixAliases 的返回：改过的文件 + 无法映射、需要人工处理的 alias import。 */
export interface FixAliasesResult {
  fixed: string[]
  leftovers: string[]
}

/**
 * 把 shadcn CLI 写出的 alias import（`@/...`、旧配置的 `@innate/ui`）修成
 * src/components/ui/ 内的相对路径，写回文件。
 *
 * 映射（components.json aliases 全部指向 src/ 下）：
 *   @/components/ui/<x>  -> ./<x>
 *   @/components/<x>     -> ../<x>
 *   @/lib/<x>            -> ../../lib/<x>       （含 @/lib/utils）
 *   @/hooks/<x>          -> ../../hooks/<x>
 *   @/<x>                -> ../../<x>
 *   cn（新 registry 裸包名 import）-> ../../lib/utils
 *   @innate/ui（cn）     -> ../../lib/utils      （旧 components.json 的 utils alias）
 */
export function fixAliases(componentsDir: string): FixAliasesResult {
  const result: FixAliasesResult = { fixed: [], leftovers: [] }
  if (!existsSync(componentsDir)) return result

  // registry 的 hook 依赖文件落在 src/hooks/（.ts/.tsx），与 components/ui
  // 一样会写出 alias import，也要修（否则 typecheck 报 Cannot find module '@/…'）
  // depth = 源文件目录相对 src/ 的层级：components/ui 为 2、hooks 为 1
  const hooksDir = resolve(componentsDir, "..", "..", "hooks")
  fixAliasesInDir(componentsDir, 2, result)
  fixAliasesInDir(hooksDir, 1, result)
  return result
}

function fixAliasesInDir(
  dir: string,
  depth: number,
  result: FixAliasesResult
): void {
  if (!existsSync(dir)) return

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    if (!entry.name.endsWith(".tsx") && !entry.name.endsWith(".ts")) continue
    if (entry.name.endsWith(".test.tsx") || entry.name.endsWith(".test.ts")) {
      continue
    }
    const file = join(dir, entry.name)
    const before = readFileSync(file, "utf8")
    // 逐行替换：`@innate/ui` 的 cn 判定需要整行上下文（import { cn } from ...）
    const after = before
      .split("\n")
      .map((line) =>
        line.replace(
          /(\bfrom\s+)"(@\/[^"]*|@innate\/ui[^"]*|cn)"/g,
          (match, prefix: string, spec: string) => {
            const mapped = mapSpecifier(spec, depth, line)
            if (mapped === undefined) {
              result.leftovers.push(`${entry.name}: ${spec}`)
              return match
            }
            return `${prefix}"${mapped}"`
          }
        )
      )
      .join("\n")
    if (after !== before) {
      writeFileSync(file, after, "utf8")
      result.fixed.push(entry.name)
    }
  }
}

/**
 * update/add 后对上游原语打「仓必需」的兼容补丁（不是风格定制）：
 *
 * - button.tsx：React 18 下 ref 不再是普通 prop，普通函数组件收不到 ref。
 *   Base UI 的 Trigger（DropdownMenuTrigger / DialogTrigger / TooltipTrigger…）
 *   经 render 合成时会向 Button 要 ref 做锚点定位，缺 forwardRef 时浮动层
 *   （下拉/弹窗/tooltip）全部失去锚点，渲染在 (0,0) 且 opacity:0 不可见。
 *   上游模板按 React 19 写（ref-as-prop），本仓锁 React 18，必须补回 forwardRef。
 *
 * - packages/ui/package.json：shadcn CLI 按 registry recipe 重装依赖时会 pin
 *   recharts@3.8.0（上游模板的固定版本），覆盖本仓的 3.10.1。本仓 chart 有
 *   3.10 的 API 依赖，恢复仓内已锁定版本。
 *
 * 转换基于上游模板的精确文本特征；上游模板变化导致匹配失败时只警告不硬改，
 * 提示人工补丁。
 */
const PATCHABLE_RECHARTS = ["3.8.0"]

export function applyCompatPatches(uiDir: string): string[] {
  const patched: string[] = []
  patchButtonForwardRef(uiDir, patched)
  patchUiPackageJson(uiDir, patched)
  return patched
}

function patchButtonForwardRef(uiDir: string, patched: string[]): void {
  const buttonFile = join(uiDir, "src", "components", "ui", "button.tsx")
  if (!existsSync(buttonFile)) return

  const before = readFileSync(buttonFile, "utf8")
  if (before.includes("forwardRef")) return

  const OPEN = `function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {`
  const OPEN_PATCHED = `const Button = forwardRef<
  HTMLElement,
  ButtonPrimitive.Props & VariantProps<typeof buttonVariants>
>(function Button(
  { className, variant = "default", size = "default", ...props },
  ref
) {`
  const CLOSE = `  )
}

export { Button, buttonVariants }`
  const CLOSE_PATCHED = `  )
})

export { Button, buttonVariants }`
  const TRIGGER = `<ButtonPrimitive
      data-slot="button"`
  const TRIGGER_PATCHED = `<ButtonPrimitive
      ref={ref}
      data-slot="button"`
  const IMPORT = `import { Button as ButtonPrimitive } from "@base-ui/react/button"`
  const IMPORT_PATCHED = `${IMPORT}
import { forwardRef } from "react"`

  if (
    before.includes(OPEN) &&
    before.includes(CLOSE) &&
    before.includes(TRIGGER) &&
    before.includes(IMPORT)
  ) {
    const after = before
      .replace(OPEN, OPEN_PATCHED)
      .replace(CLOSE, CLOSE_PATCHED)
      .replace(TRIGGER, TRIGGER_PATCHED)
      .replace(IMPORT, IMPORT_PATCHED)
    writeFileSync(buttonFile, after, "utf8")
    patched.push("button.tsx: React 18 forwardRef 兼容补丁")
  } else {
    console.warn(
      "[shadcn] ⚠ button.tsx 上游模板已变化，无法自动补 React 18 forwardRef——浮动层锚点会失效，请人工处理"
    )
  }
}

/** 把 registry pin 的 recharts 版本恢复为仓内锁定版本 */
function patchUiPackageJson(uiDir: string, patched: string[]): void {
  const pkgFile = join(uiDir, "package.json")
  if (!existsSync(pkgFile)) return
  const pkg = JSON.parse(readFileSync(pkgFile, "utf8"))
  const current = pkg.dependencies?.recharts
  if (current === "3.10.1" || !PATCHABLE_RECHARTS.includes(current)) return
  pkg.dependencies.recharts = "3.10.1"
  writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + "\n", "utf8")
  patched.push(`package.json: recharts ${current} → 3.10.1（registry pin 恢复）`)
}

function mapSpecifier(
  spec: string,
  depth: number,
  line: string
): string | undefined {
  // depth：源文件目录相对 src/ 的层级（components/ui 为 2，hooks 为 1），
  // 决定上跳多少级回到 src。`@/<x>` 通式 = 上跳 depth 级 + x。
  const up = "../".repeat(depth)
  if (spec === "@/lib/utils") return up + "lib/utils"
  // 新 registry 把 cn 写成裸包名 import（shadcn 的 cn 依赖）；包内统一用 lib/utils
  if (spec === "cn") return up + "lib/utils"
  // 旧 components.json 把 utils alias 配成 @innate/ui；只有 cn import 能无歧义映射
  if (spec === "@innate/ui") {
    return /\bcn\b/.test(line) ? up + "lib/utils" : undefined
  }
  if (spec.startsWith("@/components/ui/")) {
    const rest = spec.slice("@/components/ui/".length)
    // 同目录（components/ui 内互引）用 ./；跨目录（hooks 引组件）上跳到 src
    if (depth === 2) return "./" + rest
    return "../".repeat(depth - 1) + "components/ui/" + rest
  }
  if (spec.startsWith("@/components/")) {
    // src/components/<x> 与源文件目录平级（components/ui、hooks 都是 src 的
    // 一级子目录），恒定上跳一级
    return "../" + spec.slice("@/components/".length)
  }
  if (spec.startsWith("@/")) {
    return up + spec.slice(2)
  }
  return undefined
}

function findDirUp(
  start: string,
  predicate: (dir: string) => boolean
): string | undefined {
  let current = resolve(start)
  while (true) {
    if (predicate(current)) return current
    const parent = resolve(current, "..")
    if (parent === current) return undefined
    current = parent
  }
}

function locateUiPackage(): {
  repoRoot: string
  uiDir: string
  componentsDir: string
} {
  // getRepoRoot 依赖 plugins.registry.yaml；registry 被移走的 WIP 工作树里探测不到，
  // 回退为从 cwd 向上找 packages/ui/components.json。
  let repoRoot: string | undefined
  try {
    repoRoot = getRepoRoot()
  } catch {
    repoRoot = findDirUp(process.cwd(), (dir) =>
      existsSync(join(dir, "packages", "ui", "components.json"))
    )
  }
  const uiDir = repoRoot ? join(repoRoot, "packages", "ui") : undefined
  if (!uiDir || !existsSync(join(uiDir, "components.json"))) {
    throw new Error(
      "找不到 packages/ui/components.json。请在 innate-fe-base 仓库内运行，或传 --root <dir>。"
    )
  }
  return {
    repoRoot: repoRoot!,
    uiDir,
    componentsDir: join(uiDir, "src", "components", "ui"),
  }
}

function shadcn(args: string): string {
  return `npx --yes shadcn@latest ${args}`
}

function runShadcnCli(cmd: string, uiDir: string): void {
  console.log(`  $ ${cmd}`)
  execSync(cmd, { cwd: uiDir, stdio: "inherit" })
}

function runFixAliases(componentsDir: string): void {
  const { fixed, leftovers } = fixAliases(componentsDir)
  for (const f of fixed) console.log(`[shadcn] alias 已修复: ${f}`)
  for (const l of leftovers) {
    console.warn(`[shadcn] ⚠ 未识别的 alias import，需手动修: ${l}`)
  }
}

function runCompatPatches(uiDir: string): void {
  for (const p of applyCompatPatches(uiDir)) {
    console.log(`[shadcn] 兼容补丁已应用: ${p}`)
  }
}

function runTypecheck(repoRoot: string): void {
  console.log(`\n▶ typecheck: pnpm --filter @innate/ui typecheck`)
  try {
    execSync("pnpm --filter @innate/ui typecheck", {
      cwd: repoRoot,
      stdio: "inherit",
    })
  } catch {
    console.error(
      "[shadcn] typecheck 失败。常见原因：alias 未修干净（见上方 ⚠）、上游 API 变更需要人工适配。"
    )
    process.exit(1)
  }
}

export async function runShadcn(args: string[]): Promise<void> {
  const argv = args.filter((a) => a !== "shadcn")
  if (argv.includes("--help") || argv.includes("-h")) printShadcnUsage()

  const positional = argv.filter((a) => !a.startsWith("-"))
  const sub = positional[0] ?? ""
  const dryRun = argv.includes("--dry-run")
  const overwrite = argv.includes("--overwrite")

  const { repoRoot, uiDir, componentsDir } = locateUiPackage()

  if (sub === "diff") {
    runShadcnCli(shadcn("diff"), uiDir)
    return
  }

  if (sub === "update") {
    const names = listShadcnComponents(componentsDir)
    if (names.length === 0) {
      throw new Error(`${componentsDir} 下没有可更新的组件`)
    }
    console.log(
      `[shadcn] update: ${names.length} 个已安装原语（跳过 *.test.tsx 与自研文件）`
    )
    const failed: string[] = []
    for (const name of names) {
      const cmd = shadcn(`add ${name} --overwrite --yes`)
      if (dryRun) {
        console.log(`[shadcn] (dry-run) $ ${cmd}`)
        continue
      }
      // registry/网络间歇性抖动会让个别组件更新失败（实测每次 update 都可能
      // 撞上几 个），自动重试一次；仍失败才计入 failed
      let ok = false
      for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
        try {
          runShadcnCli(cmd, uiDir)
          ok = true
        } catch {
          if (attempt === 1) {
            console.warn(`[shadcn] ⚠ ${name} 更新失败，自动重试一次…`)
          } else {
            failed.push(name)
            console.error(`[shadcn] ✗ ${name} 重试后仍失败（真实报错见上方）`)
          }
        }
      }
    }
    if (!dryRun) {
      runFixAliases(componentsDir)
      runCompatPatches(uiDir)
      runTypecheck(repoRoot)
    }
    if (failed.length > 0) {
      console.error(
        `[shadcn] ${failed.length} 个组件更新失败: ${failed.join(", ")}`
      )
      console.error(
        "  若其中文件是本仓库自研（上游没有 recipe），把它们登记到 commands/shadcn.ts 的 VENDORED_UI_FILES。"
      )
      process.exit(1)
    }
    if (!dryRun) console.log(`[shadcn] update 完成`)
    return
  }

  if (sub === "add") {
    const name = positional[1]
    if (!name || name.startsWith("-")) {
      console.error("用法: innate-fe-cli shadcn add <name> [--overwrite]")
      process.exit(2)
    }
    const cmd = shadcn(`add ${name}${overwrite ? " --overwrite" : ""} --yes`)
    if (dryRun) {
      console.log(`[shadcn] (dry-run) $ ${cmd}`)
      return
    }
    runShadcnCli(cmd, uiDir)
    runFixAliases(componentsDir)
    runCompatPatches(uiDir)
    console.log(
      `[shadcn] add ${name} 完成。新原语还需：review diff、packages/ui/src/index.ts 补导出、showcase 加 demo。`
    )
    return
  }

  console.error(`未知子命令: ${sub || "(空)"}`)
  printShadcnUsage(2)
}
