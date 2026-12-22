---
name: fe-starter
description: >
  Scaffold a plugin for the innate-fe shell: a domain (TanStack, packed
  into the shell) or an iframe app (Next.js / independent bundler).
  从零接入一个插件（domain 或 iframe），不是新建独立产品。触发词：新建
  domain、iframe 插件、plugin.json、挂进壳、tanstack starter、新建应用。
  已有插件加页用 fe-page；通用约束见 fe-overview。
disable-model-invocation: true
---

# fe-starter — init 阶段：新建插件

四阶段模型的 **init**：`init（本技能）→ plan（fe-plan）→ impl（fe-page）→ refine（fe-verify）`。
从零接入能被壳认到的插件。通用约束 `fe-overview`，轨道判定 §1；跨仓见 [`repo-map.md`](../fe-overview/references/repo-map.md)。

默认走 **domain**（源码在 **examples 仓** `examples/<id>/`，gen 复制为框架仓 `domains/<id>/` 打包面）；Next.js 或不能进壳的 Vite 包才走 **iframe**。

## 何时使用

- 新建 domain（或把已有 TanStack 页面挂进壳）、新建 iframe 插件（`plugin.json`，或把 Next / 独立站点嵌进壳）。
- **从 `fe-plan` 转来**：计划里的「目标插件」还不存在 → 按计划已定的落点建插件，建好回 `fe-plan` 补计划、再进 `fe-page`。
- 已有插件加页面走 `fe-page`。

## 动手前必须确认（0/1/N，一次问完）

实现开始前向用户确认以下选项，**不要替用户默认**：

```text
1. 技术栈:      默认 TanStack（轨道 A domain，壳内编译）。
                Next.js 可选 → 轨道 B iframe，参考 examples/admin-nextjs
                （先确认是前后端分离——admin-nextjs 带 Prisma + better-auth
                API 层——还是纯前端 TS 技术栈；纯前端优先 TanStack domain）。
2. 模板项目:    默认按「A 类 · 可作起手模板」自动选；用户可显式指定任意
                examples/<id> 作为模板（含本表之外的）。B 类只作参考实现，
                不作起手模板。
3. 轨道:        domain | iframe（不确定见 fe-overview §1）。
4. 落点:        独立运行 | 并入工作台。独立 = 自带 dev server、能单独部署
                （路线取舍见 docs/use-cases/06-create-new-project-with-cli.md）；
                并入 = 作为插件挂进壳的侧栏 / 首页。这一项决定后续形态，
                不要替用户默认。
```

> **从 `fe-plan` 转来时，第 4 项不再问**：计划里已经判过落点（`fe-plan` §1），
> 直接用计划里的落点，**落点不要再判一次**——把用户的决定重新问一遍等于作废它。
> 技术栈 / 模板项目 / 轨道仍按上表的默认与参考表选（除非计划里另有指定）。

## 模板与参考实现（examples 仓 `examples/<id>`）

示例仓共 13 个示例，分两类用法：**A 类可作起手模板**（照它的结构建自己的），**B 类只作参考实现**（看它怎么做某个特定问题，不整份照抄）。

### A 类 · 可作起手模板

| 模板                 | 定位                                                   | 适合                              |
| -------------------- | ------------------------------------------------------ | --------------------------------- |
| `admin-tanstack`     | **ToB 管理面默认模板**（场景视图 + SpecPageShell）     | ToB 场景页、后台管理              |
| `order-admin`        | CRUD 样例（列表→new→详情→edit + service 分层）         | 数据管理、流转类业务              |
| `project-management` | 项目管理模板（project/issue/user 三实体 + 关系）       | 多实体关联、成员权限类            |
| `edu-notes`          | 纸感手绘模板（@innate/ink + edu 主题）                 | 教育 / 手账质感类                 |
| `admin-nextjs`       | Next.js 对照实现（iframe :4012，Prisma + better-auth） | 用户明确要 Next.js / 前后端分离时 |
| `awesome`            | 最小 domain 骨架                                       | 最简接入、从零搭                  |
| `web-showcase`       | 组件目录 + iframe 静态站                               | 组件展示，非业务模板              |

### B 类 · 只作参考实现

不整份照抄，只在遇到对应问题时去读它那一段。

| 参考实现             | 它回答的问题                                                 | 出问题的时候读它         |
| -------------------- | ------------------------------------------------------------ | ------------------------ |
| `making`             | 业务复杂起来后，domain 的目录与数据层怎么组织不散            | 页面多、数据层要分层时   |
| `sqlite-admin`       | domain 需要自己的后端时，怎么与壳共存又不绑死部署            | 要接本机 API / 数据库时  |
| `wandesk-ui`         | 非 Web 宿主的应用（Tauri 桌面壳）也能以插件身份被挂上        | 交付形态不是网页时       |
| `kids-playground-ui` | 插件完全不需要长成「后台」的样子——另一套视觉语言也是允许的   | 视觉要跳脱产品级克制时   |
| `skel-lean-ui`       | 工具型应用（不是业务后台）同样是一条插件，壳只负责把它放进来 | 做工具类应用时           |
| `innate-site`        | 与主仓依赖版本冲突、且自带构建链的项目，怎么作为插件接进来   | 项目有自己的 lockfile 时 |

> 场景 id 与页面类型的对应关系见 `fe-page/references/scenes.md`；各示例的实跑截图见 `docs/architecture/index.html`。

### `edu-notes` 额外注意（ink 消费契约）

`@innate/ink` 的 `theme.css` / `ink.css`（含 `@theme` / `@utility`）必须经消费方 Tailwind 入口编译——globals.css 里 `@import` 这两个 + `fonts.css` 单独引 + `@source` 扫 ink 的 `src`（活样本 `examples/edu-notes/src/globals.css`）；纯展示的 `StickyNote` 要传 `decor` prop 手绘装饰层才渲染（上游按「可勾选便利贴」语义硬编码，只有传 `done` 或 `decor` 才启用）。

## 必填输入

```text
插件 id: (kebab-case)
轨道: (domain | iframe)          # 不确定见 fe-overview §1
包名: (domain 默认 @innate/domain-<id>)
profile: (新建或并入已有)
落点: (独立运行 | 并入工作台)    # 独立 → 能单独部署；并入 → 挂进壳侧栏/首页
                                # 从 fe-plan 转来 → 直接取计划里已定的落点，不重问
MVP 路由: (3-5 条；iframe 可省)
```

## 工作流

对照参考实现（A 类模板选定）逐项创建，**禁止** `cp -r` 参考树（会跳过 `.env`、数据库、`node_modules`、构建产物）。

插件建好后，如果本次需求还包含多个页面，接 **`fe-plan`** 产出 Page Plan，再由 `fe-page` 逐页推进；
本次只做一个页面则直接进 `fe-page`。

### Domain

参考：A 类模板按需选（最小 `awesome`、ToB `admin-tanstack`、CRUD `order-admin`）；B 类参考实现按问题去读（复杂目录分层 → `making`；要自带后端 → `sqlite-admin`）；步骤 `docs/use-cases/03-domains-in-shell.md`。

```text
- [ ] 1. examples 仓 examples/<id>/：package.json（@innate/domain-<id>）、tsconfig、src/index.ts 导出 webDomain
- [ ] 2. 必装 workspace:*：@innate/web-domain、@innate/ui（版本从参考包读取，不写死）
- [ ] 3. createWebDomain(id).addRoute("app", …).addCapability("nav"|"navItems"|"homeTile").build()
        （nav 单入口 { label, path }；navItems 多条目数组，见 admin-tanstack）
- [ ] 4a. ToB domain：先读 `packages/scene-specs/` 对应场景 spec 定页面结构，对照 `examples/admin-tanstack`
        （布局 / 场景视图）与 `examples/order-admin`（CRUD / service 分层）——必查清单见
        fe-page/references/scenes.md §ToB 必查
- [ ] 4. 页面放 src/pages/；路由工厂保持薄；样式 @import "@innate/ui/globals.css"
- [ ] 5. 所在仓 plugins.registry.yaml 写入某 profile 的 domains（源码在 examples/ 下要加 from: examples/<id>）
- [ ] 6. 框架侧新包登记根 package.json 的 test 白名单（fe-overview §4）
- [ ] 7. init 起壳验证：examples 仓 `pnpm dev --profile <name>`；CLI 子命令
        （scan / gen / dev / prepare 与排查）见 `innate-fe-cli` 技能，命令事实源
        `innate-fe-cli/README.md`
- [ ] 8. 壳 :4020 能看到 nav / tile → 进 impl（fe-page）；**整批页面做完后**走 fe-verify（单页只做 fe-page 内的轻量验收）
```

独立预览（无壳 UI，可选）：examples 仓 `pnpm --filter @innate/domain-<id> dev:standalone`，不是部署形态。

scene-catalog / scene-specs / admin-composites 的 **npm 依赖**非每 domain 必装（仅 catalog 演示页加）；ToB 结构对照与必查清单见 4a。

### Iframe

参考：`examples/web-showcase/plugin.json`（静态）；Next.js live 对照 `examples/admin-nextjs/plugin.json`；步骤 `docs/use-cases/02-apps-in-shell.md`。

```text
- [ ] 1. examples 仓 examples/<id>/ 或 apps/<id>/ 已能独立跑（或新建最小 Next/Vite app）
- [ ] 2. 根放 plugin.json（id / iframeSrc / origins / ui.nav）
- [ ] 3. 所在仓 yaml 某 profile 的 iframes 点名该 id；在 examples/ 下的要加 from 字段
- [ ] 4. examples 仓 pnpm dev --profile <name>（框架仓用 CLI 直跑）
- [ ] 5. 壳 /plugins/<id> 能嵌到页面；不改 shells/webshell/src（除 gen/）
- [ ] 6. 走 fe-verify
```

不要为进壳再做一套 dashboard 壳：侧栏来自 manifest，应用内部路由自管。

## 禁忌

- 把新 TanStack 业务脚手架成 `apps/<name>` 独立产品。
- 混读独立对照 app 来搭 domain（它们不挂壳，只是 Next / Vite 对照）。
- 未过「动手前必须确认」就选技术栈 / 模板项目 / 轨道 / 落点——TanStack 是默认，但 Next.js 与自定义模板、落点都是用户的选项（从 `fe-plan` 转来时，落点以计划为准，不重问）。
- 把 B 类参考实现（`making` / `sqlite-admin` / `wandesk-ui` / `kids-playground-ui` / `skel-lean-ui` / `innate-site`）当起手模板整份照抄。
- 更新 `@innate/ui` primitive 走 `fe-ui`。

## 完成标准

- [ ] 技术栈 / 模板项目 / 轨道 / 落点四项已向用户确认（或用户明确授权默认）；
      **从 `fe-plan` 转来时，落点取计划里已定的值，不重复问**
- [ ] 轨道与落点正确（domain → `examples/<id>/`；iframe → `plugin.json`）
- [ ] 所在仓 yaml profile 已登记；`dev --profile` 后壳侧栏 / 首页能看到入口
- [ ] domain 只依赖契约 + UI，不依赖 webshell
- [ ] 主题基于 `@innate/ui` token；`fe-verify` 通过

## 参考文档

- `fe-overview` · [`repo-map.md`](../fe-overview/references/repo-map.md) · `fe-page`（impl）· `fe-ui`（缺组件）· `innate-fe-cli`（init 命令与排查）
- `docs/use-cases/`（01–10）
- `packages/plugin-protocol/README.md`（协议与接缝）
- `packages/ui/src/index.ts`
