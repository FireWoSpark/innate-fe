import { afterAll, describe, expect, it } from "bun:test"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  persistPnpmEnvPosix,
  PNPM_ENV_BLOCK_MARK,
  PNPM_ENV_VARS,
} from "./pnpm-env"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-pnpm-env-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("persistPnpmEnvPosix", () => {
  it("往 rc 文件里写变量块", () => {
    const home = join(tmp, "home-a")
    mkdirSync(home, { recursive: true })
    writeFileSync(join(home, ".zshrc"), "# 已有内容\n", { flag: "w" })
    const res = persistPnpmEnvPosix(home)
    expect(res.written).toHaveLength(1)
    const content = readFileSync(join(home, ".zshrc"), "utf8")
    expect(content).toContain("# 已有内容")
    expect(content).toContain(PNPM_ENV_BLOCK_MARK)
    for (const [k, v] of Object.entries(PNPM_ENV_VARS)) {
      expect(content).toContain(`export ${k}="${v}"`)
    }
  })

  it("重复跑不重复写（幂等）", () => {
    const home = join(tmp, "home-b")
    mkdirSync(home, { recursive: true })
    writeFileSync(join(home, ".bashrc"), "", { flag: "w" })
    persistPnpmEnvPosix(home)
    const first = readFileSync(join(home, ".bashrc"), "utf8")
    const res = persistPnpmEnvPosix(home)
    expect(res.skipped).toHaveLength(1)
    expect(readFileSync(join(home, ".bashrc"), "utf8")).toBe(first)
  })

  it("一个 rc 都没有时退到 ~/.bashrc", () => {
    const home = join(tmp, "home-c")
    mkdirSync(home, { recursive: true })
    const res = persistPnpmEnvPosix(home)
    expect(res.written).toEqual([join(home, ".bashrc")])
    expect(readFileSync(join(home, ".bashrc"), "utf8")).toContain(
      PNPM_ENV_BLOCK_MARK
    )
  })

  it("多个 rc 都写（用户可能在 zshrc 与 bashrc 都配过）", () => {
    const home = join(tmp, "home-d")
    mkdirSync(home, { recursive: true })
    writeFileSync(join(home, ".zshrc"), "", { flag: "w" })
    writeFileSync(join(home, ".bashrc"), "", { flag: "w" })
    const res = persistPnpmEnvPosix(home)
    expect(res.written).toHaveLength(2)
  })
})
