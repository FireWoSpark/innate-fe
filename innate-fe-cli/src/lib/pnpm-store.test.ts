import { afterAll, describe, expect, it } from "bun:test"
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  classifyStoreDirValue,
  collectStoreIssues,
  findForeignLockfiles,
  findProjectStores,
  readNpmrcStoreDir,
  readStoreDirEnv,
  sampleHardLinkStats,
} from "./pnpm-store"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-pnpm-store-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("readStoreDirEnv", () => {
  it("优先 pnpm_config_，兜底 npm_config_，空值视为未设置", () => {
    expect(readStoreDirEnv({})).toBeUndefined()
    expect(readStoreDirEnv({ npm_config_store_dir: " " })).toBeUndefined()
    expect(readStoreDirEnv({ npm_config_store_dir: "/x" })).toBe("/x")
    expect(
      readStoreDirEnv({
        pnpm_config_store_dir: "/a",
        npm_config_store_dir: "/b",
      })
    ).toBe("/a")
  })
})

describe("classifyStoreDirValue", () => {
  const cwd = "/repo"
  const home = "/Users/me"

  it("~ 开头的值按 home 下的绝对路径对待（pnpm 自己会展开）", () => {
    expect(classifyStoreDirValue("~/.pnpm-store", cwd, home)).toEqual({
      kind: "home",
      resolved: "/Users/me/.pnpm-store",
    })
    expect(classifyStoreDirValue("~", cwd, home).kind).toBe("home")
  })

  it("相对路径解析在 cwd 内 → project-local", () => {
    expect(classifyStoreDirValue(".pnpm-store", cwd, home).kind).toBe(
      "project-local"
    )
  })

  it("相对路径解析在 cwd 外 → relative", () => {
    expect(classifyStoreDirValue("../store", cwd, home).kind).toBe("relative")
  })

  it("home 下的绝对路径 → home", () => {
    expect(
      classifyStoreDirValue("/Users/me/Library/pnpm/store", cwd, home).kind
    ).toBe("home")
  })

  it("项目内的绝对路径 → project-local", () => {
    expect(classifyStoreDirValue("/repo/.pnpm-store", cwd, home).kind).toBe(
      "project-local"
    )
  })

  it("home 外的绝对路径 → other-absolute", () => {
    expect(classifyStoreDirValue("/Volumes/x/store", cwd, home).kind).toBe(
      "other-absolute"
    )
  })
})

describe("findProjectStores", () => {
  it("找到根下与成员内的 .pnpm-store，跳过 node_modules 与隐藏目录", () => {
    const root = join(tmp, "proj")
    mkdirSync(join(root, "node_modules", ".pnpm-store"), { recursive: true })
    mkdirSync(join(root, ".git", ".pnpm-store"), { recursive: true })
    mkdirSync(join(root, ".pnpm-store"), { recursive: true })
    mkdirSync(join(root, "members", "sub", ".pnpm-store"), { recursive: true })
    expect(findProjectStores(root, 3).sort()).toEqual(
      [
        join(root, ".pnpm-store"),
        join(root, "members", "sub", ".pnpm-store"),
      ].sort()
    )
  })
})

describe("readNpmrcStoreDir", () => {
  it("解析 store-dir，忽略注释与其它键，去引号", () => {
    expect(readNpmrcStoreDir("registry=https://x\nstore-dir=/g/store\n")).toBe(
      "/g/store"
    )
    expect(readNpmrcStoreDir('# c\n; c2\nstore-dir = "/q/s"\n')).toBe("/q/s")
    expect(readNpmrcStoreDir("store-dir=\n")).toBeUndefined()
    expect(readNpmrcStoreDir("registry=https://x\n")).toBeUndefined()
  })
})

describe("findForeignLockfiles", () => {
  it("标出 npm/yarn（error）与 bun（warn），跳过 node_modules", () => {
    const root = join(tmp, "locks")
    mkdirSync(join(root, "node_modules"), { recursive: true })
    writeFileSync(join(root, "node_modules", "package-lock.json"), "{}")
    writeFileSync(join(root, "package-lock.json"), "{}")
    writeFileSync(join(root, "yarn.lock"), "")
    writeFileSync(join(root, "bun.lock"), "")
    const byName = Object.fromEntries(
      findForeignLockfiles(root).map((f) => [f.name, f.severity])
    )
    expect(byName).toEqual({
      "package-lock.json": "error",
      "yarn.lock": "error",
      "bun.lock": "warn",
    })
  })

  it("bun 原生项目目录（innate-fe-cli）的 bun.lock 豁免", () => {
    const root = join(tmp, "bun-native")
    mkdirSync(join(root, "innate-fe-cli"), { recursive: true })
    writeFileSync(join(root, "innate-fe-cli", "bun.lock"), "")
    writeFileSync(join(root, "package-lock.json"), "{}")
    const names = findForeignLockfiles(root).map((f) => f.name)
    expect(names).toEqual(["package-lock.json"])
  })
})

describe("sampleHardLinkStats", () => {
  it("统计 nlink>1，跳过符号链接", () => {
    const dir = join(tmp, "nm", "a", "pkg")
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, "linked.ts"), "x")
    linkSync(join(dir, "linked.ts"), join(dir, "alias.ts"))
    writeFileSync(join(dir, "solo.ts"), "y")
    symlinkSync(dir, join(dir, "self-link"))
    const stats = sampleHardLinkStats(join(tmp, "nm"))
    expect(stats.sampled).toBe(3)
    expect(stats.hardLinked).toBe(2)
  })
})

describe("collectStoreIssues", () => {
  const clean = (over: Record<string, unknown> = {}) =>
    collectStoreIssues({
      repoRoot: "/repo",
      cwd: "/repo",
      home: "/Users/me",
      pnpmVersion: "12.0.0",
      effectiveStorePath: "/Users/me/Library/pnpm/store/v11",
      ...over,
    })
  const hasError = (report: { issues: Array<{ severity: string }> }) =>
    report.issues.some((i) => i.severity === "error")

  it("干净配置无 error", () => {
    expect(hasError(clean())).toBe(false)
  })

  it("pnpm 缺失 → error", () => {
    expect(
      hasError(clean({ pnpmVersion: undefined, effectiveStorePath: undefined }))
    ).toBe(true)
  })

  it("store 解析到项目内 → error", () => {
    expect(
      hasError(clean({ effectiveStorePath: "/repo/.pnpm-store/v3" }))
    ).toBe(true)
  })

  it("store-dir env 的 ~ 值不报错（pnpm 会展开），相对路径 → error", () => {
    expect(
      hasError(clean({ env: { pnpm_config_store_dir: "~/.pnpm-store" } }))
    ).toBe(false)
    expect(
      hasError(clean({ env: { npm_config_store_dir: ".pnpm-store" } }))
    ).toBe(true)
  })

  it(".npmrc 的 store-dir → warn 不 error", () => {
    const report = clean({ npmrcContent: "store-dir=/x\n" })
    expect(hasError(report)).toBe(false)
    expect(
      report.issues.some(
        (i) => i.severity === "warn" && i.message.includes(".npmrc")
      )
    ).toBe(true)
  })

  it("node_modules 缺失 → 跳过抽样", () => {
    expect(clean().info.some((l) => l.includes("跳过硬链接抽样"))).toBe(true)
  })
})
