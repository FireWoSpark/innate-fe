/**
 * 构建 / 组装步骤（`build` 与 `assemble` 命令的实现）。
 *
 * 抽成独立模块是为了让 `release`（一键式发布）能复用同一套逻辑——
 * 放在 cli.ts 里的话 release → cli → release 就成了循环依赖。
 */
import { execSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join, relative } from "node:path"
import {
  isAllProfile,
  loadPackagingRegistry,
  lookupProfile,
  shellRelForProfile,
} from "../lib/packaging"
import { resolveProfileName, scanDomains } from "../lib/registry"
import { getRepoRoot, paths } from "../root"

export interface BuildFlags {
  dryRun: boolean
  continueOnError: boolean
  withStandalone: boolean
  bundleDomains: boolean
  profile?: string
}

export function buildStep(
  name: string,
  fn: () => void,
  flags: BuildFlags
): boolean {
  console.log(`\n▶ ${name}${flags.dryRun ? " (dry-run)" : ""}`)
  if (flags.dryRun) return true
  try {
    fn()
    return true
  } catch (err) {
    console.error(
      `  ✗ ${name} 失败: ${err instanceof Error ? err.message : String(err)}`
    )
    if (!flags.continueOnError) {
      console.error("（--continue-on-error 可跳过失败步骤继续）")
      process.exit(1)
    }
    return false
  }
}

export function runCommand(cmd: string, cwd = getRepoRoot()): void {
  console.log(`  $ ${cmd}`)
  execSync(cmd, { cwd, stdio: "inherit" })
}

export function currentProfile(flags: BuildFlags) {
  const repoRoot = getRepoRoot()
  const packaging = loadPackagingRegistry(paths().yaml)
  const profileName = resolveProfileName(packaging, flags.profile)
  const profile = lookupProfile(packaging, profileName)
  const p = paths(repoRoot, shellRelForProfile(packaging, profileName))
  return { packaging, profileName, profile, p }
}

/** 已登记的静态 iframe（壳的 static-manifests.json）。 */
export function readStaticManifests(): Array<{ id: string }> {
  const file = join(paths().pluginsOut, "static-manifests.json")
  if (!existsSync(file)) return []
  return (
    JSON.parse(readFileSync(file, "utf8")) as { plugins: Array<{ id: string }> }
  ).plugins
}

export function cmdBuild(flags: BuildFlags): void {
  const { p } = currentProfile(flags)
  // 不用 `pnpm --filter @innate/webshell build`：其 prebuild 会 gen empty，冲掉刚写的 profile 接缝。
  // 在配置的 shell 目录下直接跑 vite build。
  buildStep(
    `build: shell（vite @ ${relative(getRepoRoot(), p.webshell)}）`,
    () => runCommand("pnpm exec vite build", p.webshell),
    flags
  )

  if (flags.withStandalone) {
    for (const d of scanDomains(p.domains)) {
      buildStep(
        `build:standalone: ${d.id}`,
        () => {
          runCommand(`pnpm --filter ${d.packageName} build:standalone`)
        },
        flags
      )
    }
  }
}

export function cmdAssemble(flags: BuildFlags): void {
  const { p } = currentProfile(flags)
  const repoRoot = getRepoRoot()
  buildStep(
    "assemble: 组装 deploy/",
    () => {
      const shellDist = join(p.webshell, "dist")
      if (!existsSync(join(shellDist, "index.html"))) {
        throw new Error(
          `webshell 产物缺失（${shellDist}/index.html），请先 build`
        )
      }
      rmSync(p.deploy, { recursive: true, force: true })
      mkdirSync(p.deploy, { recursive: true })
      cpSync(shellDist, p.deploy, { recursive: true })
      console.log(`  shell dist → ${relative(repoRoot, p.deploy)}`)

      const pluginsInDist = join(p.deploy, "plugins")
      console.log(
        `  静态插件: ${existsSync(pluginsInDist) ? relative(repoRoot, pluginsInDist) : "(无)"}`
      )

      if (flags.bundleDomains) {
        const bundled: string[] = []
        for (const d of scanDomains(p.domains)) {
          const standalone = join(repoRoot, d.dir, "dist-standalone")
          if (existsSync(join(standalone, "index.html"))) {
            cpSync(standalone, join(p.deploy, "domains", d.id), {
              recursive: true,
            })
            bundled.push(d.id)
          }
        }
        console.log(
          `  domain standalone 产物: ${bundled.join(", ") || "(无，可用 --with-standalone 构建后重跑)"}`
        )
      }

      const gitHead = (() => {
        try {
          return execSync("git rev-parse HEAD", { cwd: repoRoot })
            .toString()
            .trim()
        } catch {
          return "unknown"
        }
      })()
      const manifest = {
        generatedAt: new Date().toISOString(),
        gitHead,
        domains: scanDomains(p.domains).map((d) => ({
          id: d.id,
          package: d.packageName,
        })),
        staticPlugins: readStaticManifests().map((m) => m.id),
      }
      writeFileSync(
        join(p.deploy, "manifest.json"),
        `${JSON.stringify(manifest, null, 2)}\n`,
        "utf8"
      )
      console.log(`  manifest.json（git ${gitHead.slice(0, 8)}）`)
    },
    flags
  )
}

/** 壳的 public/plugins 下已导入的静态插件 id。 */
export function listStaticPlugins(): string[] {
  const pluginsDir = paths().pluginsPublic
  if (!existsSync(pluginsDir)) return []
  return readdirSync(pluginsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .map((e) => e.name)
}

export function cmdPreview(flags: BuildFlags): void {
  const { p } = currentProfile(flags)
  const distHtml = join(p.webshell, "dist", "index.html")
  if (!existsSync(distHtml) && !flags.dryRun) {
    throw new Error("webshell dist 不存在，请先 innate-fe-cli build（或 all）")
  }
  buildStep(
    "preview: 一个端口端起打包结果（默认 :4173）",
    () =>
      runCommand("pnpm exec vite preview --port 4173 --strictPort", p.webshell),
    flags
  )
}

export { isAllProfile }
