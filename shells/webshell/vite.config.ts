import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tsconfigPaths from "vite-tsconfig-paths"
import tailwindcss from "@tailwindcss/vite"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { embeddedPluginsFallback } from "./vite.embedded-plugins"

const require = createRequire(import.meta.url)
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..")

/**
 * 框架仓 .pnpm 物理目录——禁止 require.resolve：
 * shells/webshell/node_modules/react* 可能软链到 apps/innate-fe-examples，
 * resolve 会跟到 examples，形成双 React（useRef/useContext of null）。
 */
function pkgDir(name: string): string {
  const pnpmStore = resolve(repoRoot, "node_modules/.pnpm")
  if (existsSync(pnpmStore)) {
    const prefix = name.startsWith("@")
      ? `${name.replace("/", "+")}@`
      : `${name}@`
    const entries = readdirSync(pnpmStore)
      .filter((d) => d.startsWith(prefix))
      .sort()
    if (entries.length > 0) {
      return resolve(
        pnpmStore,
        entries[entries.length - 1],
        "node_modules",
        name
      )
    }
  }
  return dirname(require.resolve(`${name}/package.json`))
}

const linkedRoots = [
  resolve(repoRoot, "../../innate-apps/innate-fe-examples"),
  resolve(repoRoot, "../../apps/innate-fe-examples"),
].filter((dir) => existsSync(dir))

// 跨仓组装时，domains/ 的导入可能位于 examples 仓，Node 不再向上经过
// webshell/node_modules。所有 @innate/* 都解析到同一份框架源码，避免
// 解析失败或把同一包打进两份；依赖声明仍由 workspace:* 与 CLI 接缝负责。
const workspaceAliases = readdirSync(resolve(repoRoot, "packages"), {
  withFileTypes: true,
}).flatMap((entry) => {
  if (!entry.isDirectory()) return []
  const directory = resolve(repoRoot, "packages", entry.name)
  const manifest = resolve(directory, "package.json")
  if (!existsSync(manifest)) return []
  const { name } = JSON.parse(readFileSync(manifest, "utf8")) as {
    name?: string
  }
  return name ? [{ find: name, replacement: resolve(directory, "src") }] : []
})

export default defineConfig({
  plugins: [
    embeddedPluginsFallback(),
    tsconfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    react(),
  ],
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-router"],
    alias: [
      { find: "react-dom", replacement: pkgDir("react-dom") },
      { find: "react", replacement: pkgDir("react") },
      {
        find: "@tanstack/react-router",
        replacement: pkgDir("@tanstack/react-router"),
      },
      ...workspaceAliases,
    ],
  },
  // T12：Pages 部署时通过 PUBLIC_PATH=/innate-fe-templates/ 注入 basePath
  base: process.env.PUBLIC_PATH ?? "/",
  build: {
    rollupOptions: {
      output: {
        // 壳与 domain 继续共享同一份 React / Router；仅拆分稳定运行时，
        // 避免空壳首屏就解析全部框架代码，也不改变插件接缝的组装方式。
        manualChunks: {
          "react-vendor": ["react", "react-dom"],
          "router-vendor": ["@tanstack/react-router"],
        },
      },
    },
  },
  server: {
    port: 4020,
    fs: { allow: [repoRoot, ...linkedRoots] },
    proxy: {
      // sqlite-admin domain 的同源只读 API（domains/sqlite-admin/server/index.ts）
      "/api/sqlite-admin": "http://127.0.0.1:4030",
    },
  },
})
