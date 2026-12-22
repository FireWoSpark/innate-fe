---
name: fe-ui
description: >
  Steward of @innate/ui: add/update primitives via the shadcn CLI (root
  ui:* scripts), and adopt presets/themes into D0 tokens. 管理 @innate/ui
  的唯一入口。触发词：新增 ui 组件、更新组件库、shadcn add、preset、主题采纳。
  页面组合用 fe-page；通用约束见 fe-overview。
disable-model-invocation: true
---

# fe-ui — `@innate/ui` 治理唯一入口

共享 primitive 只存在于 `@innate/ui`（唯一来源与选型顺序见 `fe-overview` §3）。库 / CLI 见 `packages/ui/README.md`；主题 token 事实源 `packages/ui/src/globals.css` 与 `packages/ui/src/themes/`；已导出清单看 `packages/ui/src/index.ts`（`export *` 汇总，**按 kebab-case 路径行找**，别按组件名 grep），不要凭记忆。

**用已有组件**：对照 `examples/web-showcase/src/components/blocks/<slug>-demo.tsx`（live `/components/<slug>`），查法见 `fe-page/references/usage.md`。跨仓见 [`repo-map.md`](../fe-overview/references/repo-map.md)。

## 何时使用

- 新增 / 更新 / 预览 `@innate/ui` primitive。
- 从 ui.shadcn.com/create 采纳配色。

## 必填输入

```text
操作: (add | update | diff | theme)
组件名或主题名: (add/diff 时必填)
```

## 工作流（add / update / diff）

根脚本转到 `@innate/ui`；细节与失败说明以 `packages/ui/README.md` 为准。

```text
- [ ] 1. 框架仓根：pnpm ui:add -- <name>   （批量覆盖 → pnpm ui:update；预览 → pnpm ui:diff）
- [ ] 2. 修 alias：包内相对路径，不要 @/ 或 from "@innate/ui"
- [ ] 3. src/index.ts 加 export
- [ ] 4. 新增 demo 按 `packages/ui/README.md`「Adding a primitive — short form」登记到 examples 仓 `examples/web-showcase`：`*-demo.tsx` + `routes.ts`（`componentRoutes` / `COMPONENT_CATEGORIES`）+ `[slug]/page.tsx` 静态 import（少 import 一处 demo 页就 404 / 空白）
- [ ] 5. 走 fe-verify（框架仓 + examples 仓各自门禁）
```

提交前必须 review `git diff packages/ui/src`。本 monorepo 内 **禁止** 在 app 里跑 `npx shadcn add` 或包内 `ui:add`。

## 主题 / preset 采纳

**默认使用默认主题**（`packages/ui/src/globals.css` 的 `:root` / `.dark`）——用户没有点名要新主题时不新建主题文件；已有可切换 variant（`packages/ui/src/themes/`）按用户选择切 `data-theme` 即可。

create 页选好配色后，**不跑外部 CLI**；只有用户明确要求新增主题 variant 时：

- **替换默认主题**：颜色 token 写进 `packages/ui/src/globals.css` 的 `:root` / `.dark`；扩展名单以该文件现有 token 为准，别让上游默认 palette 覆盖。
- **新增可切换 variant**：`packages/ui/src/themes/<name>.css` 用 `:root[data-theme="<name>"]` / `.dark[data-theme="<name>"]` 包裹 → globals.css `@import` → `ThemeVariant` + `THEME_SELECTOR_OPTIONS`（`packages/ui/src/themes/theme-selector.tsx`）。

## 完成标准

- [ ] `git diff packages/ui/src` 已 review；所有 CLI 经根 `pnpm ui:*`
- [ ] `fe-verify` 通过；新增导出时 `src/index.ts` 与 `examples/web-showcase` 已登记
