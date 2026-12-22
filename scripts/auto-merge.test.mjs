import { describe, expect, it } from "bun:test"
import {
  commitRange,
  decidePrAction,
  needsSyntheticRefresh,
  parseWorktreePorcelain,
  prCommitSubjects,
  prTitleFromCommits,
} from "./auto-merge.mjs"

describe("decidePrAction", () => {
  it("有开着的 PR 就复用，不重复开", () => {
    expect(
      decidePrAction({
        hasOpenPr: true,
        pendingCount: 3,
        wouldConflict: true,
      })
    ).toBe("reuse")
  })

  it("没有待合并内容就什么都不做（分支内容已在 base 里）", () => {
    expect(
      decidePrAction({
        hasOpenPr: false,
        pendingCount: 0,
        wouldConflict: false,
      })
    ).toBe("nothing-to-merge")
  })

  it("有内容且合并干净就直接开 PR", () => {
    expect(
      decidePrAction({
        hasOpenPr: false,
        pendingCount: 2,
        wouldConflict: false,
      })
    ).toBe("create")
  })

  it("有内容但合并会冲突就改用合成分支", () => {
    expect(
      decidePrAction({
        hasOpenPr: false,
        pendingCount: 2,
        wouldConflict: true,
      })
    ).toBe("synthetic")
  })

  it("「查不到 PR」不等于「没东西可合」——按内容判定", () => {
    // 上一个 PR 已合并（查不到 open PR），但分支上还有新提交 → 仍要开 PR
    expect(
      decidePrAction({
        hasOpenPr: false,
        pendingCount: 1,
        wouldConflict: false,
      })
    ).toBe("create")
  })
})

describe("parseWorktreePorcelain", () => {
  const sample = [
    "worktree D:/repo",
    "HEAD abc123",
    "branch refs/heads/main",
    "",
    "worktree D:/repo-feature",
    "HEAD def456",
    "branch refs/heads/feature/x",
    "",
    "worktree D:/repo-detached",
    "HEAD 789abc",
    "detached",
    "",
  ].join("\n")

  it("解析出分支与 worktree 路径的对应", () => {
    const map = parseWorktreePorcelain(sample)
    expect(map.get("main")).toBe("D:/repo")
    expect(map.get("feature/x")).toBe("D:/repo-feature")
  })

  it("detached 的 worktree 不占任何分支", () => {
    const map = parseWorktreePorcelain(sample)
    expect(map.size).toBe(2)
    expect(map.has("detached")).toBe(false)
  })
})

describe("prCommitSubjects", () => {
  const commits = [
    { sha: "c3", tree: "t3", subject: "fix: 第三次提交" },
    { sha: "c2", tree: "t2", subject: "fix: 第二次提交" },
    { sha: "c1", tree: "t1", subject: "feat: 第一次提交" },
  ]

  it("没有落点时列出全部提交", () => {
    expect(prCommitSubjects(commits, null)).toEqual([
      "fix: 第三次提交",
      "fix: 第二次提交",
      "feat: 第一次提交",
    ])
  })

  it("落点之后才算本轮新提交（squash 合并过的旧提交不重复列）", () => {
    expect(prCommitSubjects(commits, "t1")).toEqual([
      "fix: 第三次提交",
      "fix: 第二次提交",
    ])
  })

  it("落点就是最新提交时，本轮没有新提交", () => {
    expect(prCommitSubjects(commits, "t3")).toEqual([])
  })

  it("找不到落点时退回列全部（不吞信息）", () => {
    expect(prCommitSubjects(commits, "tX")).toHaveLength(3)
  })
})

describe("commitRange", () => {
  it("有 merge-base 时只取分支上有、base 上没有的提交", () => {
    expect(commitRange("abc123", "feature/x")).toBe("abc123..feature/x")
  })

  it("没有 merge-base 时退回整条分支", () => {
    expect(commitRange("", "feature/x")).toBe("feature/x")
  })
})

describe("prTitleFromCommits", () => {
  const commits = [
    { sha: "c3", tree: "t3", subject: "fix: 第三次提交" },
    { sha: "c2", tree: "t2", subject: "fix: 第二次提交" },
    { sha: "c1", tree: "t1", subject: "feat: 第一次提交" },
  ]

  it("取本轮最早的提交当标题", () => {
    expect(prTitleFromCommits(commits, null, "feature/x")).toBe(
      "feat: 第一次提交"
    )
  })

  it("有落点时只用落点之后（本轮）的提交", () => {
    expect(prTitleFromCommits(commits, "t1", "feature/x")).toBe(
      "fix: 第二次提交"
    )
  })

  it("本轮没有新提交时退回分支名", () => {
    expect(prTitleFromCommits(commits, "t3", "feature/x")).toBe(
      "feat: feature/x"
    )
  })
})

describe("needsSyntheticRefresh", () => {
  it("远端合成分支内容与分支一致时不用刷新", () => {
    expect(needsSyntheticRefresh("tree-a", "tree-a")).toBe(false)
  })

  it("分支有新提交时需要刷新（否则 PR 会丢掉新改动）", () => {
    expect(needsSyntheticRefresh("tree-a", "tree-b")).toBe(true)
  })

  it("查不到远端合成分支时需要刷新", () => {
    expect(needsSyntheticRefresh("", "tree-b")).toBe(true)
    expect(needsSyntheticRefresh("tree-b", "")).toBe(true)
  })
})
