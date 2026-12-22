# Innate FE 文档

Innate FE Base —— **空壳工作台 + 可插拔业务 + 共享 UI / 场景资产**。

本目录是仓库的现行文档源，用 [docmd](https://docmd.io) 编译成文档站：

```bash
pnpm docs:dev     # 本地预览 http://localhost:3000
pnpm docs:build   # 产出静态站到 ./docs-site
```

## 使用手册（use cases）

按集成轨道与规模组织，从空壳到混合集成：

| 文档                                                                                         | 场景                | 一句话                                                                           |
| -------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------- |
| [UC1 · 空壳](use-cases/01-empty-shell.md)                                                    | 什么都不接          | 起一个只有壳的工作台，端口 4020                                                  |
| [UC2 · 集成 iframe app](use-cases/02-apps-in-shell.md)                                       | 轨道 B，单个 / 两个 | iframe 插件挂进壳，走 `innate.web-plugin.v1` 握手                                |
| [UC3 · 集成 domain](use-cases/03-domains-in-shell.md)                                        | 轨道 A，单个 / 两个 | domain 与壳同一棵 React 树，源码打进宿主包                                       |
| [UC4 · 混合集成](use-cases/04-mixed-apps-and-domains.md)                                     | 轨道 A + B 同时     | domain 进壳、iframe 进壳，各走各的协议                                           |
| [UC5 · 用私有仓库](use-cases/05-private-registry-and-github-packages.md)                     | 分发                | 本地 Verdaccio / GitHub Packages / 私有 Git 静态插件                             |
| [UC6 · 从零建项目](use-cases/06-create-new-project-with-cli.md)                              | 新建                | 用 innate-fe 的 packages 建项目，可独立也可集成                                  |
| [UC7 · 全局安装 CLI](use-cases/07-global-cli-anywhere.md)                                    | 全局 / 任意位置     | Bun 打单二进制装 `~/.local/bin`，随处 `innate-fe` 开发                           |
| [UC8 · 自动合并 PR](use-cases/08-auto-merge-hook.md)                                         | 收口                | 任务完成后 feature 分支 → PR → 合并回 main                                       |
| [UC9 · profile 打包与独立 domain](use-cases/09-profile-packaging-and-independent-domains.md) | 打包 / 选包         | plugins.registry.yaml 事实源、buildCommand、独立 domain 合并打包与静态站部署模版 |
| [UC10 · 参考 registry](use-cases/10-reference-registry.md)                                   | 参考                | 参考仓的 registry 写法与 profile 组织方式                                        |
| [UC11 · 一条龙](use-cases/11-one-command-setup.md)                                           | 零到一              | doctor → setup → init → dev → release，新机器从零到能跑                          |

每个 use case 都包含：前置条件 → 可复制命令 → 预期看到什么 → 如何验证 → 机制说明 → 常见坑。

## 介绍文档（两个受众版本）

同一套体系，面向两类人各写一份，**互不混写**：

| 版本   | 文档                                               | 讲什么                                                              |
| ------ | -------------------------------------------------- | ------------------------------------------------------------------- |
| 通俗版 | [architecture/plain.html](architecture/plain.html) | 一键装环境的好处 / 按模板开发 / 照 SKILL 做新项目（可单独、可并入） |
| 技术版 | [architecture/index.html](architecture/index.html) | 按领域（场景）划分页面 + 十三个可参考示例 + 用 SKILL 直接开发       |

- 通俗版**不出现** domain / iframe / profile / 接缝等术语，讲的是「省掉哪三件事」。
- 技术版面向开发者：架构分层、三条轨道、场景 spec → demo → 参考实现的三层实物、SKILL 路由。
- 两版顶部可互相切换。
- ⚠️ 上面两个链接指向**仓库内的独立 HTML 文件**（自包含、可离线打开）；文档站只渲染
  `architecture/README.md`，独立 HTML 不会被编译进站点——与 `arch-design/` 的既有模式一致。

## SKILL 体系评估与验证

| 文档                                                     | 讲什么                                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [SKILL 评审](skill-review.md)                            | 静态评审：能否同时满足小白与开发者、是否长期可维护、7 条带证据的缺陷、修改清单                              |
| [SKILL 测试计划](skill-test-plan.md)                     | 动态验证：用 `order-admin` 做被测 domain，9 条用例（A/B/C 三类上下文）、判定口径、记录表                    |
| [Agent Harness 现状](fe-development/harness-proposal.md) | 前端 Agent 体系现在怎么跑：页面为一等公民、Page Plan 为一等中间产物、四阶段控制流、两级验证；含未实现项清单 |

前三份是**分工关系**：评审回答「设计上有没有问题」，测试计划回答「实跑时会不会出问题」，
重构方案回答「该怎么改」；结论冲突时以实跑为准。

## 架构文档（arch-design）

- [innate-fe-cli 架构图](arch-design/innate-fe-cli-architecture.html) —— 打包 / 编排 CLI 的分层、打包流水线、私有源分发闭环与模块清单（自包含 HTML，离线可开；基于源码逐模块清点，对应 issue #37）

## 开发方案（fe-development）

前端技能体系的重写方案与现状盘点：

- [前端技能重写：从 UI/UX 开始](fe-development/README.md) —— 方案总纲
- [SKILL 工作流说明](fe-development/skills-workflow.md) —— 10 个技能各自做什么、怎么串（workflow + 路由 + 完成标准）
- [Agent Harness 现状](fe-development/harness-proposal.md) —— 页面为一等公民、Page Plan 为一等中间产物、四阶段控制流、两级验证；附未实现项清单
- [SKILL 路由轨迹记录](fe-development/skill-routing-trace.md) —— 实测路由轨迹（谁被用、何时触发、怎么串；八轮零上下文实跑）
- [现状与缺口](fe-development/current-skills.md) —— 现有 `fe-*` 技能与路径漂移对照
- [建议的技能集合](fe-development/skill-set.md) —— 目标技能划分

## 仓库根文档

- [README](../README.md) —— 仓库总览、目录结构、常用命令、当前检出状态
- [AGENTS.md](../AGENTS.md) —— agent 入口级定位与硬约束
- [plugins.registry.yaml](../plugins.registry.yaml) —— profile 事实源：这次 build 认谁

## 两条轨道（先判定，再动手）

|        | 轨道 A · domain                                                   | 轨道 B · iframe                              |
| ------ | ----------------------------------------------------------------- | -------------------------------------------- |
| 运行时 | 与壳同一棵 React 树、同一路由器                                   | 自带打包器的独立 app                         |
| 打包   | 源码打进宿主包                                                    | 壳在 `/plugins/$id` 嵌 iframe                |
| 硬条件 | 包名以 `@innate/domain-` 开头，且 `src/index.ts` 导出 `webDomain` | 根目录有 `plugin.json`（`innate.plugin.v1`） |
| 协议   | 路由由 `createWebDomain` 声明                                     | 运行期握手 `innate.web-plugin.v1`            |
| 放哪   | `domains/<id>`（打包面，生成物）/ 源码在 examples 仓              | `apps/<id>` 或 profile 的 `from:`            |

改壳布局 / 握手 / registry → 改 `shells/webshell`，不要另起一个 app；domain 不得 import 壳。

## 常用命令

```bash
pnpm install            # 安装依赖（首次先跑 bun scripts/init.ts）
pnpm run dev            # 空壳 dev server（4020）
pnpm ci:check           # CI 全量检查（typecheck→lint→test→接缝→profile→build）
# 带业务插件的具名 profile（dev:domain-one / dev:iframe-one / dev:mixed）在 examples 仓跑
```
