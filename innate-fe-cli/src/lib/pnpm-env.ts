/**
 * pnpm 环境变量的持久化。
 *
 * pnpm 11+ 出于安全**不读项目 .npmrc 里的 `store-dir` / `pm-on-fail`**，
 * 只能走环境变量。不配的后果：装出来的依赖带着项目内的 `.pnpm-store`，
 * 同一份包在多个项目里各存一份（几百 MB × N），装得慢、还容易出「锁文件不一致」。
 *
 * `scripts/init.ts` 一直做这件事，但它是独立脚本、只在基础仓里跑；
 * 消费方项目 / 新机器走 `innate-fe-cli setup` 时也得能一步到位。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

/** 写进 shell rc 的块标记（幂等靠它）。 */
export const PNPM_ENV_BLOCK_MARK = "innate-fe pnpm env"

/** pnpm 读的环境变量：全局 store + 装不上时不中断。 */
export const PNPM_ENV_VARS: Record<string, string> = {
  pnpm_config_store_dir: "~/.pnpm-store",
  pnpm_config_pm_on_fail: "ignore",
}

export interface PersistEnvResult {
  /** 实际写了哪些文件。 */
  written: string[]
  /** 已经有该块、跳过的文件。 */
  skipped: string[]
  /** 写不了（没权限等）的文件。 */
  failed: string[]
}

/**
 * 把 pnpm 环境变量写进 shell rc（POSIX）。
 *
 * 只写存在的 rc 文件；一个都没有就退到 ~/.bashrc。
 * 幂等：块标记在就跳过。
 */
export function persistPnpmEnvPosix(
  homeDir: string = homedir(),
  vars: Record<string, string> = PNPM_ENV_VARS,
  mark: string = PNPM_ENV_BLOCK_MARK
): PersistEnvResult {
  const candidates = [
    "~/.zshrc",
    "~/.bashrc",
    "~/.bash_profile",
    "~/.profile",
  ].map((p) => join(homeDir, p.replace("~", "")))
  let targets = candidates.filter((p) => existsSync(p))
  if (targets.length === 0) targets = [join(homeDir, ".bashrc")]

  const block = [
    "",
    `# --- ${mark} (added by innate-fe-cli setup) ---`,
    ...Object.entries(vars).map(([k, v]) => `export ${k}="${v}"`),
    `# --- end ${mark} ---`,
    "",
  ].join("\n")

  const result: PersistEnvResult = { written: [], skipped: [], failed: [] }
  for (const file of targets) {
    try {
      const content = existsSync(file) ? readFileSync(file, "utf8") : ""
      if (content.includes(mark)) {
        result.skipped.push(file)
        continue
      }
      mkdirSync(dirname(file), { recursive: true })
      appendFileSync(file, block)
      result.written.push(file)
    } catch {
      result.failed.push(file)
    }
  }
  return result
}

/**
 * Windows：用 setx 写用户级永久变量。
 *
 * setx 对含特殊字符的值有 quirks（截断、等号），所以值里不含引号与等号之外
 * 的麻烦字符；写不了就如实返回失败，由调用方提示人工设置。
 */
export function persistPnpmEnvWindows(
  vars: Record<string, string> = PNPM_ENV_VARS
): PersistEnvResult {
  const result: PersistEnvResult = { written: [], skipped: [], failed: [] }
  for (const [k, v] of Object.entries(vars)) {
    try {
      const res = Bun.spawnSync(["setx", k, v], { stdout: "ignore" })
      if (res.exitCode === 0) result.written.push(k)
      else result.failed.push(k)
    } catch {
      result.failed.push(k)
    }
  }
  return result
}

/** 按平台持久化，并顺带设置当前进程的环境变量（当前进程立即生效）。 */
export function persistPnpmEnv(
  platform: string = process.platform,
  homeDir: string = homedir(),
  vars: Record<string, string> = PNPM_ENV_VARS
): PersistEnvResult {
  for (const [k, v] of Object.entries(vars)) {
    process.env[k] = v
  }
  if (platform === "win32") return persistPnpmEnvWindows(vars)
  return persistPnpmEnvPosix(homeDir, vars)
}
