---
name: fe-merge
description: >
  任务完成后的收口：feature 分支（可能是 worktree 里的）通过 PR 合并回 main；
  含 auto-merge 脚本。Merge a finished feature branch via
  PR. 触发词：合并、merge、收口、PR merge、自动合并、开 PR。
disable-model-invocation: true
---

# fe-merge — 任务收口与 PR 合并

前端任务**完成之后**的收口：验证 → 提交 → 推送 → 开 PR → 合并 → 同步 `main`。执行体 `scripts/auto-merge.mjs`（只调它，不手搓 `gh` 命令；`pnpm task:merge` 是同款入口）；通用约束见 `fe-overview`，验证口径见 `fe-verify`。

## 何时使用

- 任务在 feature 分支做完、验证已过，要合回 `main`。
- 排查「分支推了但 PR 没合 / 本地 main 没同步」。

## 必填输入

```text
分支: (feature 分支名，省略则用当前分支)
目标: (main，默认)
门禁: (pnpm ci:check | skip，默认 ci:check)
```

## 工作流

### 1. 确认前置

三条前置——工作树干净、非 `main`、已全部推送——`auto-merge.mjs` 自检，不满足直接拒绝；排障才手动查（`git status --porcelain` / `git rev-parse --abbrev-ref HEAD` / `git rev-list --count @{u}..HEAD`）。

### 2. 跑收口

```bash
pnpm task:merge                          # 同款入口（= 下面的完整模式）
bun scripts/auto-merge.mjs               # 完整：ci:check → PR → 等 CI → 合并 → 同步 main
bun scripts/auto-merge.mjs --dry-run     # 只看将要做什么
bun scripts/auto-merge.mjs --skip-check  # 跳过本地门禁（交给 PR 的 CI）
bun scripts/auto-merge.mjs --now         # 不等 CI：检查已绿就合，没绿就不动
```

流程：门禁 → 建 / 复用 PR → **自己轮询等 CI 全绿** → `gh pr merge --squash` → 快进本地 `main` → 删本地分支（`--keep-branch` 可保留；分支被 worktree 占用时保留，需先 detach 再删）。各步失败即停并报原因。

脚本还兜住三种「看起来会失败」的情况：已有合并 PR 后又有新提交、squash 后历史分叉、`main` 被另一 worktree 占用；细节见 `docs/use-cases/08-auto-merge-hook.md` 与 `scripts/auto-merge.mjs` 头注。

> 收口是**手动**执行：原「提交后自动合并」的 post-commit hook（shell 脚本）已于 2026-11-15 移除（跨系统 shell 脚本统一消灭），自动合并现在一律走 `pnpm task:merge`。

### 3. 收口后核对

```bash
git log --oneline origin/main -3         # 合并已落地
git status --short                       # 当前 worktree 无残留
git -C <main 所在检出> log --oneline -1  # 该 worktree 已快进（脚本会打路径）
gh pr list --state merged --limit 3      # PR 状态为 MERGED
```

## 禁忌

- ❌ 在 `main` 上直接提交；绕过 `gh` 手搓 `git push origin main`——只走 PR。
- ❌ 门禁没过就 `--skip-check` 硬合——前提是**PR 的 CI 在跑**，不是「懒得跑」。
- ❌ 把「查不到检查」当「全绿」——PR 刚建好检查还没调度，按未绿处理。
- ❌ 拿 `gh pr view` 找分支上的 PR——它只返回**最近一个**不看状态：上一个已合并、新提交未开 PR 时会误判「已合过」。
- ❌ 用 `gh pr merge --auto` 当保险——没配 required status checks 的私有仓会立刻合（PR #12/#13 前科），判断权留脚本；理由见 `docs/use-cases/08-auto-merge-hook.md`。

## 完成标准

- [ ] `bun scripts/auto-merge.mjs` 退出码 0，输出「✔ 收口完成」
- [ ] §3 四条核对通过：PR 为 MERGED、`origin/main` 含本次改动、各 worktree 干净已快进
- [ ] feature 分支已删（被占用则 detach 后删）；合并后的 `main` 跑 `pnpm ci:check` 仍全绿
