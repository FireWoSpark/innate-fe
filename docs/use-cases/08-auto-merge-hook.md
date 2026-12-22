# UC8 · 任务完成后收口合并 PR

**场景**：一个任务在 feature 分支上做完并验证通过后，**一条命令完成收口**——
门禁 → 开 PR → 等 CI → 合并 → 同步 `main`，不用手动点。

配套两件套：

| 件     | 位置                     | 作用                                               |
| ------ | ------------------------ | -------------------------------------------------- |
| 执行体 | `scripts/auto-merge.mjs` | 门禁 → PR → 合并 → 同步 `main`，每步先看状态再动手 |
| 技能   | `skills/fe-merge/`       | 给 agent 的标准流程与禁忌                          |

> 原第三件「post-commit 自动合并 hook」（shell 脚本）已于 2026-11-15 移除——
> 跨系统 shell 脚本统一消灭，收口改为**手动执行** `pnpm task:merge`。

> 能力边界要说清楚：**CLI 自己不会开 PR、不会推 main**。合并一律走 GitHub PR，
> 这样分支保护、review、CI 都还在。自动化省的是「点几下」和「忘记同步 main」，
> 不是省掉门禁。

---

## 前置条件

- 已装 [GitHub CLI](https://cli.github.com) 并登录（`gh auth status` 能看到账号）
- 仓库有 `origin` 远端，当前分支已推送
- 本地已装依赖（`pnpm install`）

---

## 一、收口（一条命令）

```bash
pnpm task:merge
```

等价于 `bun scripts/auto-merge.mjs`。它会依次做：

| 步   | 做什么                                                                                              | 不满足时                              |
| ---- | --------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 前置 | 当前不是 `main`/`master`、工作区干净、分支已推送且与 upstream 同步                                  | **直接拒绝**，打印缺哪一条            |
| 门禁 | `pnpm ci:check`                                                                                     | 停下并打印失败输出                    |
| PR   | 按**内容差**判断还有没有东西要合；有就建，没有就复用**还开着**的 PR                                 | 停下并打印 gh 的错误                  |
| 合并 | **自己轮询等 CI**：全绿 → `gh pr merge --squash`；还在跑 → 继续等；查不到检查 → 继续等；失败 → 不动 | 停下                                  |
| 同步 | 快进本地 `main`，删本地分支                                                                         | 停下（提示手动 `git pull --ff-only`） |

三条容易踩的细节：

- **不让 `gh` 碰本地仓库**。`gh pr merge --delete-branch` 删远端分支时会在本地做
  checkout，被「工作区有未提交改动」或「分支被别的 worktree 占用」挡住，
  反而把一次本来能成的合并搞失败。远端分支改用 `git push origin --delete <branch>`
  单独删（且只在合并真的落地后才删）。
- **检查还在跑时不做本地同步**。PR 尚未落地，本地 `main` 同步不到它；
  这时脚本会明确提示「CI 绿并合并后，再跑一次本脚本完成本地收尾」，
  并保留本地分支。
- **找 PR 要用「还开着的」，不是「最近一个」**。`gh pr view` 给的是分支上最近一个
  PR，不管状态：上一个 PR 已经合并、之后又有新提交时，它会返回那个已合并的 PR——
  于是收口以为「已经合过」，新提交永远开不出 PR。脚本查「`--state open` 的 PR」，
  再用**内容差**（`base..branch` 的树对比，不是提交对比）确认还有没有东西要合。

还有一条**必须 fail-safe** 的规则：**「查不到检查」不等于「检查全绿」**。
`gh pr checks` 在 PR 刚建好、检查还没被调度时返回空——那是「还不知道」。
脚本把它按「未绿」处理（继续等），而不是当成全绿直接合。
否则会在 CI 还没跑、甚至还是红的时候把 PR 合掉。

分支被 squash 合并过之后，本地分支历史与 `main` 分叉，GitHub 会显示
CONFLICTING。脚本会自动改用远端的合成分支（内容与本地分支一致）建 PR 合并，
不需要手工 rebase。

worktree 里的分支一样能收口：`main` 被另一个 worktree 占用时，脚本会在那个
worktree 里就地快进，而不是强行 checkout：

```bash
git -C "<worktree 路径>" merge --ff-only origin/main
```

那个 worktree 有未提交改动时跳过快进（合并已经落地，不影响远端），并打印手动命令。

**先看它要干什么**（不改任何东西）：

```bash
bun scripts/auto-merge.mjs --dry-run
```

常用开关：

```bash
bun scripts/auto-merge.mjs --base main       # 目标分支（默认 main）
bun scripts/auto-merge.mjs --skip-check      # 跳过本地门禁（PR 的 CI 在跑时用）
bun scripts/auto-merge.mjs --now            # 不等 CI：已绿就合，没绿就不动
bun scripts/auto-merge.mjs --wait-timeout 30 # 等 CI 的最长分钟数（默认 20）
bun scripts/auto-merge.mjs --keep-branch     # 合并后保留本地分支
bun scripts/auto-merge.mjs --no-local        # 不动本地 main / 不删本地分支
```

---

## 二、给 agent 用（fe-merge 技能）

```bash
pnpm skills:install   # 装到 .agents/skills/（源在 skills/）
```

技能入口：`skills/fe-merge/SKILL.md`。它给 agent 规定的是
**收口顺序与禁忌**（在 `main` 上直接提交 → 拒绝；门禁没过硬合 → 拒绝），
实际动作还是调 `scripts/auto-merge.mjs`。

---

## 机制说明

| 机制              | 说明                                                                          |
| ----------------- | ----------------------------------------------------------------------------- |
| PR 为唯一合入通道 | 合并只走 `gh pr merge`，分支保护 / review / required checks 全保留            |
| 自己等 CI         | 脚本轮询检查状态：全绿才合，还在跑就等，查不到就等，失败就停                  |
| 不依赖 auto-merge | 仓库配不了 required status checks 时，`gh pr merge --auto` 会立刻合，必须避开 |
| 状态先于动作      | 每一项前置都实读 git 状态再决定，不靠猜；不满足时明确报缺哪条                 |
| 保护分支          | `main` / `master` 上不收口，也不允许直接提交到那里                            |
| 本地收尾          | 合并后快进本地 `main`、删本地分支；`--keep-branch` / `--no-local` 可保留      |

---

## 常见坑

| 现象                            | 原因                                          | 处理                                                                             |
| ------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------- |
| `当前在保护分支 main 上`        | 在 `main` 上直接提交了                        | 切到 feature 分支重来；`main` 只走 PR                                            |
| `分支 xxx 还有 N 个提交没推送`  | 本地有未推的提交                              | `git push` 后再跑                                                                |
| `分支 xxx 没有 upstream`        | 还没推过                                      | `git push -u origin <branch>`                                                    |
| `工作区不干净`                  | 有未提交改动                                  | 先提交或 `git stash`                                                             |
| `找不到 gh（GitHub CLI）`       | 没装或不在 PATH                               | 装 gh 并 `gh auth login`                                                         |
| `PR #N 有失败的检查`            | CI 挂了                                       | 修好重跑；脚本不会强合                                                           |
| `等待超时，PR #N 还没合`        | CI 还没跑完（默认最多等 20 分钟）             | CI 绿后重跑 `pnpm task:merge`；可加 `--wait-timeout 60`                          |
| 新提交没有 PR（脚本说「合过」） | 用了 `gh pr view` 找 PR，拿到的是已合并的那个 | 脚本已改用「开着的 PR + 内容差」判定；手工排查用 `gh pr list --state open`       |
| PR 显示 CONFLICTING             | 分支被 squash 合并过，历史与 base 分叉        | 脚本会自动改用合成分支；手工处理见上面「分支被 squash 合并过之后」               |
| `切到 main 失败`                | `main` 被另一个 worktree 占用                 | 脚本会就地快进那个 worktree；手动：`git -C "<路径>" merge --ff-only origin/main` |
| 合并了但本地 main 没动          | 用了 `--no-local`，或本地 `main` 有分叉       | `git checkout main && git pull --ff-only`                                        |
| `本地分支保留`                  | 该分支还被别的 worktree 占用                  | `git worktree list` 看看；worktree 用完 `git worktree remove`                    |

---

## 验证

```bash
# 1. 脚本可用
bun scripts/auto-merge.mjs --dry-run

# 2. 收口后核对
git log --oneline origin/main -3
gh pr list --state merged --limit 3
git status -sb        # 本地在 main，工作区干净
```

---

## 相关

- [fe-merge 技能](../../skills/fe-merge/SKILL.md) —— agent 侧的收口规范
- [scripts/auto-merge.mjs](../../scripts/auto-merge.mjs) —— 执行体
- [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md) —— 私有源分发
