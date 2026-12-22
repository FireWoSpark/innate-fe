/**
 * GitHub Pages 纯静态组装：按 `pages` profile 把壳、纯前端 domain 与静态 iframe
 * 组装成 `deploy/` 目录（含 `404.html` 与 `.nojekyll`）。
 *
 * 用法：
 *   PUBLIC_PATH=/innate-fe/ node scripts/build-pages.mjs
 *   PUBLIC_PATH=/innate-fe/ node scripts/build-pages.mjs --skip-deps   # 跳过依赖安装（本地重跑）
 *
 * 说明：
 * - PUBLIC_PATH 是 Pages 站点 base（如 `/innate-fe/`），脚本同时导出去掉尾斜杠的
 *   PAGES_BASE（如 `/innate-fe`）供 profile 的静态 iframe buildCommand 使用。
 * - 静态 iframe 在参考克隆 innate-fe-examples/ 里构建；其 `web-showcase` 上游源码
 *   与当前 @innate/ui 有 3 处已知的组件 API 漂移（badge muted 变体、Drawer 的
 *   asChild），这里做幂等修正后再跑 next build，类型检查照常执行不关闭。
 * - 运行结束还原 `src/gen/`、`static-manifests.json` 与 `pnpm-lock.yaml` 备份，
 *   产物 `deploy/` 与 gitignore 的 `public/plugins/` 保留，不污染本地工作树。
 */
import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)))
const CLI = join(ROOT, "innate-fe-cli/src/index.ts")
const PAGES_IFRAME_IDS = [
  "web-showcase",
  "wandesk-ui",
  "kids-playground-ui",
  "innate-site",
]
const SKIP_DEPS = process.argv.includes("--skip-deps")

const rawBase = (process.env.PUBLIC_PATH || "/innate-fe/").trim()
const PUBLIC_PATH = `/${rawBase.replace(/^\/+|\/+$/g, "")}/`
const PAGES_BASE = PUBLIC_PATH.replace(/\/$/, "")

const env = {
  ...process.env,
  PATH: `/opt/homebrew/bin:${process.env.PATH ?? ""}`,
  PUBLIC_PATH,
  PAGES_BASE,
  pnpm_config_pm_on_fail: "ignore",
  pnpm_config_verify_deps_before_run: false,
}

function run(label, cmd, args, cwd = ROOT) {
  console.log(`\n[pages] ${label}\n  $ ${cmd} ${args.join(" ")}`)
  const r = spawnSync(cmd, args, { cwd, env, stdio: "inherit" })
  if (r.status !== 0) {
    throw new Error(`${label} 失败（exit ${r.status ?? 1}）`)
  }
}

/**
 * 上游 web-showcase 兼容修正（幂等）：
 * 1. 3 处与当前 @innate/ui 的类型漂移（badge muted 变体、Drawer asChild）；
 * 2. trailingSlash: true——默认导出的 `card.html` 与同名 RSC 目录 `card/` 冲突，
 *    GitHub Pages 会把 `/card` 301 进空目录；改为导出 `card/index.html`。
 */
function patchWebShowcaseCompat(examplesDir) {
  const configFile = join(examplesDir, "web-showcase/next.config.js")
  let cfg = readFileSync(configFile, "utf8")
  if (!cfg.includes("trailingSlash:")) {
    cfg = cfg.replace(
      "const nextConfig = {",
      "const nextConfig = {\n  trailingSlash: true,"
    )
    writeFileSync(configFile, cfg)
  }

  const dir = join(examplesDir, "web-showcase/src/components/blocks")
  const badgeFile = join(dir, "badge-demo.tsx")
  let badge = readFileSync(badgeFile, "utf8")
  badge = badge.replaceAll(
    '<Badge variant="muted">',
    '<Badge variant="secondary">'
  )
  writeFileSync(badgeFile, badge)

  const drawerFile = join(dir, "drawer-demo.tsx")
  let drawer = readFileSync(drawerFile, "utf8")
  drawer = drawer.replace(
    /<DrawerTrigger asChild>\s*<Button>Open drawer<\/Button>\s*<\/DrawerTrigger>/u,
    "<DrawerTrigger render={<Button>Open drawer</Button>} />"
  )
  drawer = drawer.replace(
    /<DrawerClose asChild>\s*<Button variant="outline">Cancel<\/Button>\s*<\/DrawerClose>/u,
    '<DrawerClose render={<Button variant="outline">Cancel</Button>} />'
  )
  writeFileSync(drawerFile, drawer)
  console.log("[pages] 已应用 web-showcase 组件 API 兼容修正")
}

/** 静态 iframe 的 plugin.json iframeSrc 带上 Pages 子路径前缀。 */
function patchIframeSrc(examplesDir) {
  for (const id of PAGES_IFRAME_IDS) {
    const file = join(examplesDir, id, "plugin.json")
    const manifest = JSON.parse(readFileSync(file, "utf8"))
    manifest.iframeSrc = `${PAGES_BASE}/plugins/${id}/index.html`
    manifest.origins = ["self"]
    writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }
}

/**
 * examples 与框架是两个独立 pnpm workspace，lockfile 解析出的 react-hook-form
 * 可能跨小版本（如 7.91.0 vs 7.92.0），在 form-demo 里触发双版本类型不兼容。
 * 把 examples 的 overrides 对齐到框架 @innate/ui 实际解析版本（同大版本范围内）。
 */
function alignReactHookFormOverride(examplesRoot) {
  const req = createRequire(join(ROOT, "packages/ui/package.json"))
  const version = req("react-hook-form/package.json").version
  const wsFile = join(examplesRoot, "pnpm-workspace.yaml")
  let yaml = readFileSync(wsFile, "utf8")
  const line = `  react-hook-form: "${version}"`
  if (/^  react-hook-form:.*$/m.test(yaml)) {
    yaml = yaml.replace(/^  react-hook-form:.*$/m, line)
  } else if (/^overrides:/m.test(yaml)) {
    yaml = yaml.replace(/^overrides:/m, `overrides:\n${line}`)
  } else {
    yaml += `\noverrides:\n${line}\n`
  }
  writeFileSync(wsFile, yaml)
  console.log(`[pages] examples react-hook-form override → ${version}`)
}

/** Vite 静态插件在跨 workspace 链接下需 dedupe react，避免把两份 React 打进 bundle。 */
function patchViteReactDedupe(examplesDir) {
  for (const id of ["kids-playground-ui", "wandesk-ui"]) {
    const file = join(examplesDir, id, "ui/vite.config.ts")
    let src = readFileSync(file, "utf8")
    if (!src.includes("dedupe:")) {
      src = src.replace(
        /base:\s*"\.\/",/u,
        'base: "./",\n  resolve: { dedupe: ["react", "react-dom"] },'
      )
      writeFileSync(file, src)
    }
  }
  console.log("[pages] 已为 Vite 静态插件注入 react/react-dom dedupe")
}

function main() {
  const tmp = mkdtempSync(join(tmpdir(), "innate-pages-build-"))
  const backups = [
    [join(ROOT, "shells/webshell/src/gen"), join(tmp, "gen")],
    [
      join(ROOT, "shells/webshell/src/plugins/static-manifests.json"),
      join(tmp, "static-manifests.json"),
    ],
    [join(ROOT, "pnpm-lock.yaml"), join(tmp, "pnpm-lock.yaml")],
  ]
  for (const [src, dst] of backups) {
    if (existsSync(src)) cpSync(src, dst, { recursive: true })
  }

  try {
    run("克隆参考 registry", "bun", ["scripts/clone-reference.mjs"])
    const examplesRoot = join(ROOT, "innate-fe-examples")

    alignReactHookFormOverride(examplesRoot)
    if (!SKIP_DEPS) {
      // --ignore-scripts 避免 examples 仓根 prepare（会全量重建静态插件并受双 React 影响）；
      // --filter 只装 3 个静态 iframe 子集；esbuild / SWC 平台二进制走 optionalDependencies。
      run(
        "安装静态 iframe 依赖（examples 过滤子集）",
        "pnpm",
        [
          "install",
          "--no-frozen-lockfile",
          "--ignore-scripts",
          "--filter",
          "@innate/web-showcase",
          "--filter",
          "@innate/wandesk-ui",
          "--filter",
          "@innate/kids-playground-ui",
        ],
        examplesRoot
      )
    }

    const examplesDir = join(examplesRoot, "examples")
    if (!SKIP_DEPS) {
      // innate-site 自带独立 pnpm-workspace / lockfile（React 19 + Next 16），单独装避免污染上层工作区
      run(
        "安装 innate-site 独立依赖",
        "pnpm",
        ["install", "--no-frozen-lockfile", "--ignore-scripts"],
        join(examplesDir, "innate-site")
      )
    }

    patchWebShowcaseCompat(examplesDir)
    patchViteReactDedupe(examplesDir)
    patchIframeSrc(examplesDir)

    run("prepare 静态 iframe 产物", "bun", [
      CLI,
      "prepare",
      "--profile",
      "pages",
      "--force",
    ])

    // 静态清单只保留本 profile 选中的静态 iframe（清掉本机残留的其他静态条目）
    const manifestsPath = join(
      ROOT,
      "shells/webshell/src/plugins/static-manifests.json"
    )
    const manifestFile = JSON.parse(readFileSync(manifestsPath, "utf8"))
    manifestFile.plugins = manifestFile.plugins.filter((m) =>
      PAGES_IFRAME_IDS.includes(m.id)
    )
    writeFileSync(manifestsPath, `${JSON.stringify(manifestFile, null, 2)}\n`)

    run("gen 写入 pages 接缝", "bun", [CLI, "gen", "--profile", "pages"])
    run("修复跨仓链接", "node", ["scripts/fix-store-links.mjs"])
    run("vite build 壳产物", "bun", [CLI, "build", "--profile", "pages"])
    run("assemble 组装 deploy/", "bun", [CLI, "assemble", "--profile", "pages"])

    const deployDir = join(ROOT, "deploy")
    // vite build 会把 public/plugins/ 下所有历史目录原样拷入 dist，这里只保留 pages 选中的静态 iframe
    const deployPlugins = join(deployDir, "plugins")
    if (existsSync(deployPlugins)) {
      for (const entry of readdirSync(deployPlugins)) {
        if (!PAGES_IFRAME_IDS.includes(entry)) {
          rmSync(join(deployPlugins, entry), { recursive: true, force: true })
        }
      }
    }
    cpSync(join(deployDir, "index.html"), join(deployDir, "404.html"))
    writeFileSync(join(deployDir, ".nojekyll"), "")
    console.log(`\n[pages] ✔ 产物就绪：${deployDir}（base ${PUBLIC_PATH}）`)
  } finally {
    for (const [dst, src] of backups) {
      if (existsSync(src)) {
        rmSync(dst, { recursive: true, force: true })
        cpSync(src, dst, { recursive: true })
      }
    }
    mkdirSync(join(ROOT, "deploy"), { recursive: true })
    rmSync(tmp, { recursive: true, force: true })
  }
}

main()
