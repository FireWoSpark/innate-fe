/**
 * 本地私有源的「全局宿主」：状态目录 + 端口归属探测。
 *
 * Verdaccio 是**本地全局**服务：所有 innate-fe 检出（不同路径、不同 worktree）
 * 共用同一个实例——同一份 storage、同一份 htpasswd、同一个账号。状态因此不能挂在
 * 某个检出的仓库里（旧做法 `<repo>/.verdaccio/`），而是放在系统级用户目录
 * `~/.innate-fe-cli/verdaccio/`。
 *
 * 端口被别的检出占用时（本机还跑着旧版 CLI 拉起的 per-repo Verdaccio），要分清
 * 「是自己的全局实例」还是「别人的 Verdaccio」，据此决定复用还是接管端口。
 */
import { execFileSync } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"

/** CLI 全局状态目录的环境变量名（测试隔离 / 多实例并行用）。 */
export const FE_CLI_HOME_ENV = "FE_CLI_HOME"

/** CLI 全局状态目录：~/.innate-fe-cli（FE_CLI_HOME 可覆盖）。 */
export function cliHomeDir(
  env: Record<string, string | undefined> = process.env,
  home: string = homedir()
): string {
  const override = env[FE_CLI_HOME_ENV]?.trim()
  return override ? override : join(home, ".innate-fe-cli")
}

/** Verdaccio 状态目录：<全局目录>/verdaccio。 */
export function verdaccioStateDir(
  env: Record<string, string | undefined> = process.env,
  home: string = homedir()
): string {
  return join(cliHomeDir(env, home), "verdaccio")
}

export interface VerdaccioState {
  dir: string
  config: string
  htpasswd: string
  storage: string
  pid: string
  log: string
  auth: string
  npmrc: string
}

/** 全局状态目录下的各文件路径。 */
export function verdaccioState(dir = verdaccioStateDir()): VerdaccioState {
  return {
    dir,
    config: join(dir, "config.yaml"),
    htpasswd: join(dir, "htpasswd"),
    storage: join(dir, "storage"),
    pid: join(dir, "verdaccio.pid"),
    log: join(dir, "verdaccio.log"),
    auth: join(dir, "auth.json"),
    npmrc: join(dir, "npmrc"),
  }
}

// ---------------------------------------------------------------------------
// 端口归属
// ---------------------------------------------------------------------------

export interface PortOwner {
  pid: number
  /** 进程命令行；读不到时为空串 */
  cmd: string
}

/** netstat -ano 输出里监听指定端口的 PID（Windows）。 */
export function parseNetstatListeners(out: string, port: number): number[] {
  const pids: number[] = []
  for (const line of out.split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/)
    if (cols.length < 4) continue
    if ((cols[cols.length - 2] ?? "").toUpperCase() !== "LISTENING") continue
    const m = /:(\d+)$/.exec(cols[1] ?? "")
    if (!m || Number(m[1]) !== port) continue
    const pid = Number(cols[cols.length - 1])
    if (Number.isInteger(pid) && pid > 0 && !pids.includes(pid)) pids.push(pid)
  }
  return pids
}

/** lsof -t / 纯 PID 列表输出里的 PID（POSIX）。 */
export function parsePidList(out: string): number[] {
  const pids: number[] = []
  for (const line of out.split(/\r?\n/)) {
    const pid = Number(line.trim())
    if (Number.isInteger(pid) && pid > 0 && !pids.includes(pid)) pids.push(pid)
  }
  return pids
}

/** ss -lptnH 输出里的 PID（POSIX，lsof 不可用时的退路）。 */
export function parseSsPids(out: string): number[] {
  const pids: number[] = []
  for (const m of out.matchAll(/pid=(\d+)/g)) {
    const pid = Number(m[1])
    if (Number.isInteger(pid) && pid > 0 && !pids.includes(pid)) pids.push(pid)
  }
  return pids
}

/** 命令行里是否像 verdaccio。 */
export function isVerdaccioCmd(cmd: string): boolean {
  return /verdaccio/i.test(cmd)
}

function normalizeForCompare(p: string): string {
  return p.replace(/\\/g, "/").toLowerCase()
}

/** 命令行是否引用了给定的配置文件路径（= 本 CLI 拉起的那个实例）。 */
export function cmdReferencesConfig(cmd: string, configPath: string): boolean {
  if (!cmd.trim() || !configPath) return false
  return normalizeForCompare(cmd).includes(normalizeForCompare(configPath))
}

/** 从命令行里取 verdaccio 的 `-c <config>` 路径（用于找回旧实例的状态目录）。 */
export function parseVerdaccioConfigPath(cmd: string): string | undefined {
  const m = /(?:-c|--config)\s+"?([^"\s]+)"?/.exec(cmd)
  return m?.[1]
}

/** 端口占用方的身份：自己的全局实例 / 别人的 Verdaccio / 非 Verdaccio / 看不清。 */
export type PortOwnerKind = "ours" | "verdaccio" | "foreign" | "unknown"

export function classifyPortOwner(
  owner: PortOwner,
  globalConfig: string,
  /** 本 CLI 记录的监听进程 pid（启动时写进 pid 文件）——命中即自己的实例。 */
  knownPid?: number
): PortOwnerKind {
  if (knownPid && owner.pid === knownPid) return "ours"
  if (!owner.cmd.trim()) return "unknown"
  if (cmdReferencesConfig(owner.cmd, globalConfig)) return "ours"
  if (isVerdaccioCmd(owner.cmd)) return "verdaccio"
  return "foreign"
}

function runQuiet(cmd: string, args: string[], timeout = 10_000): string {
  try {
    return execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout,
    })
  } catch {
    return ""
  }
}

/** wmic `get commandline` 输出里取命令行（跳过空行与表头）。 */
export function parseWmicCommandLine(out: string): string {
  for (const line of out.split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.toLowerCase() === "commandline") continue
    return t
  }
  return ""
}

/**
 * 进程命令行；读不到返回空串。
 *
 * Windows 上 wmic 多数新版本已移除，退到 PowerShell 的 Get-CimInstance（几秒级，
 * 所以超时给得宽一些）。POSIX 用 ps。
 */
export function processCommandLine(pid: number): string {
  if (process.platform === "win32") {
    const wmic = parseWmicCommandLine(
      runQuiet("wmic", [
        "process",
        "where",
        `processid=${pid}`,
        "get",
        "commandline",
      ])
    )
    if (wmic) return wmic
    return runQuiet(
      "powershell",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`,
      ],
      30_000
    ).trim()
  }
  return runQuiet("ps", ["-p", String(pid), "-o", "args="]).trim()
}

/** 进程是否还活着。 */
export function processAlive(pid: number): boolean {
  if (process.platform === "win32") {
    const out = runQuiet("tasklist", [
      "/FI",
      `PID eq ${pid}`,
      "/NH",
      "/FO",
      "CSV",
    ])
    return out.includes(`"${pid}"`)
  }
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** 结束进程（Windows 连子进程一起结束）。 */
export function killProcess(pid: number): void {
  if (process.platform === "win32") {
    runQuiet("taskkill", ["/pid", String(pid), "/t", "/f"])
    return
  }
  try {
    process.kill(pid, "SIGTERM")
  } catch {
    /* 已经退出 */
  }
}

/** 强杀进程（POSIX：SIGTERM 无效时兜底）。 */
export function forceKillProcess(pid: number): void {
  if (process.platform === "win32") {
    killProcess(pid)
    return
  }
  try {
    process.kill(pid, "SIGKILL")
  } catch {
    /* 已经退出 */
  }
}

/** 找出监听指定端口的进程；没人监听则 undefined。 */
export function findPortOwner(port: number): PortOwner | undefined {
  let pids: number[] = []
  if (process.platform === "win32") {
    pids = parseNetstatListeners(
      runQuiet("netstat", ["-ano", "-p", "tcp"]),
      port
    )
  } else {
    pids = parsePidList(
      runQuiet("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"])
    )
    if (pids.length === 0) {
      pids = parseSsPids(runQuiet("ss", ["-lptnH", `sport = :${port}`]))
    }
  }
  const pid = pids[0]
  if (!pid) return undefined
  return { pid, cmd: processCommandLine(pid) }
}
