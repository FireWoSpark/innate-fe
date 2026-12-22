import { afterEach, describe, expect, it } from "bun:test"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  classifyTarget,
  parseReferences,
  planActions,
  remoteMatches,
  resolveDest,
} from "./clone-reference.mjs"

/** 临时 fixture 目录（测试只碰 tmpdir，绝不碰真实克隆目录）。 */
const fixtures = []

function makeTmpDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clone-reference-"))
  fixtures.push(dir)
  return dir
}

afterEach(() => {
  while (fixtures.length > 0) {
    fs.rmSync(fixtures.pop(), { recursive: true, force: true })
  }
})

/** 建一个带指定 origin 的真实 git 检出（只在 tmpdir 里）。 */
function makeGitFixture(remoteUrl) {
  const dir = makeTmpDir()
  const init = spawnSync("git", ["init", "-q", dir], { encoding: "utf8" })
  if (init.status !== 0) throw new Error(`git init 失败：${init.stderr}`)
  const add = spawnSync(
    "git",
    ["-C", dir, "remote", "add", "origin", remoteUrl],
    { encoding: "utf8" }
  )
  if (add.status !== 0) throw new Error(`git remote add 失败：${add.stderr}`)
  return dir
}

describe("parseReferences", () => {
  it("缺省值：path = 键名、ref = main、depth = 1", () => {
    expect(
      parseReferences({ "innate-fe-examples": { repo: "https://x/r.git" } })
    ).toEqual([
      {
        key: "innate-fe-examples",
        repo: "https://x/r.git",
        path: "innate-fe-examples",
        ref: "main",
        depth: 1,
      },
    ])
  })

  it("显式字段原样保留", () => {
    expect(
      parseReferences({
        demo: {
          repo: "https://x/r.git",
          path: "examples/demo",
          ref: "dev",
          depth: 0,
        },
      })
    ).toEqual([
      {
        key: "demo",
        repo: "https://x/r.git",
        path: "examples/demo",
        ref: "dev",
        depth: 0,
      },
    ])
  })

  it("null / undefined → 空数组", () => {
    expect(parseReferences(null)).toEqual([])
    expect(parseReferences(undefined)).toEqual([])
  })

  it("缺 repo throw", () => {
    expect(() => parseReferences({ a: {} })).toThrow("repo")
    expect(() => parseReferences({ a: { repo: "" } })).toThrow("repo")
    expect(() => parseReferences({ a: { repo: "   " } })).toThrow("repo")
  })

  it("非字符串字段 throw", () => {
    expect(() => parseReferences({ a: { repo: 123 } })).toThrow("字符串")
    expect(() =>
      parseReferences({ a: { repo: "https://x/r.git", path: 1 } })
    ).toThrow("字符串")
    expect(() =>
      parseReferences({ a: { repo: "https://x/r.git", ref: {} } })
    ).toThrow("字符串")
    expect(() => parseReferences({ a: "not-an-object" })).toThrow("对象")
    expect(() => parseReferences(["not", "an", "object"])).toThrow("对象")
  })

  it("depth 为负数或非整数 throw", () => {
    expect(() =>
      parseReferences({ a: { repo: "https://x/r.git", depth: -1 } })
    ).toThrow("非负整数")
    expect(() =>
      parseReferences({ a: { repo: "https://x/r.git", depth: 1.5 } })
    ).toThrow("非负整数")
  })

  it("path 是绝对路径 throw", () => {
    expect(() =>
      parseReferences({ a: { repo: "https://x/r.git", path: "C:\\abs" } })
    ).toThrow("相对仓根")
    expect(() =>
      parseReferences({ a: { repo: "https://x/r.git", path: "/abs" } })
    ).toThrow("相对仓根")
  })
})

describe("resolveDest", () => {
  const root = path.resolve(path.sep, "repo-root")

  it("缺省 path 时用键名", () => {
    const dest = resolveDest(root, { key: "demo" })
    expect(dest).toBe(path.resolve(root, "demo").replace(/\\/g, "/"))
  })

  it("嵌套相对路径", () => {
    const dest = resolveDest(root, { key: "demo", path: "examples/demo" })
    expect(dest).toBe(path.resolve(root, "examples/demo").replace(/\\/g, "/"))
  })

  it("反斜杠归一成正斜杠", () => {
    // 只在 Windows 上有意义：POSIX 下反斜杠是普通文件名字符
    if (process.platform !== "win32") return
    const dest = resolveDest(root, { key: "demo", path: "a\\b" })
    expect(dest).not.toContain("\\")
  })

  it("逃逸 ../evil throw", () => {
    expect(() => resolveDest(root, { key: "evil", path: "../evil" })).toThrow(
      "逃逸"
    )
    expect(() =>
      resolveDest(root, { key: "evil", path: "a/../../evil" })
    ).toThrow("逃逸")
  })

  it("绝对路径 throw", () => {
    expect(() => resolveDest(root, { key: "evil", path: "C:\\abs" })).toThrow(
      "逃逸"
    )
    expect(() => resolveDest(root, { key: "evil", path: "/abs" })).toThrow(
      "逃逸"
    )
  })

  it("path = 仓根本身 throw", () => {
    expect(() => resolveDest(root, { key: "self", path: "." })).toThrow("逃逸")
  })
})

describe("remoteMatches", () => {
  it("完全相同 → 匹配", () => {
    expect(
      remoteMatches(
        "https://github.com/qdriven/innate-fe-examples.git",
        "https://github.com/qdriven/innate-fe-examples.git"
      )
    ).toBe(true)
  })

  it("尾部 .git 后缀差异视为等价", () => {
    expect(
      remoteMatches(
        "https://github.com/qdriven/innate-fe-examples",
        "https://github.com/qdriven/innate-fe-examples.git"
      )
    ).toBe(true)
    expect(
      remoteMatches(
        "https://github.com/qdriven/innate-fe-examples.git",
        "https://github.com/qdriven/innate-fe-examples"
      )
    ).toBe(true)
  })

  it("尾部斜杠差异视为等价", () => {
    expect(
      remoteMatches("https://github.com/a/b/", "https://github.com/a/b.git")
    ).toBe(true)
  })

  it("不同仓 / 空串不匹配", () => {
    expect(
      remoteMatches("https://github.com/a/b", "https://github.com/a/c")
    ).toBe(false)
    expect(remoteMatches("", "https://github.com/a/b")).toBe(false)
    expect(remoteMatches("https://github.com/a/b", "")).toBe(false)
  })
})

describe("classifyTarget", () => {
  it("不存在 → absent", () => {
    const dir = makeTmpDir()
    expect(classifyTarget(path.join(dir, "nope"), "https://x/r.git")).toBe(
      "absent"
    )
  })

  it("空目录 → empty", () => {
    const dir = makeTmpDir()
    expect(classifyTarget(dir, "https://x/r.git")).toBe("empty")
  })

  it("非空无 .git → foreign", () => {
    const dir = makeTmpDir()
    fs.writeFileSync(path.join(dir, "file.txt"), "hi")
    expect(classifyTarget(dir, "https://x/r.git")).toBe("foreign")
  })

  it("有 .git 且 origin 匹配 → git", () => {
    const dir = makeGitFixture("https://github.com/a/b.git")
    expect(classifyTarget(dir, "https://github.com/a/b")).toBe("git")
  })

  it("有 .git 但 origin 不匹配 → foreign", () => {
    const dir = makeGitFixture("https://github.com/a/other.git")
    expect(classifyTarget(dir, "https://github.com/a/b.git")).toBe("foreign")
  })

  it("有 .git 但读不到 origin → foreign", () => {
    const dir = makeTmpDir()
    fs.mkdirSync(path.join(dir, ".git"))
    expect(classifyTarget(dir, "https://github.com/a/b.git")).toBe("foreign")
  })

  it("路径是文件 → foreign", () => {
    const dir = makeTmpDir()
    const file = path.join(dir, "a-file")
    fs.writeFileSync(file, "x")
    expect(classifyTarget(file, "https://x/r.git")).toBe("foreign")
  })
})

describe("planActions", () => {
  const states = [
    { key: "absent", state: "absent" },
    { key: "empty", state: "empty" },
    { key: "git-clean", state: "git", dirty: false },
    { key: "git-dirty", state: "git", dirty: true },
    { key: "foreign", state: "foreign" },
  ]
  const actionOf = (plan, key) => plan.find((p) => p.key === key).action

  it("default：absent/empty → clone、git → skip、foreign → error（脏树不影响）", () => {
    const plan = planActions(states, "default")
    expect(actionOf(plan, "absent")).toBe("clone")
    expect(actionOf(plan, "empty")).toBe("clone")
    expect(actionOf(plan, "git-clean")).toBe("skip")
    expect(actionOf(plan, "git-dirty")).toBe("skip")
    expect(actionOf(plan, "foreign")).toBe("error")
  })

  it("update：git → update、absent/empty → clone、foreign → error", () => {
    const plan = planActions(states, "update")
    expect(actionOf(plan, "absent")).toBe("clone")
    expect(actionOf(plan, "empty")).toBe("clone")
    expect(actionOf(plan, "git-clean")).toBe("update")
    expect(actionOf(plan, "foreign")).toBe("error")
  })

  it("update：脏树的 git 检出拒绝更新", () => {
    const plan = planActions(states, "update")
    expect(actionOf(plan, "git-dirty")).toBe("error")
  })

  it("check：absent/empty 计入缺失、git → ok、foreign → error", () => {
    const plan = planActions(states, "check")
    expect(actionOf(plan, "absent")).toBe("missing")
    expect(actionOf(plan, "empty")).toBe("missing")
    expect(actionOf(plan, "git-clean")).toBe("ok")
    expect(actionOf(plan, "git-dirty")).toBe("ok")
    expect(actionOf(plan, "foreign")).toBe("error")
  })

  it("未知模式 throw", () => {
    expect(() => planActions([], "bogus")).toThrow("未知模式")
  })
})
