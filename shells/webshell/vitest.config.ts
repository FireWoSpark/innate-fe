import { existsSync, readdirSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react"
import tsconfigPaths from "vite-tsconfig-paths"
import { defineConfig, mergeConfig } from "vitest/config"
import viteConfig from "./vite.config"

const require = createRequire(import.meta.url)
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const linkedRoots = [
  resolve(repoRoot, "../../innate-apps/innate-fe-examples"),
  resolve(repoRoot, "../../apps/innate-fe-examples"),
].filter((dir) => existsSync(dir))

/**
 * 框架仓 .pnpm 物理目录——禁止 require.resolve：
 * shells/webshell/node_modules/react* 可能软链到 apps/innate-fe-examples，
 * resolve 会跟到 examples，形成双 React（useRef/useContext of null）。
 */
function frameworkPkgDir(name: string): string {
  const pnpmStore = resolve(repoRoot, "node_modules/.pnpm")
  if (!existsSync(pnpmStore)) {
    return dirname(require.resolve(`${name}/package.json`))
  }
  const prefix = name.startsWith("@")
    ? `${name.replace("/", "+")}@`
    : `${name}@`
  const entries = readdirSync(pnpmStore)
    .filter((d) => d.startsWith(prefix))
    .sort()
  if (entries.length === 0) {
    throw new Error(`[vitest] no framework .pnpm entry for ${name}`)
  }
  const entry = entries[entries.length - 1]
  return resolve(pnpmStore, entry, "node_modules", name)
}

function pkgDir(name: string): string {
  return frameworkPkgDir(name)
}

/** examples 仓物理 react/react-dom 路径 → 映射到框架（CJS require 不走 bare specifier alias 时兜底） */
function examplesReactAliases(): Array<{ find: string; replacement: string }> {
  const out: Array<{ find: string; replacement: string }> = []
  for (const root of linkedRoots) {
    const store = resolve(root, "node_modules/.pnpm")
    if (!existsSync(store)) continue
    for (const [pkg, target] of [
      ["react", pkgDir("react")],
      ["react-dom", pkgDir("react-dom")],
    ] as const) {
      const prefix = `${pkg}@`
      for (const d of readdirSync(store)) {
        if (!d.startsWith(prefix)) continue
        const phys = resolve(store, d, "node_modules", pkg)
        if (existsSync(phys)) {
          out.push({ find: phys, replacement: target })
        }
      }
    }
  }
  return out
}

const reactFw = pkgDir("react")
const reactDomFw = pkgDir("react-dom")

const singleInstanceAliases = [
  // bare specifier（ESM import）
  { find: "react-dom/client", replacement: resolve(reactDomFw, "client.js") },
  { find: "react-dom/test-utils", replacement: resolve(reactDomFw, "test-utils.js") },
  { find: "react-dom", replacement: reactDomFw },
  { find: "react/jsx-runtime", replacement: resolve(reactFw, "jsx-runtime.js") },
  {
    find: "react/jsx-dev-runtime",
    replacement: resolve(reactFw, "jsx-dev-runtime.js"),
  },
  { find: "react", replacement: reactFw },
  { find: "@tanstack/react-router", replacement: pkgDir("@tanstack/react-router") },
  { find: "@base-ui/react", replacement: pkgDir("@base-ui/react") },
  { find: "@base-ui/utils", replacement: pkgDir("@base-ui/utils") },
  // 绝对路径（CJS require 解析出的 examples 物理路径）
  ...examplesReactAliases(),
]

export default mergeConfig(
  viteConfig,
  defineConfig({
    resolve: {
      alias: singleInstanceAliases,
      dedupe: ["react", "react-dom", "@tanstack/react-router"],
    },
    server: {
      fs: { allow: [repoRoot, ...linkedRoots] },
    },
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      setupFiles: ["./src/test/setup.ts"],
      alias: singleInstanceAliases,
      server: {
        deps: {
          inline: true,
        },
      },
    },
  })
)
