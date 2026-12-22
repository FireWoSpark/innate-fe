// fix-store-links.mjs 的行为测试：用临时目录模拟仓根 + node_modules/.pnpm 布局，
// 以子进程方式跑脚本（脚本以 process.cwd() 为仓根）。
import { afterAll, describe, expect, it } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"

const SCRIPT = join(import.meta.dir, "fix-store-links.mjs")
const tmp = mkdtempSync(join(tmpdir(), "fix-store-links-test-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

/** 搭一个假仓：store 里有 react@1 和 react-dom@1，外加一个仓外 store 模拟污染源 */
function makeRepo(name) {
  const root = join(tmp, name)
  const store = join(root, "node_modules", ".pnpm")
  mkdirSync(join(store, "react@1", "node_modules", "react"), { recursive: true })
  mkdirSync(join(store, "react-dom@1", "node_modules", "react-dom"), {
    recursive: true,
  })
  mkdirSync(join(root, "packages", "app", "node_modules"), { recursive: true })
  const outside = join(tmp, `${name}-outside`, "node_modules", ".pnpm")
  mkdirSync(join(outside, "react-dom@1", "node_modules", "react-dom"), {
    recursive: true,
  })
  return { root, store, outside }
}

function run(cwd, check = false) {
  return spawnSync("node", [SCRIPT, ...(check ? ["--check"] : [])], {
    cwd,
    encoding: "utf8",
  })
}

describe("fix-store-links", () => {
  it("干净仓库：--check 通过，不改任何链接", () => {
    const { root, store } = makeRepo("clean")
    const link = join(root, "packages", "app", "node_modules", "react")
    symlinkSync(
      join(store, "react@1", "node_modules", "react"),
      link,
      "dir"
    )
    const before = readlinkSync(link)
    const r = run(root, true)
    expect(r.status).toBe(0)
    expect(readlinkSync(link)).toBe(before)
  })

  it("仓外 store 链接：--check 报 1；修复模式重写回本仓 store", () => {
    const { root, store, outside } = makeRepo("polluted")
    const link = join(root, "packages", "app", "node_modules", "react-dom")
    symlinkSync(
      join(outside, "react-dom@1", "node_modules", "react-dom"),
      link,
      "dir"
    )
    expect(run(root, true).status).toBe(1)

    const fix = run(root)
    expect(fix.status).toBe(0)
    // 重写后链接解析回本仓 store 内的 react-dom
    expect(realpathSync(link)).toBe(
      realpathSync(join(store, "react-dom@1", "node_modules", "react-dom"))
    )
    expect(run(root, true).status).toBe(0)
  })

  it("本仓 store 缺目标时：删掉悬空链接，交 install 重建", () => {
    const { root, outside } = makeRepo("missing")
    // 仓外 store 里放一个本仓没有的版本（vitest@9），确保走删除分支
    mkdirSync(join(outside, "vitest@9", "node_modules", "vitest"), {
      recursive: true,
    })
    const link = join(root, "packages", "app", "node_modules", "vitest")
    symlinkSync(join(outside, "vitest@9", "node_modules", "vitest"), link, "dir")
    const r = run(root)
    expect(r.status).toBe(0)
    // 本仓没有 vitest 的 store 条目 → 链接被删除而非指向仓外
    expect(existsSync(link)).toBe(false)
  })
})
