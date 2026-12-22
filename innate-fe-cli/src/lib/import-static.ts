/**
 * T08 静态插件导入（核心逻辑，bun 运行）：
 * 把外部静态产物安全地导入 webshell 的 public/plugins/<id>/，
 * 并以 runtime: iframe + origins: ["self"] 登记 static-manifests.json。
 *
 * 安全清单（源自 tasks/features/skill-refine/P0-03 治理记录）：
 * - 远端 git 源默认拒绝执行任何 install/build，需显式 --trust-source
 * - 产物必须是纯静态（根 index.html）
 * - 拒绝 symlink、拒绝路径逃逸
 * - staging 目录校验通过后原子替换（旧目录先挪 .trash）
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { isAbsolute, join, relative, resolve } from "node:path"
import { tmpdir } from "node:os"
import { paths } from "../root"

export interface ImportStaticOptions {
  id: string
  /** 本地目录或 git URL */
  from: string
  name?: string
  /** 允许远端源：clone / 执行 build 命令 */
  trustSource?: boolean
  /** 在 clone 内执行的构建命令（需 trustSource） */
  buildCommand?: string
  pluginsDir?: string
  manifestsPath?: string
}

export interface StaticManifestFile {
  plugins: Array<{
    protocol: "innate.web-plugin.v1"
    id: string
    name: string
    runtime: "iframe"
    iframeSrc: string
    origins: string[]
    nav: { label: string; order: number }
  }>
}

const ID_RE = /^[a-z][a-z0-9-]*$/

function isGitUrl(value: string): boolean {
  return (
    /^(https?:\/\/|git@|ssh:\/\/git@)/.test(value) || value.endsWith(".git")
  )
}

function run(
  cmd: string[],
  opts: { cwd?: string } = {}
): { ok: boolean; output: string } {
  const proc = Bun.spawnSync(cmd, {
    cwd: opts.cwd,
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    ok: proc.exitCode === 0,
    output:
      `${proc.stdout?.toString() ?? ""}${proc.stderr?.toString() ?? ""}`.trim(),
  }
}

/** 产物校验：根 index.html 存在、无 symlink、无路径逃逸。 */
export function validateArtifactDir(dir: string): string[] {
  const errors: string[] = []
  if (!existsSync(dir)) return [`产物目录不存在: ${dir}`]
  if (!statSync(dir).isDirectory()) return [`${dir} 不是目录`]
  if (!existsSync(join(dir, "index.html")))
    errors.push(`产物根缺少 index.html（纯静态约定）: ${dir}`)

  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name)
      if (entry.isSymbolicLink()) {
        errors.push(`发现 symlink，拒绝导入: ${full}`)
        continue
      }
      const rel = relative(dir, full)
      if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
        errors.push(`路径逃逸，拒绝导入: ${full}`)
        continue
      }
      if (entry.isDirectory()) walk(full)
    }
  }
  walk(dir)
  return errors
}

/** 项目 Pages 的 PUBLIC_PATH 是 `/repo/`，iframe 必须带上同一前缀，否则静态清单会盖掉 plugin.json。 */
export function staticIframeSrc(id: string): string {
  const base = (process.env.PUBLIC_PATH ?? "/").replace(/\/$/, "")
  return `${base}/plugins/${id}/index.html`
}

function upsertManifest(manifestsPath: string, id: string, name: string): void {
  let file: StaticManifestFile = { plugins: [] }
  if (existsSync(manifestsPath)) {
    try {
      file = JSON.parse(
        readFileSync(manifestsPath, "utf8")
      ) as StaticManifestFile
    } catch {
      throw new Error(`static-manifests.json 解析失败: ${manifestsPath}`)
    }
  }
  const entry: StaticManifestFile["plugins"][number] = {
    protocol: "innate.web-plugin.v1",
    id,
    name,
    runtime: "iframe",
    iframeSrc: staticIframeSrc(id),
    origins: ["self"],
    nav: { label: name, order: 50 },
  }
  file.plugins = [entry, ...file.plugins.filter((p) => p.id !== id)]
  mkdirSync(resolve(manifestsPath, ".."), { recursive: true })
  writeFileSync(manifestsPath, `${JSON.stringify(file, null, 2)}\n`, "utf8")
}

function removeFromManifest(manifestsPath: string, id: string): boolean {
  if (!existsSync(manifestsPath)) return false
  const file = JSON.parse(
    readFileSync(manifestsPath, "utf8")
  ) as StaticManifestFile
  const before = file.plugins.length
  file.plugins = file.plugins.filter((p) => p.id !== id)
  if (file.plugins.length === before) return false
  writeFileSync(manifestsPath, `${JSON.stringify(file, null, 2)}\n`, "utf8")
  return true
}

/** 解析产物源：本地目录直接用；git URL 需 trustSource（clone 后找预构建目录或执行受信构建）。 */
function resolveSource(opts: ImportStaticOptions): string {
  if (!isGitUrl(opts.from)) {
    const dir = resolve(opts.from)
    if (!existsSync(dir)) throw new Error(`--from 目录不存在: ${dir}`)
    return dir
  }

  if (!opts.trustSource) {
    throw new Error(
      `拒绝远端源 ${opts.from}：默认只接受本地静态产物。远端 clone/构建需显式 --trust-source。`
    )
  }

  const cloneDir = mkdtempSync(join(tmpdir(), `plugin-${opts.id}-`))
  console.log(`[import] clone ${opts.from} → ${cloneDir}`)
  const clone = run(["git", "clone", "--depth", "1", opts.from, cloneDir])
  if (!clone.ok) throw new Error(`git clone 失败: ${clone.output}`)

  if (opts.buildCommand) {
    console.log(`[import] 受信构建: ${opts.buildCommand}`)
    const build = run(opts.buildCommand.split(/\s+/), { cwd: cloneDir })
    if (!build.ok) throw new Error(`构建失败:\n${build.output}`)
  }

  for (const candidate of [
    "dist-standalone",
    "dist",
    "build",
    "out",
    "static",
  ]) {
    const dir = join(cloneDir, candidate)
    if (existsSync(join(dir, "index.html"))) return dir
  }
  throw new Error(
    `clone 内未找到预构建静态目录（dist-standalone/dist/build/out/static）。请提供 --build-command 或改用本地产物目录。`
  )
}

export async function importStaticPlugin(
  opts: ImportStaticOptions
): Promise<string> {
  if (!ID_RE.test(opts.id))
    throw new Error(`插件 id 必须匹配 ${ID_RE.toString()}: "${opts.id}"`)

  const p = paths()
  const pluginsDir = opts.pluginsDir ?? p.pluginsPublic
  const manifestsPath = opts.manifestsPath ?? p.manifests
  const finalDir = join(pluginsDir, opts.id)
  const stagingDir = join(pluginsDir, ".staging", opts.id)
  const trashDir = join(pluginsDir, ".trash", opts.id)

  const sourceDir = resolveSource(opts)
  const errors = validateArtifactDir(sourceDir)
  if (errors.length > 0) {
    throw new Error(`产物校验失败:\n  - ${errors.join("\n  - ")}`)
  }

  // staging 拷贝 → 二次校验 → 原子替换（旧目录先挪 .trash）
  mkdirSync(stagingDir, { recursive: true })
  rmSync(stagingDir, { recursive: true, force: true })
  cpSync(sourceDir, stagingDir, { recursive: true })
  const stagingErrors = validateArtifactDir(stagingDir)
  if (stagingErrors.length > 0) {
    rmSync(stagingDir, { recursive: true, force: true })
    throw new Error(
      `staging 二次校验失败:\n  - ${stagingErrors.join("\n  - ")}`
    )
  }

  mkdirSync(finalDir, { recursive: true })
  mkdirSync(join(pluginsDir, ".trash"), { recursive: true })
  rmSync(trashDir, { recursive: true, force: true })
  if (existsSync(finalDir)) renameSync(finalDir, trashDir)
  renameSync(stagingDir, finalDir)
  rmSync(trashDir, { recursive: true, force: true })

  const name = opts.name ?? opts.id
  upsertManifest(manifestsPath, opts.id, name)
  return finalDir
}

export function removeStaticPlugin(
  id: string,
  opts: { pluginsDir?: string; manifestsPath?: string } = {}
): boolean {
  const p = paths()
  const pluginsDir = opts.pluginsDir ?? p.pluginsPublic
  const manifestsPath = opts.manifestsPath ?? p.manifests
  const finalDir = join(pluginsDir, id)
  const existed = existsSync(finalDir)
  rmSync(finalDir, { recursive: true, force: true })
  const removedFromManifest = removeFromManifest(manifestsPath, id)
  return existed || removedFromManifest
}
