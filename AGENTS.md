# AGENTS.md

Innate FE Base —— pnpm monorepo 前端基础仓：**空壳工作台 + 可插拔业务 + 共享 UI / 场景资产**。

本仓自带一套 agent 技能：**先读 `.agents/skills/README.md`**。前端任务以 `fe-overview`（通用约束基座）为起点，再按路由表转交执行技能（`fe-starter` / `fe-feature` / `fe-ui` / `fe-verify` / `fe-merge` / `innate-fe-cli` / `fe-profiles`）。本文件是入口级定位；细节以技能与 canonical 文档为准。框架仓 / examples 仓的路径、命令与门禁见 `skills/fe-overview/references/repo-map.md`。

## Setup commands

- **一条龙（推荐先看这条）**：`innate-fe-cli doctor`（体检）→ `setup`（装环境）→ `init`（建项目）→ `dev`（起壳）→ `release`（发布）。用法见 [UC11 · 一条龙](docs/use-cases/11-one-command-setup.md)
- 一次性初始化（bun 跨平台）: `bun scripts/init.ts`——持久化 `pnpm_config_store_dir` / `pnpm_config_pm_on_fail`，之后 `pnpm install` 才能正常工作
- 环境体检（只读）: `innate-fe-cli doctor [--json]`——工具链 / 私有源 / 工作区 / pnpm store 四层，缺什么、怎么补一次列清
- 一键装环境: `innate-fe-cli setup [--yes] [--dry-run] [--registry <url>]`——node → pnpm → bun → 全局 innate-fe-cli → 私有源 .npmrc → 依赖 → 收尾体检，每步幂等
- 脚手架新项目: `innate-fe-cli init <dir> [--template iframe|domain]`——生成装完就能 build、也能直接被壳挂上的骨架
- 一键式发布: `innate-fe-cli release [--profile <name>]`——构建 → 校验产物 → 打包 → 打印部署入口（不替你推）
- Install deps: `pnpm install`
- Start dev（壳，端口 4020）: `pnpm run dev` / `pnpm run dev:all`（一键干净重启全量 `examples-all`：自动清端口、带 pnpm store 环境变量，并同时拉起 :4011/:4012 live iframe 与 :4030 sqlite-admin 只读 API）；停止用 `pnpm run stop:all`；空壳用 `pnpm run dev:empty`（默认 profile = empty）。具名 profile 仍走 `pnpm profiles <name>`
- 参考 registry 克隆: `bun scripts/clone-reference.mjs`（幂等；`--update` 拉新且拒绝脏树；`pnpm ci:check` 自动跑）
- Build: `pnpm build`（= `pnpm -r build`）
- Test: `pnpm test`（根脚本白名单；单包 `pnpm --filter <pkg> test`）
- Lint: `pnpm lint`（oxlint）· Format: `pnpm format`（oxfmt）· Markdown: `pnpm format:md`（prettier）
- Typecheck: `pnpm typecheck`
- 完整门禁: 框架仓 `pnpm ci:check`（typecheck → lint → test → Markdown → CLI 自检 → 接缝/profile → build）；`pnpm verify` 另含 e2e，e2e profile 只在 examples 仓，框架仓单跑会失败
- CI 检查: `pnpm ci:check`（门禁 + CLI 自检 + 入库接缝/锁文件一致性 + 每个 profile 生成与开关校验 + 构建；`--fast` 跳过构建）
- 任务收口: `pnpm task:merge`（feature 分支 → PR → 合并回 main；手动执行）
- 打包 CLI: `bun innate-fe-cli/src/index.ts <scan|gen|dev|prepare|verify-flags|verify-store|build|preview|import|assemble|all|pages|shadcn|registry|install|fe-root|doctor|setup|init|release>`（消费方项目从私有源装 CLI：`innate-fe-cli install`，见 docs/use-cases/05 与 09）。`verify-store` 校验 pnpm 全局 store 去重（store 位置 / 项目内 `.pnpm-store` / store-dir 配置 / 外来锁文件 / 硬链接抽样），`dev` 启动时自动跑
- UI primitive: `pnpm ui:add` / `pnpm ui:update` / `pnpm ui:diff`
- 文档站: `pnpm docs:dev`（docmd 预览 :3000）/ `pnpm docs:build`（静态站 → `docs-site/`）
- GitHub Pages 静态站: `PUBLIC_PATH=/innate-fe/ node scripts/build-pages.mjs`（组装 `pages` profile 到 `deploy/`，含 `404.html` 与 `.nojekyll`）；CI 由 `.github/workflows/deploy-pages.yml` 发布
- 技能维护: `pnpm skills:validate` → `bun test skills-scripts/` → `pnpm skills:install`
- 技能安装到指定目录: `pnpm skills:install`（默认 `.agents/skills`，可 `--target <dir>`；`--keep` 只补缺失）

## Project layout

- `shells/webshell` —— 宿主壳（TanStack Router + Vite SPA，端口 4020），只消费生成接缝 `src/gen/`
- `packages/ui` —— `@innate/ui`，全仓唯一 primitive 来源（shadcn/ui + Tailwind v4 + Base UI）；`src/index.ts` 是导出清单，`src/globals.css` + `src/themes/` 是 D0 语义 token
- `packages/admin-composites` —— L2 组合件：页壳、表格、图表、spec 导航
- `packages/ai-ui` —— L2 组合件（私有）：AI 工作台的 Dock、ToolPanel、WorkspaceFrame、Composer、PromptLauncher 等。纯界面——不带路由、运行时和数据，建立在 `@innate/ui` 的 AI Elements 上；第一个消费者是 examples 仓的 `examples/mira-workspace`
- `packages/scene-specs` / `scene-catalog` / `scene-mocks` —— L3 资产：7 个 ToB 场景规范、catalog 导航、typed mock
- `packages/web-domain` —— domain 契约 `createWebDomain`（声明路由与 capability）
- `packages/plugin-protocol` —— iframe 握手协议 `innate.web-plugin.v1`（`shell:hello` / `shell:ack`）
- `skills/` —— **agent 技能的事实源**（每个技能一个目录 + `skill-system/` 治理层）
- `packages/tsconfig` —— 共享 tsconfig 预设（`base.json` 中 `strict: true`）
- `innate-fe-cli` —— **打包 / 编排 CLI**（bun，在仓根）：profile 选包、gen 写接缝、dev 起壳、prepare 静态产物、import 私有插件、registry 私有源；自带 `typecheck` / `test`，也是 pnpm workspace 成员
- examples 仓 —— 插件实现（`admin-tanstack` domain · `web-showcase` / `wandesk-ui` / `skel-lean-ui` iframe 等）已迁出到 [innate-fe-examples](https://github.com/qdriven/innate-fe-examples)；本仓不再有 `examples/`
- `domains/` · `apps/` —— 插件入口目录（domain 包 / 带 `plugin.json` 的 iframe app）；`domains/` 同时是 **打包面**（`gen` 复制进来的生成物，已 gitignore）
- `plugins.registry.yaml` —— profile 事实源：这次 build 认谁（domain / iframe 的 `from:` 指向插件真实位置）
- `docs/` —— 现行文档（`docs/use-cases/` 集成用法 · `docs/fe-development/` 技能重写方案）；由 docmd 编译成文档站，配置 `docmd.config.json`，产物 `docs-site/`（已 gitignore）。任务与归档记录（旧 `tasks/`）已于 2026-11-04 整目录删除
- `scripts/` —— `init.ts`（bun 初始化）、`clean.mjs`、`ci-check.mjs`、`check-seam.mjs`、`auto-merge.mjs`（任务收口：PR → 合并回 main）、`clone-reference.mjs`（按 `plugins.registry.yaml` 的 `references` 段克隆参考仓，`--update` 拉新 / `--check` 只验存在）、`profiles.mjs`（profile 选择器 TUI）、`next-allowed-dev-origins.js`（examples 仓 Next 配置在覆盖进本仓构建时引用）；`skills-scripts/` —— 技能校验/安装/单测（`pnpm skills:validate` / `pnpm skills:install`）
- `.agents/skills/` —— `skills/` 的**安装副本**（`pnpm skills:install` 生成），不要在这里改

## Architecture rules (硬约束)

1. **先判定轨道。** domain（轨道 A）= 与壳同一棵 React 树、同一路由器，源码打进宿主包；iframe（轨道 B）= 自带打包器的 app（Next.js 等），壳在 `/plugins/$id` 嵌 iframe。改壳布局 / 握手 / registry → 改 `shells/webshell`，不要另起一个 app。domain 不得 import 壳。
2. **UI 分层单向依赖。** D0 token → L1 `@innate/ui` → L2 composites → 插件页。package 不得 import 具体 app / domain 的路由、环境变量或业务服务。
3. **primitive 唯一来源。** app / domain 内禁止新建 `components/ui/` 拷贝。复用顺序：查 `packages/ui/src/index.ts` → 已有 L2 → 插件内 wrapper（`components/<name>/`）→ 仓库级新 primitive 走 `fe-ui`。class 合并用 `cn()`，状态变体走 CVA `variant`，图标用 lucide 并带 `data-icon`，样式只用语义 token（`bg-primary`、`text-muted-foreground`），禁硬编码色。
4. **选包与开关分层。** `plugins.registry.yaml` 决定谁进包（L1）；overlay / 环境变量只能遮罩已进包的 id（L2）。未进包的开关是死的，`verify-flags` 会拦住。profile 里 domain / iframe 写 `from:` 指向插件真实位置（examples 仓 `examples/<id>`）；domain 会被复制进 `domains/<id>` 打包面，复制后 CLI 会自动 `pnpm install` 链接其依赖。框架仓自带的 `plugins.registry.yaml` 保留 `empty` 空壳 profile 与 `orders` 参考 profile（源在 gitignored 的参考克隆里）；顶层 `references` 段是指向外部仓的克隆指针，**不参与选包**（协议解析器静默忽略），克隆目录不入库。
5. **内部依赖一律 `workspace:*`**，禁止固定版本号。
6. **CLI 是唯一的组装入口。** 选包、接缝、静态产物、私有源都走 `innate-fe-cli`；不要手改 `shells/webshell/src/gen/*`（那是生成物，入库的只有空壳接缝）。

## Code style

- TypeScript `strict: true`（`packages/tsconfig/base.json`），`moduleResolution: bundler`，`isolatedModules`
- 格式化：oxfmt（代码）+ prettier（Markdown）——80 列、无分号、双引号、`trailingComma: es5`
- Lint：oxlint，`correctness` = error；各包跑 `oxlint src`；提交前 `pnpm format`
- 换行：仓内 LF，`.bat` / `.cmd` 才用 CRLF（见 `.gitattributes`）
- 注释与文档用中文，与现有仓库文风保持一致

## Testing instructions

- Unit: `pnpm test`（Vitest，包清单以根 `package.json` 的 `test` 脚本为准）；单包 `pnpm --filter <pkg> test`
- E2E: 需要把 examples 仓的 e2e profile 覆盖进框架壳后跑（`pnpm --filter @innate/webshell test:e2e`）；框架仓单跑 `verify:e2e` 会报未知 profile
- 门禁：框架仓 `pnpm ci:check`；examples 仓 `pnpm typecheck && pnpm lint && pnpm test && pnpm all`；按顺序跑，不跳步、不乱序，也不靠放宽规则（关 lint 规则、skip 测试）让检查变绿——失败项写进报告
- 新行为在同包既有 `*.test.ts(x)` 旁补测试
- 改技能时改 `skills/`（事实源），再 `pnpm skills:install` 同步到 `.agents/skills/`（及其他 `--target` 目录）

## PR & commit conventions

- 从 `main` 开分支，不直接推 `main`
- Conventional Commits：`feat:` / `fix:` / `docs:` / `refactor:` / `chore:`
- `shells/webshell/src/gen/*` 入库的只能是**空壳接缝**；具名 profile 生成的接缝不要提交
- 任务完成后的收口走 `pnpm task:merge`（或 `fe-merge` 技能）：门禁 → 开 PR → 合并 → 同步本地 `main`。**不手搓 `git push origin main`**，分支保护与 review 不能绕。收口脚本自己轮询等 CI、不用 `gh pr merge --auto` 的原因与完整行为见 `fe-merge` 技能
- 收口是**手动**执行（原 post-commit 自动合并 hook 已于 2026-11-15 移除，跨系统 shell 脚本统一消灭）；`INNATE_FE_AUTO_MERGE=0` 环境变量仍可临时禁用收口脚本
- `pnpm ci:check` 绿了再开 PR（`gh pr create`）

## Security

- `.env` / `.env.*` 已 gitignore（保留 `.env.example`），不要提交任何密钥或 token
- pnpm 的 `store-dir` / `pm-on-fail` 只能走环境变量（`scripts/init.*`），**不能**写进项目 `.npmrc`（pnpm 11+ 出于安全忽略这两项）
- `.npmrc` 用的是 npmmirror 国内镜像，替换前先问用户

## 当前检出状态（已核实）

- 打包 CLI 在**仓根** `innate-fe-cli/`（bun 项目，已进 pnpm workspace）：`bun innate-fe-cli/src/index.ts <cmd>`。它自己的 `typecheck` / `test` 由 `pnpm ci:check` 覆盖
- `apps/` 与 `domains/` 目前是空目录；插件实现已迁到 examples 仓，框架的 `plugins.registry.yaml` 只保留 `empty` 空壳 profile 与 `orders` 参考 profile（`from: innate-fe-examples/examples/order-admin`，源在 gitignored 的参考克隆里，由 `bun scripts/clone-reference.mjs` 幂等克隆，`pnpm ci:check` 自动跑）；顶层 `references` 段只是克隆指针，不参与选包
- `domains/` 是打包面（`gen` 复制进来的生成物），已 gitignore，不要提交
- `domains/*` 是 pnpm workspace 成员目录：domain 复制进去/移出来都要让 lockfile 跟着变（`gen` 会自动 `pnpm install` 收敛；`orders` profile 的 domain 从参考克隆复制，依赖同样要在框架仓 workspace 里才有得链）。**入库的 `pnpm-lock.yaml` 不得有 `domains/*` importer**——打包面克隆下来不存在，`--frozen-lockfile` 会失败；`pnpm ci:check` 会拦
- `docs/` 有两块：`docs/use-cases/`（集成用法，10 篇）与 `docs/fe-development/`（技能重写方案，已标记暂缓）；旧的 `docs/` 归档与 `packages/skills-kit/skills-archive/`（包已于 2026-11-11 拆除，技能迁仓根 `skills/`）、`tasks/archieve/` 已被删除
- 技能正文的过期路径已清理；再发现技能与仓库不一致时，按 `fe-overview` §7 事实源纪律修正技能
- 文档站用 `@docmd/core`（根 devDependency）：`pnpm docs:dev` 起预览（:3000），`pnpm docs:build` 出静态站；导航按目录结构自动生成，新增文档放进 `docs/` 即可
