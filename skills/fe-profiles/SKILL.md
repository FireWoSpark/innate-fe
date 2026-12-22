---
name: fe-profiles
description: >
  用 pnpm profiles 选择器启动 innate-fe 组合：TUI 选 profile 与动作、
  直接 dev / gen / prepare、--list 看清单、--reset 还原空壳。触发词：
  启动、起壳、跑组合、选 profile、examples 组合、大满贯、还原空壳、
  dev :4020。协议细节与私有源用 innate-fe-cli，新建插件用 fe-starter。
  零上下文入口（装环境 / 新建项目）用 fe-bootstrap。
disable-model-invocation: true
---

# fe-profiles — 启动组合（profile 选择器）

把「记住一长串 innate-fe-cli 命令」收敛成一个入口：`pnpm profiles`。
本技能只管**选与跑**；选包协议 / gen 细节 / 私有源见 `innate-fe-cli` 技能，
通用约束见 `fe-overview`。

## 何时使用

- 要起壳看效果（空壳或带业务的某个组合）、不确定有哪些 profile 可跑。
- 跑完具名 profile 后要还原空壳树。
- 不做：新建插件（`fe-starter`）、改 primitive（`fe-ui`）、验证闭环（`fe-verify`）、
  私有源 / import / assemble（`innate-fe-cli`）。

## 必填输入

```text
profile: (可选；不给则进 TUI 交互选择)
动作:   (缺省 dev；--gen / --prepare / --dry-run 可显式指定)
```

## 工作流

### 1. 看有哪些组合

```bash
pnpm profiles --list
```

输出每个 profile 的内容摘要（domain / iframe 数与 id）与 `from` 源缺失警告
（⚠ 表示 junction / 参考克隆不在，先跑 `pnpm clone:reference` 或把 examples 仓
junction 到仓根 `innate-fe-examples/`，见 `fe-overview` §4）。

### 2. 启动

```bash
pnpm profiles                       # TUI：方向键选 profile → 选动作 → 跑
pnpm profiles examples-domains      # 直接 dev：gen + 起壳 :4020
pnpm profiles examples-all --dry-run
```

动作语义（脚本只做参数转发，执行体是 innate-fe-cli）：

| 动作        | 等价命令                             | 用途                     |
| ----------- | ------------------------------------ | ------------------------ |
| dev（缺省） | `innate-fe-cli dev --profile <name>` | gen + 起壳 :4020         |
| dry-run     | `dev --profile <name> --dry-run`     | 只打印计划               |
| gen         | `gen --profile <name>`               | 只写接缝与打包面         |
| prepare     | `prepare --profile <name>`           | 构建同源静态 iframe 产物 |

### 3. 还原空壳（跑完具名 profile 后、提交前必做）

```bash
pnpm profiles --reset        # = gen --profile empty
git checkout -- pnpm-lock.yaml   # gen 的安装副作用可能改了 lockfile
pnpm install --frozen-lockfile   # node_modules 与入库 lockfile 对齐
```

核对 `git status --porcelain` 干净、`domains/` 为空——入库接缝必须是空壳接缝
（`scripts/check-seam.mjs` 会拦，见 `fe-verify`）。

## 禁忌

- ❌ 记不住时手拼 `bun innate-fe-cli/src/index.ts ...` 长命令——先 `pnpm profiles --list`。
- ❌ 把 `--prepare` 当 dev 用——它只构建静态产物不起壳；要壳加 dev 或单独 `pnpm dev`。
- ❌ 跑完具名 profile 直接提交——先 §3 还原，lockfile 漂移会被 `ci:check` 拦。
- ❌ 在 CI / 管道里期待 TUI——非 TTY 环境无参数时只打印列表退出（不挂起），要点名 profile。

## 完成标准

- [ ] 选中的 profile `--list` 无 ⚠ 源缺失警告（或已先补克隆 / junction）
- [ ] 壳起来后 `http://localhost:4020` 可访问，侧栏出现该 profile 的插件入口
- [ ] 收尾：`--reset` + lockfile 还原后工作树干净
