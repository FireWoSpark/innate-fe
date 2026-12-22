# shadcn/ui 覆盖差量与同步记录（issue #58 · 第 1 项）

> 问题：`packages/ui` 的 shadcn 基础组件与官方网站相比缺了不少，能否同步？
> 结论：**能同步，已同步**（两轮）。2026-11-09 对照官方 registry（<https://ui.shadcn.com/r/index.json>）补齐 10 个原语 + 手动 wrap 6 个 Base UI 原语 + 22 个 AI Elements 组合件；1 个（`toast`）因与现有 `sonner` 撞名不做双轨。

## 一、差量（同步前）

官方 registry 共 65 个 `registry:ui` 条目；`packages/ui/src/index.ts` 原导出 55 个（含 4 个自研：`locale-provider` / `locale-selector` / `domain-page-layout` / `direction`）。

| 状态           | 条目                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 已有（55）     | accordion · alert · alert-dialog · aspect-ratio · avatar · badge · breadcrumb · button · button-group · calendar · card · carousel · chart · checkbox · collapsible · command · context-menu · dialog · direction · drawer · dropdown-menu · empty · field · form · hover-card · input · input-group · input-otp · item · kbd · label · menubar · navigation-menu · pagination · popover · progress · radio-group · resizable · scroll-area · select · separator · sheet · sidebar · skeleton · slider · sonner · spinner · switch · table · tabs · textarea · toggle · toggle-group · tooltip |
| 本次新增（10） | attachment · bubble · code-block · combobox · marker · message · message-scroller · native-select · questionnaire · trace                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 不同步（1）    | toast（Base UI 版）——与 `sonner` 导出的 `Toaster` 撞名；README 既有约定「toast 走 sonner」，保留 sonner 为唯一 toast 实现，不双轨                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

## 二、本次同步内容

- 新增组件：`packages/ui/src/components/ui/` 10 个文件，全部走根脚本 `pnpm ui:add -- <name>`（`innate-fe-cli shadcn add`），alias 已修回包内相对路径。
- 配套文件：`src/hooks/use-highlighted-code.ts` + `src/lib/highlighter.tsx`（code-block 的流式高亮配方，shiki 驱动），一并导出。
- 新依赖：`shiki`（code-block 语法高亮）、`@shadcn/react`（message-scroller / questionnaire 的行为原语）。
- 导出清单：`src/index.ts` 已登记全部新原语。
- 同时修复 `innate-fe-cli shadcn add` 的 `fixAliases`：新版 registry 把 `cn` 写成裸包名 import（`from "cn"`），已映射回 `../../lib/utils` 并补 CLI 测试（`shadcn.test.ts`）。

### 操作记录（复现用）

```bash
pnpm ui:add -- <name>        # 逐个新增
# 若出现 "The file button.tsx already exists. Would you like to overwrite?"
# 用 `yes n | pnpm ui:add -- <name>` 回答 n：共享依赖文件不覆盖（组件按需带 button.tsx
# 等 registryDependencies，仓库里已有定制版，--overwrite 会冲掉）
```

## 三、第二轮同步（2026-11-09，同日追加）

1. **Base UI 原语 6 个**（registry 无 recipe，404 已核实）：`autocomplete` · `checkbox-group` · `fieldset` · `meter` · `number-field` · `toolbar`——手动 wrap `@base-ui/react`（1.9.x 均有实现），shadcn 风格、语义 token；已登记 `innate-fe-cli` vendored 名单（`ui:update` 跳过）。
2. **AI Elements 22 个**：查实 shadcn 的 AI Elements（base 版，`/docs/ai-elements/base/*`）**没有独立 registry 源码**——每个元素是底层原语的组合配方（Reasoning/Tool/Task/Plan/… 装 `trace`，Chat 装 `message-scroller`，Checkpoint 装 `marker`，Message 装 `message`…），所需原语第一轮已全部入库。落地方式：在 `packages/ui/src/components/ai-elements/` 实现 22 个**组合组件**（`message` 即现有 `components/ui/message.tsx`，其余 21 个新文件），保留 AI SDK Elements 的导出名与 props（如 `Reasoning` / `ReasoningTrigger` / `ReasoningContent` / `useReasoning`），渲染改用本包原语，经 `src/index.ts` 导出。规格来自各元素 docs 的 Usage + Migrating 小节（`ui.shadcn.com/docs/ai-elements/base/<name>.md`）。

## 四、留作后续

1. **docs 示例型组合件**：Data Table · Date Picker · Typography——官方以文档示例形式提供（组合既有原语），不是独立 registry 原语；对应能力走 L2 `@innate/admin-composites`（表格）与场景资产，不往 L1 塞组合件。
2. **examples 仓 demo 登记**（fe-ui 完成标准）：两轮新增的 36 个文件（10 registry 原语 + 6 Base UI wrap + 20 个 AI Elements 组合件）需在 innate-fe-examples 仓 `web-showcase` 登记 `*-demo.tsx` + `routes.ts` + `[slug]/page.tsx`——跨仓改动，随 examples 仓下一次迭代完成。

## 五、验证

- `pnpm --filter @innate/ui typecheck` ✅
- `pnpm --filter innate-fe-cli test` ✅（172 pass）
- 完整门禁 `pnpm ci:check` 见 PR 检查
