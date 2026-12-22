/**
 * `innate-fe-cli fe-root` —— 基础仓指针（feRoot）的全局配置。
 *
 *   innate-fe-cli fe-root show        # 看当前解析到哪棵树、来源是什么
 *   innate-fe-cli fe-root set <dir>   # 把全局指针指向这份基础仓（写 ~/.innate-fe-cli.json）
 *   innate-fe-cli fe-root unset       # 删掉指针（回到自动发现）
 *
 * 指针是**系统级**的：私有源本身也是本地全局的（所有检出共用一个 Verdaccio），
 * 指针若各写各的，就会出现「发出去的不是刚改的那棵树」。
 */
import { existsSync } from "node:fs"
import { join, resolve } from "node:path"
import {
  globalFeRootConfigPath,
  readFeRootConfig,
  removeFeRootConfigKey,
  writeFeRootConfig,
} from "../lib/fe-root-config"
import { resolveFeRoot, type FeRootSource } from "./install"

export const FE_ROOT_MARKER = "plugins.registry.yaml"

const SOURCE_LABEL: Record<FeRootSource, string> = {
  flag: "--root",
  env: "环境变量 INNATE_FE_ROOT",
  cwd: "当前目录",
  self: "CLI 所在的基础仓",
  config: "配置文件",
  auto: "自动发现",
}

export function printFeRootUsage(code = 0): never {
  console.log(`用法: innate-fe-cli fe-root <show|set|unset> [dir]

  show          打印当前解析到的基础仓、来源与全局配置文件路径
  set <dir>     把全局指针指向 <dir>（写 ${globalFeRootConfigPath()}）
  unset         删掉全局指针里的 feRoot（回到自动发现）

  全局配置文件：${globalFeRootConfigPath()}
  配置文件内容形如 {"feRoot":"<基础仓路径>"}`)
  process.exit(code)
}

/** 目录是不是基础仓（选包清单 + packages/，消费方仓不算）。 */
export function isFeRootDir(dir: string): boolean {
  return (
    existsSync(join(dir, FE_ROOT_MARKER)) && existsSync(join(dir, "packages"))
  )
}

export interface FeRootOptions {
  /** 全局配置文件路径（缺省 ~/.innate-fe-cli.json）。 */
  configPath?: string
  /** 判定「当前目录」的起点（缺省 process.cwd()）。 */
  cwd?: string
}

export function runFeRoot(args: string[], opts: FeRootOptions = {}): void {
  const argv = args.filter((a) => a !== "fe-root")
  if (argv.includes("--help") || argv.includes("-h")) printFeRootUsage()
  const [sub, ...rest] = argv.filter((a) => !a.startsWith("-"))
  const configPath = opts.configPath ?? globalFeRootConfigPath()
  const cwd = opts.cwd ?? process.cwd()

  switch (sub) {
    case "show": {
      const cfg = readFeRootConfig(configPath)
      console.log(`全局配置: ${configPath}`)
      console.log(`配置里的 feRoot: ${cfg.feRoot ?? "(未设置)"}`)
      try {
        const res = resolveFeRoot(cwd, { cwdDir: cwd })
        console.log(
          `当前解析到: ${res.root}（${SOURCE_LABEL[res.source]}${res.detail ? ` ${res.detail}` : ""}）`
        )
      } catch (err) {
        console.log(
          `当前解析到: (解析失败) ${err instanceof Error ? err.message : String(err)}`
        )
      }
      return
    }
    case "set": {
      const dir = resolve(rest[0] ?? process.cwd())
      if (!isFeRootDir(dir)) {
        throw new Error(
          `不是 innate-fe 基础仓（找不到 ${FE_ROOT_MARKER}）: ${dir}`
        )
      }
      writeFeRootConfig(configPath, { feRoot: dir })
      console.log(`✔ 全局指针已指向: ${dir}`)
      console.log(`  写入 ${configPath}`)
      return
    }
    case "unset": {
      if (!existsSync(configPath)) {
        console.log(`  没有全局配置文件（${configPath}），无需清理`)
        return
      }
      removeFeRootConfigKey(configPath, "feRoot")
      console.log(`✔ 已移除全局指针里的 feRoot（${configPath}）`)
      return
    }
    default:
      console.error(`未知子命令: ${sub || "(空)"}`)
      printFeRootUsage(2)
  }
}
