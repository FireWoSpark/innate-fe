/**
 * 基础仓指针（feRoot）的全局配置：`~/.innate-fe-cli.json`。
 *
 * 这是**系统级**地址：所有检出、所有消费方项目共用一个指针，指向「当前该发布哪棵
 * 源码树」。私有源本身也是本地全局的（见 `lib/registry-host.ts`），指针若各检出各
 * 写一份，就会出现「发布出去的不是刚改的那棵树」。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

/** 全局配置文件名（消费方目录与 home 都找这个名）。 */
export const FE_ROOT_CONFIG_BASENAME = ".innate-fe-cli.json"

export interface FeRootConfig {
  feRoot?: string
  [key: string]: unknown
}

/** 全局配置文件路径：~/.innate-fe-cli.json。 */
export function globalFeRootConfigPath(home: string = homedir()): string {
  return join(home, FE_ROOT_CONFIG_BASENAME)
}

/** 读配置；文件不存在返回空对象，非法 JSON 抛错。 */
export function readFeRootConfig(path: string): FeRootConfig {
  if (!existsSync(path)) return {}
  return JSON.parse(readFileSync(path, "utf8")) as FeRootConfig
}

/** 写配置（保留其它键）。 */
export function writeFeRootConfig(
  path: string,
  patch: FeRootConfig
): FeRootConfig {
  const next = { ...readFeRootConfig(path), ...patch }
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`, "utf8")
  return next
}

/** 删掉某个键（其余键保留）。 */
export function removeFeRootConfigKey(path: string, key: string): FeRootConfig {
  const current = readFeRootConfig(path)
  delete current[key]
  writeFileSync(path, `${JSON.stringify(current, null, 2)}\n`, "utf8")
  return current
}
