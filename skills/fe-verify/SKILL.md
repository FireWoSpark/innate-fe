---
name: fe-verify
description: >
  Verification loop for innate-fe changes, run at batch close. 框架仓跑 pnpm
  ci:check，examples 仓跑 typecheck → lint → test → all；按改动类型追加 UI /
  选包 / e2e 冒烟；逐条复核基座硬约束 H1–H12。批次收尾时还要求 Page Plan
  所有行都是 ☑。单页的轻量验收在 fe-page 内做，不在本技能。
  Use before committing or opening a PR, or when a check fails. 触发词：
  verify、验证、提交前检查、跑一遍检查、CI 挂了、批次收尾。
disable-model-invocation: true
---

# fe-verify — refine 阶段：批次收尾的重量验证

四阶段模型的 **refine**：`init（fe-starter）→ plan（fe-plan）→ impl（fe-page）→ refine（本技能）`。
其他技能的完成标准引用本技能。**先按仓选门禁**：[`../fe-overview/references/repo-map.md`](../fe-overview/references/repo-map.md)。**通用约束见 `fe-overview` §8 硬约束清单。**

## 两级验证：谁在什么时机跑什么

| 级别                 | 谁做      | 跑什么                                                                    | 何时                                    |
| -------------------- | --------- | ------------------------------------------------------------------------- | --------------------------------------- |
| **单页轻量验收**     | `fe-page` | spec 验收清单逐条自勾 + 三态 + 数据层归位 + 导航归属 + 本页局部检查       | **每页做完**；不跑全仓门禁              |
| **批次收尾（重量）** | 本技能    | 仓级门禁（typecheck / lint / test / build）+ H1–H12 硬约束复核 + 收口判定 | Page Plan **所有行都 ☑** 后，整批跑一次 |

**「批次」= 一个 Page Plan = 一个需求的一批页面。**
Page Plan 里的「批次 A / B / C」是**并行分组**，不是验证触发点——中途不跑仓级门禁。

> 为什么分两级：全仓门禁很重。每页跑一次 = 把一份需求的开发成本放大 N 倍。
> 正确分工是「单页快速反馈 + 整批重量收口」。

## 何时使用

- **批次收尾**（主路径）：Page Plan 里**所有行都 ☑** 后，由 `fe-page` 的收尾步骤触发——
  跑仓级门禁 + 硬约束复核，收口整个需求。
- **单独调用**（辅路径）：用户直接说「验证一下」「提交前检查」；其他技能的完成标准引用本技能；
  检查失败需要本地复现定位。
- 两级分工：**单页**的轻量验收在 `fe-page` 内做（不跑全仓门禁）；**整批**的仓级门禁在这里跑（一次）。

## 必填输入

```text
范围: (repo | <package-or-plugin-name>)
触发: (批次收尾 | 单独调用)
改动类型: (code | ui | packing | domain | deps | docs | skills | e2e)   # 也可组合；merge/rebase 后见冒烟表末行
Page Plan: (本次按计划推进时填路径；无计划可空)
```

## 工作流

### 0. 判定触发来源

| 触发         | 意味着                                           | Page Plan 的门槛                                      |
| ------------ | ------------------------------------------------ | ----------------------------------------------------- |
| **批次收尾** | Page Plan 全部行已 ☑，这是这个需求的最后一次验证 | **所有行都是 ☑**——还有 ☐ 就不算收口，报告写明还差几行 |
| **单独调用** | 用户 / 其他技能临时要一次验证                    | 只要求「本次涉及的行」已 ☑；不冒充收口                |

先判定再跑：把单独调用当收口会**放过没勾的行**，把收口当普通验证会**把未做完的页当完成**。

### 1. 命令闭环（按仓选门禁，顺序固定，勿跳步）

门禁命令**唯一事实源** = repo-map「门禁」节（框架仓 `pnpm ci:check` / examples 四项 / e2e 先覆盖 registry），照它执行，不抄第二份。单包按同序拆跑（加 `--filter`）；`pnpm test` 包清单以根 `package.json` `test` 脚本为准，别手抄；无覆盖的包在报告注明「无单测覆盖」。

**格式**：框架仓 `ci:check` 只查 Markdown（`format:md:check`），不查代码格式；提交前对自己改过的文件跑 `pnpm format`（全仓跑会重排无关文件——只格式化动过的，或还原其余 diff），否则 diff 全是噪音。`ci:check` 已含接缝 / lockfile / CLI 检查，改 packing / registry / gen 不能跳过。

**三个已知坑**：

- **别接管道**：`pnpm ci:check 2>&1 | tail -40` 会吞退出码（管道末端是 tail 的 0）；原样跑看退出码，或 `set -o pipefail`。
- **门禁会留残留**：examples overlay 跑完 `verify:e2e` 后，`gen --profile e2e` 复制进 `domains/` 的副本与被改写的接缝 / lockfile 要收干净——提交前 `bun innate-fe-cli/src/index.ts gen --profile empty`（入库 `src/gen/*` 只能是空壳接缝，lockfile 不得有 `domains/*` importer）。
- **jsdom 集成测试超时**：5s 默认阈值在全仓并行下偶发超时（Base UI 弹层 portal + `findByRole`，单跑约 1s）。给这类包显式配 `testTimeout`，断言一条不少——口径见 `examples/order-admin/vitest.config.ts`。禁止靠重跑掩盖。
- **双 React 断裂（workspace symlink 包）**：`@innate/*` 经 symlink 指向框架仓，框架仓 `.pnpm` 里有独立的 react@18 实例（与 examples 仓 `.pnpm` 不同目录），jsdom 下 hooks 全断（`useId`/`useRef` of null）。修法见 `examples/edu-notes/vitest.config.ts`：`resolve.alias` 数组把 `/^react$/`、`/^react\/jsx-runtime$/`、`/^react-dom($|\/)/` 等全命名空间钉到本包 `node_modules` 的实例；Base UI 依赖散装时还要 `test.server.deps.inline`（口径见 `examples/admin-tanstack/vitest.config.ts`）。Vite alias 正则 `find` 对 externalized 依赖不生效，必须 inline。

### 2. 按改动类型 / 场景追加冒烟

| 类型 / 场景     | 追加动作                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **通用约束**    | **每次收尾都跑**：[`../fe-overview/SKILL.md`](../fe-overview/SKILL.md) §8 硬约束清单 H1–H12 逐条复核，每条给「过 / 不过 / 不适用」；不过的写进报告的「需修复」栏。基座不是读一次就过 |
| `ui`            | examples 仓起壳（`pnpm dev --profile admin` 或 `iframe-two`）点检受影响页面：渲染 / 交互 / `data-slot` / 键盘 / 明暗；只改 `@innate/ui` 可看 `examples/web-showcase`                 |
| `packing`       | examples 仓 `pnpm dev --profile <name>`（框架仓 `bun innate-fe-cli/src/index.ts dev --profile <name>`）后核对侧栏 / 首页 / iframe 与 yaml；具名 profile 的 `src/gen/*` **不提交**    |
| domain 改动后   | 壳跑的是打包面副本 `domains/<id>/` 而非源码：改完用 `gen --profile <name> --refresh` 重复制，否则还是旧代码（gen 默认复用已有副本）                                                  |
| `deps`          | `pnpm why <lib>`：每个被 bump 的库全仓库单版本；peer 升级见 `packages/ui/README.md`                                                                                                  |
| `docs`          | 链接抽查 + `docs/index.md` 导航登记检查                                                                                                                                              |
| `skills`        | `pnpm skills:validate` → `bun test skills-scripts/` → `pnpm skills:install`，安装点与源无 diff                                                                                       |
| ToB 页面        | 按 scene-spec「验收」节逐条过：列表页验筛选 / 分页 / 三态，CRUD 验列表→详情→new→edit 链路与批量二次确认，主题切换验明暗与 token（无 spec 的页面在报告中注明「无验收基线」）          |
| e2e             | 断言中文先确认 locale 钉 `zh-CN`（`shells/webshell/playwright.config.ts`）；同名元素用 `getByRole` 消歧，别 `getByText` 撞 strict mode                                               |
| merge/rebase 后 | 无残留冲突标记；空壳接缝入库、具名 profile 接缝未误提交；技能安装点与源无漂移                                                                                                        |

### 3. 输出验证报告

```text
## 验证报告
触发: (批次收尾 | 单独调用)
Page Plan: (<路径> | 无)   覆盖: (本次跑了哪些行)   尚余: (plan 里还有几行 ☐)

| 步骤 | 命令 | 结果 | 备注 |
|------|------|------|------|
| typecheck | … | ✅/❌ | … |
| lint | … | ✅/❌ | … |
| test | … | ✅/❌/⚠️ 无覆盖 | … |
| codegen | … | ✅/❌/— | `ci:check` 已含；单独跑写明命令 |
| build | … | ✅/❌ | … |
| e2e | … | ✅/❌/— | … |
| 冒烟 | … | ✅/❌/— | … |
| 硬约束 H1–H12 | — | ✅/❌/— | 不适用项写「不适用」并给理由 |
结论: (可提交 | 需修复：<清单>)
```

## 禁忌

- 跳步或乱序（typecheck 不过就直接 build）；跳过 `verify:codegen` 去交 packing 改动。
- ❌ 项不写进报告就当完成；用「应该没问题」代替实际运行。
- 为通过验证放宽规则（关 lint、skip 测试）——必须在报告显式声明并征得同意。
- 采信外部技能的「简化验证」建议（如只 build 不 typecheck）——本仓门禁不接受裁剪。
- **在单页阶段跑全仓门禁**——那是批次收尾的事；单页只做轻量验收。
- **批次收尾时放过还有 ☐ 的 Page Plan**——「所有行都是 ☑」是收口的硬门槛。

## 完成标准

- [ ] 对应仓门禁全绿（命令见 repo-map「门禁」），或失败项已列入报告（单包须说明跳过步骤）
- [ ] **基座硬约束 H1–H12 逐条复核过**（`fe-overview` §8），每条有「过 / 不过 / 不适用」的结论
- [ ] **触发 = 批次收尾：Page Plan 清单里所有行都是 ☑**（有 ☐ 就不能宣布这个需求完成——
      **没做完的页不能靠「门禁全绿」蒙混过去**）
- [ ] **触发 = 单独调用：报告写明「本次覆盖哪些行 / plan 尚剩几行未完成」**，不冒充收口
- [ ] 改动类型对应的冒烟清单逐项过一遍；ToB 页含 scene-spec「验收」节
- [ ] 验证报告已输出，结论明确
