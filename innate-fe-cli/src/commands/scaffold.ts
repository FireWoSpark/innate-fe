/**
 * `innate-fe-cli init` — 脚手架一个「支持 innate-fe」的新项目。
 *
 *   innate-fe-cli init <dir> [--name <name>] [--template iframe|domain]
 *                        [--registry <url>] [--token <tok>] [--port <n>]
 *                        [--no-install] [--force]
 *
 * 为什么要它：从前起一个 innate-fe 项目要手工凑齐一堆东西——
 * pnpm-workspace.yaml、.npmrc 的 @innate 作用域行、Next 的 transpilePackages、
 * Tailwind v4 的 postcss 插件、@innate/ui 的样式入口、plugin.json（iframe 轨道）
 * ——少一样就构建失败或壳里挂不上。这里一次性生成，**跑完就能 build**。
 *
 * 产物是纯函数生成（buildScaffold），便于单测断言文件内容。
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { execLogged } from "../lib/env"
import {
  CLI_PACKAGE_NAME,
  INNATE_SCOPE,
  latestPublishedVersion,
} from "./registry"

export type ScaffoldTemplate = "iframe" | "domain"

export interface ScaffoldOptions {
  /** 项目目录。 */
  dir: string
  /** 包名（缺省用目录名）。 */
  name: string
  template: ScaffoldTemplate
  /** 私有源地址（写进 .npmrc 的 @innate 作用域行）。 */
  registry: string
  /** dev 端口（iframe 模板用；domain 走壳的端口）。 */
  port: number
  /** @innate/ui 的版本范围（从 registry 查到的最新版本，或缺省占位）。 */
  uiVersion: string
  /** 打包 CLI 的版本范围。 */
  cliVersion: string
}

export interface ScaffoldFile {
  /** 相对项目根的路径。 */
  path: string
  content: string
}

export function parseScaffoldArgs(args: string[]): {
  dir?: string
  name?: string
  template: ScaffoldTemplate
  registry: string
  token?: string
  port: number
  install: boolean
  force: boolean
  uiVersion?: string
  cliVersion?: string
} {
  const out = {
    dir: undefined as string | undefined,
    name: undefined as string | undefined,
    template: "iframe" as ScaffoldTemplate,
    registry: "http://127.0.0.1:4873",
    token: undefined as string | undefined,
    port: 4003,
    install: true,
    force: false,
    uiVersion: undefined as string | undefined,
    cliVersion: undefined as string | undefined,
  }
  const argv = args.filter((a) => a !== "init")
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    switch (a) {
      case "--name":
        out.name = argv[++i]
        break
      case "--ui-version":
        out.uiVersion = argv[++i]
        break
      case "--cli-version":
        out.cliVersion = argv[++i]
        break
      case "--template":
        out.template = argv[++i] as ScaffoldTemplate
        if (!["iframe", "domain"].includes(out.template)) {
          console.error("--template 只支持 iframe | domain")
          process.exit(2)
        }
        break
      case "--registry":
      case "--url":
        out.registry = argv[++i]?.replace(/\/+$/, "") ?? out.registry
        break
      case "--token":
        out.token = argv[++i]
        break
      case "--port":
        out.port = Number.parseInt(argv[++i] ?? "", 10) || out.port
        break
      case "--no-install":
        out.install = false
        break
      case "--force":
        out.force = true
        break
      case "--help":
      case "-h":
        printScaffoldUsage()
        break
      default:
        if (!a.startsWith("--")) {
          if (!out.dir) out.dir = a
          else {
            console.error(`多余参数: ${a}`)
            printScaffoldUsage(2)
          }
        }
    }
  }
  return out
}

export function printScaffoldUsage(code = 0): never {
  console.log(`用法: innate-fe-cli init <dir> [flags]

生成一个支持 innate-fe 的新项目（iframe 插件或 domain），
装完依赖就能 build，也能直接被壳挂上。

  --name <name>        包名（缺省用目录名）
  --template iframe|domain   轨道（缺省 iframe：Next.js app + plugin.json）
  --registry <url>     私有源地址（写进 .npmrc 的 ${INNATE_SCOPE} 作用域行）
  --token <tok>        registry token（更推荐 export NPM_TOKEN=...）
  --port <n>           iframe 模板的 dev 端口（缺省 4003）
  --no-install         不跑 pnpm install
  --force              目录已存在且非空时仍然写入
  --help               本帮助`)
  process.exit(code)
}

/** package.json（内容与依赖版本都由参数决定，便于单测）。 */
function renderPackageJson(o: ScaffoldOptions): string {
  const pkg = {
    name: o.name,
    private: true,
    scripts:
      o.template === "iframe"
        ? {
            dev: `next dev --port ${o.port}`,
            build: "next build --webpack",
            start: "next start",
            lint: "oxlint .",
            typecheck: "tsc --noEmit",
          }
        : {
            dev: "echo 'domain 随壳一起编译，用 innate-fe-cli dev 起壳'",
            build: "tsc --noEmit",
            lint: "oxlint .",
            typecheck: "tsc --noEmit",
          },
    dependencies: {
      [`${INNATE_SCOPE}/ui`]: o.uiVersion,
      "lucide-react": "^0.577.0",
      next: "^16.2.11",
      react: "^18.2.0",
      "react-dom": "^18.2.0",
    },
    devDependencies: {
      [`${INNATE_SCOPE}/innate-fe-cli`]: o.cliVersion,
      "@tailwindcss/postcss": "^4.2.4",
      // @types/node 不能省：tsconfig 里 next-env.d.ts 与 process.env 都要它，
      // 缺了 Next 会在 build 时自动补装（慢 + 还会改锁文件）。
      "@types/node": "^22.10.0",
      "@types/react": "^18.3.31",
      "@types/react-dom": "^18.3.1",
      postcss: "^8.5.30",
      tailwindcss: "^4.2.4",
      typescript: "^5.7.2",
    },
    packageManager: "pnpm@12.16.1",
  }
  return `${JSON.stringify(pkg, null, 2)}\n`
}

/** 下一份配置：@innate/* 是源码直出的 TS 包，要转译。 */
function renderNextConfig(o: ScaffoldOptions): string {
  return `import type { NextConfig } from "next"

/** 静态导入 webshell \`/plugins/<id>/\` 时设 PLUGIN_BASE_PATH=/plugins/${o.name} */
const pluginBasePath = process.env.PLUGIN_BASE_PATH || ""

const nextConfig: NextConfig = {
  // @innate/* 是 workspace 源码直出，需要转译
  transpilePackages: ["@innate/ui"],
  output: "export",
  images: { unoptimized: true },
  ...(pluginBasePath
    ? { basePath: pluginBasePath, assetPrefix: \`\${pluginBasePath}/\` }
    : {}),
}

export default nextConfig
`
}

const GITIGNORE = `node_modules/
.next/
dist/
out/
*.tsbuildinfo
.env
.env.*
!.env.example
.DS_Store
`

/** 壳里挂 iframe 用的清单（协议 innate.plugin.v1）。 */
function renderPluginJson(o: ScaffoldOptions): string {
  const manifest = {
    protocol: "innate.plugin.v1",
    id: o.name,
    kind: "iframe",
    category: "apps",
    version: "0.1.0",
    name: o.name,
    runtime: "iframe",
    iframeSrc: `/plugins/${o.name}/index.html`,
    origins: ["self"],
    ui: { nav: { label: o.name, icon: "Box", order: 60 } },
  }
  return `${JSON.stringify(manifest, null, 2)}\n`
}

const LAYOUT_TSX = `import type { Metadata } from "next"

import "../styles/globals.css"

export const metadata: Metadata = {
  title: "Innate App",
  description: "由 innate-fe-cli init 生成的插件骨架",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
`

const PAGE_TSX = `import { Button, Card, CardContent, CardHeader, CardTitle } from "@innate/ui"

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 p-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        {process.env.NEXT_PUBLIC_APP_NAME ?? "Innate App"}
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>骨架已就位</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground text-sm">
            这页由 innate-fe-cli init 生成。组件来自 @innate/ui，
            样式入口是 @innate/ui/globals.css。
          </p>
          <Button>开始改</Button>
        </CardContent>
      </Card>
    </main>
  )
}
`

const GLOBALS_CSS = `@import "@innate/ui/globals.css";

@source "../src/**/*.{ts,tsx}";

@custom-variant dark (&:is(.dark *));
`

const DOMAIN_TSX = `import { createWebDomain } from "@innate/web-domain"

/**
 * domain（轨道 A）：与壳同一棵 React 树，源码直接打进宿主包。
 * 路由声明在这里，运行期由壳的路由器接上。
 */
export const domain = createWebDomain({
  id: "my-domain",
  routes: [
    {
      path: "/",
      title: "首页",
      capability: "my-domain.home",
    },
  ],
})
`

/**
 * 生成脚手架文件清单（纯函数：同样的入参 → 同样的文件）。
 */
export function buildScaffold(o: ScaffoldOptions): ScaffoldFile[] {
  const files: ScaffoldFile[] = [
    { path: "package.json", content: renderPackageJson(o) },
    {
      path: "pnpm-workspace.yaml",
      content: `packages:\n  - "."\n\nallowBuilds:\n  sharp: false\n`,
    },
    {
      path: "tsconfig.json",
      // tsconfig 必须**一次就对**：Next 16 在 build 时会校验并就地修补
      // （jsx / include / .next/types），构建中途改 tsconfig 会打断预渲染，
      // 报 "Cannot read properties of null (reading 'useContext')"。
      // 这里的字段与 Next 16 自己生成的那份保持一致。
      content: `${JSON.stringify(
        {
          compilerOptions: {
            target: "ES2017",
            lib: ["dom", "dom.iterable", "esnext"],
            allowJs: true,
            skipLibCheck: true,
            strict: true,
            noEmit: true,
            esModuleInterop: true,
            module: "esnext",
            moduleResolution: "bundler",
            resolveJsonModule: true,
            isolatedModules: true,
            jsx: "react-jsx",
            incremental: true,
            plugins: [{ name: "next" }],
            paths: { "@/*": ["./src/*"] },
          },
          include: [
            "next-env.d.ts",
            "**/*.ts",
            "**/*.tsx",
            ".next/types/**/*.ts",
            ".next/dev/types/**/*.ts",
          ],
          exclude: ["node_modules"],
        },
        null,
        2
      )}\n`,
    },
    {
      path: "postcss.config.mjs",
      content: `export default {\n  plugins: {\n    "@tailwindcss/postcss": {},\n  },\n}\n`,
    },
    { path: ".gitignore", content: GITIGNORE },
    {
      path: ".npmrc",
      content: `# ${INNATE_SCOPE} 私有源（innate-fe-cli init 写入）\n${INNATE_SCOPE}:registry=${o.registry}\n`,
    },
  ]

  if (o.template === "iframe") {
    files.push(
      { path: "next.config.ts", content: renderNextConfig(o) },
      { path: "plugin.json", content: renderPluginJson(o) },
      { path: "src/app/layout.tsx", content: LAYOUT_TSX },
      { path: "src/app/page.tsx", content: PAGE_TSX },
      { path: "src/styles/globals.css", content: GLOBALS_CSS },
      {
        path: "README.md",
        content: `# ${o.name}

由 \`innate-fe-cli init\` 生成的 innate-fe iframe 插件。

## 开发

\`\`\`bash
pnpm install
pnpm dev        # http://localhost:${o.port}
pnpm build      # 静态导出到 out/
\`\`\`

## 挂到壳里

1. 在宿主仓的 \`plugins.registry.yaml\` 里加一行：

   \`\`\`yaml
   iframes:
     - id: ${o.name}
       from: <这个项目的目录>
       buildCommand: PLUGIN_BASE_PATH=/plugins/${o.name} pnpm build
   \`\`\`

2. 在宿主仓跑 \`innate-fe-cli prepare --id ${o.name} --force\`，产物就进壳了。
`,
      }
    )
  } else {
    files.push(
      {
        path: "src/domain.ts",
        content: DOMAIN_TSX,
      },
      {
        path: "README.md",
        content: `# ${o.name}

由 \`innate-fe-cli init\` 生成的 innate-fe domain（轨道 A）。

domain 与壳共用一棵 React 树，源码直接打进宿主包：

1. 在宿主仓的 \`plugins.registry.yaml\` 里加一行（domains 段）：

   \`\`\`yaml
   domains:
     - id: ${o.name}
       from: <这个项目的目录>
   \`\`\`

2. 宿主仓跑 \`innate-fe-cli dev --profile <profile>\`，接缝自动生成。
`,
      }
    )
  }

  return files
}

export async function runScaffold(args: string[]): Promise<void> {
  const flags = parseScaffoldArgs(args)
  const dir = resolve(flags.dir ?? process.cwd())
  const name = flags.name ?? dir.split("/").pop() ?? "innate-app"

  // @innate/* 的版本从私有源查最新的；查不到就用占位，装完跑 install --refresh 刷。
  const token =
    flags.token ?? process.env.NPM_TOKEN ?? process.env.NODE_AUTH_TOKEN
  const uiVersion =
    flags.uiVersion ??
    (await latestPublishedVersion(
      flags.registry,
      `${INNATE_SCOPE}/ui`,
      token
    )) ??
    "0.1.0"
  const cliVersion =
    flags.cliVersion ??
    (await latestPublishedVersion(flags.registry, CLI_PACKAGE_NAME, token)) ??
    "0.1.0"

  const opts: ScaffoldOptions = {
    dir,
    name,
    template: flags.template,
    registry: flags.registry,
    port: flags.port,
    uiVersion: `^${uiVersion}`,
    cliVersion: `^${cliVersion}`,
  }

  if (existsSync(join(dir, "package.json")) && !flags.force) {
    console.error(
      `✗ ${dir} 已经有 package.json（像是已有项目）。确认要覆盖就加 --force。`
    )
    process.exit(1)
  }

  const files = buildScaffold(opts)
  console.log(`\n生成项目：${dir}（${opts.template} · ${name}）`)
  for (const f of files) {
    const target = join(dir, f.path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, f.content, "utf8")
    console.log(`  + ${f.path}`)
  }

  if (flags.install) {
    console.log("\n装依赖 ...")
    const ok = execLogged("pnpm", ["install"], dir)
    if (!ok) console.error("✗ pnpm install 失败，先把网络/私有源配好再重试")
  }

  console.log(`\n✔ 骨架就绪。下一步：`)
  console.log(`  cd ${dir}`)
  if (flags.install) {
    console.log(`  pnpm dev`)
  } else {
    console.log(`  pnpm install && pnpm dev`)
  }
  if (opts.template === "iframe") {
    console.log(`  # 挂到壳：宿主仓 plugins.registry.yaml 加 from: ${dir}`)
  }
}
