/**
 * innate-wip 文稿仓：下载 fe-templates 的 pages-kit（CLI + UI zip），叠 markdown，产出 GitHub Pages 目录。
 * 不 clone 整个 fe-templates，也不跑 pnpm install。
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { execSync } from "node:child_process"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import {
  PAGES_REGISTRY_FILE,
  parseDomainPagesRegistry,
  siteManifestFromRegistry,
  type DomainPagesRegistry,
} from "../lib/pages-registry"
import { extractZip } from "../lib/zip"

export interface PagesFlags {
  dir?: string
  shell?: string
  out?: string
  dryRun: boolean
}

function parsePagesArgs(args: string[]): { action: string; flags: PagesFlags } {
  const flags: PagesFlags = { dryRun: false }
  let action = "pack"
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    if (a === "pages") continue
    if (a === "pack" || a === "deploy") {
      action = a
      continue
    }
    if (a === "--dry-run") {
      flags.dryRun = true
      continue
    }
    if (a === "--dir") {
      flags.dir = args[++i]
      continue
    }
    if (a === "--shell") {
      flags.shell = args[++i]
      continue
    }
    if (a === "--out") {
      flags.out = args[++i]
      continue
    }
  }
  return { action, flags }
}

function walkForRegistry(start: string): string | undefined {
  let current = resolve(start)
  while (true) {
    if (existsSync(join(current, PAGES_REGISTRY_FILE))) return current
    const parent = resolve(current, "..")
    if (parent === current) return undefined
    current = parent
  }
}

export function findPagesVault(startDir: string = process.cwd()): string {
  const found = walkForRegistry(startDir)
  if (!found) {
    throw new Error(
      `找不到文稿仓（向上未找到 ${PAGES_REGISTRY_FILE}）。在 innate-wip 根目录运行，或传 --dir。`
    )
  }
  return found
}

export function loadPagesRegistry(vault: string): DomainPagesRegistry {
  return parseDomainPagesRegistry(
    readFileSync(join(vault, PAGES_REGISTRY_FILE), "utf8")
  )
}

export function overlayDomainContent(
  vault: string,
  srcRel: string,
  destDir: string
): string[] {
  const srcDir = resolve(vault, srcRel)
  if (!existsSync(srcDir)) {
    throw new Error(`正文目录不存在: ${srcDir}`)
  }
  const files = walkMarkdown(srcDir)
  if (files.length === 0) {
    throw new Error(`没有 markdown: ${srcDir}`)
  }
  mkdirSync(destDir, { recursive: true })
  for (const rel of files) {
    const dest = join(destDir, rel)
    mkdirSync(dirname(dest), { recursive: true })
    cpSync(join(srcDir, rel), dest)
  }
  writeFileSync(
    join(destDir, "index.json"),
    `${JSON.stringify({ posts: files }, null, 2)}\n`
  )
  return files
}

function walkMarkdown(dir: string, prefix = ""): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkMarkdown(abs, rel))
      continue
    }
    if (/\.(md|mdx)$/i.test(entry.name)) out.push(rel)
  }
  return out.sort()
}

export function overlaySitePage(
  vault: string,
  srcRel: string,
  destFile: string
): void {
  const src = resolve(vault, srcRel)
  if (!existsSync(src)) {
    throw new Error(`站点页不存在: ${srcRel}`)
  }
  mkdirSync(dirname(destFile), { recursive: true })
  cpSync(src, destFile)
}

export function writeSiteManifest(
  outDir: string,
  registry: DomainPagesRegistry
): void {
  writeFileSync(
    join(outDir, "site.json"),
    `${JSON.stringify(siteManifestFromRegistry(registry), null, 2)}\n`
  )
}

function cacheDir(): string {
  return join(homedir(), ".cache", "innate-fe-cli", "pages-kit")
}

function githubToken(): string {
  return (
    process.env.FE_TEMPLATES_TOKEN ||
    process.env.GH_TOKEN ||
    process.env.GITHUB_TOKEN ||
    ""
  )
}

function downloadReleaseAsset(
  repo: string,
  tag: string,
  filename: string,
  destDir: string
): string {
  mkdirSync(destDir, { recursive: true })
  const dest = join(destDir, filename)
  if (existsSync(dest)) return dest
  const token = githubToken()
  if (!token) {
    throw new Error(
      `下载 ${repo}@${tag}/${filename} 需要 FE_TEMPLATES_TOKEN 或 GH_TOKEN`
    )
  }
  execSync(
    `gh release download ${tag} --repo ${repo} --pattern ${filename} --dir ${destDir} --clobber`,
    {
      stdio: "inherit",
      env: { ...process.env, GH_TOKEN: token, GH_PROMPT_DISABLED: "1" },
    }
  )
  if (!existsSync(dest)) {
    throw new Error(`下载后仍找不到 ${dest}`)
  }
  return dest
}

function nearbyShellZip(vault: string, shellName: string): string | undefined {
  const candidates = [join(vault, shellName)]
  return candidates.find((p) => existsSync(p))
}

function resolveShellZip(
  vault: string,
  registry: DomainPagesRegistry,
  flags: PagesFlags
): string {
  if (flags.shell) {
    const abs = resolve(flags.shell)
    if (!existsSync(abs)) throw new Error(`--shell 不存在: ${abs}`)
    return abs
  }
  if (process.env.PAGES_SHELL_ZIP) {
    const abs = resolve(process.env.PAGES_SHELL_ZIP)
    if (!existsSync(abs)) {
      throw new Error(`PAGES_SHELL_ZIP 不存在: ${abs}`)
    }
    return abs
  }
  const nearby = nearbyShellZip(vault, registry.template.shell)
  if (nearby) return nearby
  return downloadReleaseAsset(
    registry.template.repo,
    registry.template.release,
    registry.template.shell,
    cacheDir()
  )
}

function unzipTo(zip: string, outDir: string): void {
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })
  // 自己解 zip：外部 `unzip` 在 Windows 原生环境不存在
  const written = extractZip(zip, outDir)
  console.log(`  解压 ${written.length} 个文件 → ${outDir}`)
}

export function packPages(vault: string, flags: PagesFlags): string {
  const registry = loadPagesRegistry(vault)
  const outDir = resolve(vault, flags.out || registry.pages.outDir)
  if (flags.dryRun) {
    console.log(`(dry-run) pack ${vault} → ${outDir}`)
    return outDir
  }
  const zip = resolveShellZip(vault, registry, flags)
  console.log(`  shell: ${zip}`)
  unzipTo(zip, outDir)
  if (registry.site.home) {
    overlaySitePage(vault, registry.site.home, join(outDir, "pages/home.md"))
    console.log(`  site: home → ${join(outDir, "pages")}`)
  }
  writeSiteManifest(outDir, registry)
  for (const domain of registry.domains) {
    const mount = join(outDir, domain.mount)
    const files = overlayDomainContent(vault, domain.content, mount)
    console.log(`  ${domain.id}: ${files.length} posts → ${mount}`)
  }
  if (!existsSync(join(outDir, "index.html"))) {
    throw new Error(`产物缺少 index.html: ${outDir}`)
  }
  console.log(`✔ Pages 产物: ${outDir}`)
  return outDir
}

export async function runPages(args: string[]): Promise<void> {
  const { action, flags } = parsePagesArgs(args)
  const vault = flags.dir ? resolve(flags.dir) : findPagesVault()
  if (action !== "pack" && action !== "deploy") {
    console.error(
      "用法: innate-fe-cli pages <pack|deploy> [--dir <vault>] [--shell zip] [--out dir]"
    )
    process.exit(2)
  }
  const outDir = packPages(vault, flags)
  if (action === "deploy") {
    console.log(
      "GitHub Pages：把该目录作为 artifact 上传（见 innate-wip/.github/workflows/deploy-pages.yml）。"
    )
    console.log(`  path: ${outDir}`)
  }
}
