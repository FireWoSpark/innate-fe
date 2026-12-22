import { afterAll, describe, expect, it } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  FE_ROOT_CONFIG_BASENAME,
  globalFeRootConfigPath,
  readFeRootConfig,
  removeFeRootConfigKey,
  writeFeRootConfig,
} from "./fe-root-config"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-fe-root-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("全局 feRoot 配置", () => {
  it("配置文件名与路径在用户 home 下（系统级地址）", () => {
    expect(FE_ROOT_CONFIG_BASENAME).toBe(".innate-fe-cli.json")
    expect(globalFeRootConfigPath("/home/u")).toBe(
      join("/home/u", ".innate-fe-cli.json")
    )
  })

  it("写入保留其它键", () => {
    const path = join(tmp, "cfg.json")
    writeFileSync(path, JSON.stringify({ other: 1 }))
    const next = writeFeRootConfig(path, { feRoot: "D:/fe" })
    expect(next).toEqual({ other: 1, feRoot: "D:/fe" })
    expect(JSON.parse(readFileSync(path, "utf8")).other).toBe(1)
  })

  it("删除键保留其它键", () => {
    const path = join(tmp, "cfg2.json")
    writeFeRootConfig(path, { feRoot: "D:/fe", other: 2 })
    const next = removeFeRootConfigKey(path, "feRoot")
    expect(next).toEqual({ other: 2 })
    expect(readFeRootConfig(path).feRoot).toBeUndefined()
  })

  it("文件不存在时读出空对象", () => {
    expect(readFeRootConfig(join(tmp, "missing.json"))).toEqual({})
  })
})
