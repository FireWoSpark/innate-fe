---
name: innate-fe-cli
description: >
  innate-fe-cli packaging / orchestration: bootstrap (doctor / setup / init /
  release), profile selection (scan / gen / dev / prepare / verify-flags),
  static import, build / assemble / preview, private registry and consumer
  install, global CLI. innate-fe-cli 打包 / 编排 CLI 使用技能。触发词：装环境、
  环境体检、doctor、setup、一键安装、init 建项目、脚手架、release 发布、
  gen 接缝、选包、打包、prepare、import 插件、verify-flags、verify-store、
  pnpm store、.pnpm-store、store 去重、registry、verdaccio、私有源、
  install 接入、fe-root、全局 CLI。
  新建插件用 fe-starter，primitive 用 fe-ui，验证用 fe-verify。
disable-model-invocation: true
---

# innate-fe-cli — 打包 / 编排 CLI

选包、接缝、静态产物、私有源的唯一组装入口；**零到一（体检 / 装环境 / 建项目 / 发布）也在本技能**。**通用约束见 `fe-overview`**（§4 选包分层、§7 事实源纪律）；跨仓命令见 [`../fe-overview/references/repo-map.md`](../fe-overview/references/repo-map.md)。本技能只做任务 → 命令路由与常见坑。

## 何时使用

- 跑 `innate-fe-cli` 子命令（全表见 §2）；排查选包 / 接缝 / 打包问题（生成物不一致、死开关、锁文件漂移）。
- **零到一**：新机器装环境（`doctor` / `setup`）、从零建项目（`init`）、一键发布（`release`）——见 §2b。
- 装全局命令、消费方接入私有源、`fe-starter` 起壳验证。
- 不建新插件（`fe-starter`）、不动 `@innate/ui` primitive（`fe-ui`，shadcn 只经根脚本 `pnpm ui:add` / `ui:update` / `ui:diff`）、不做验证闭环（`fe-verify`）。

## 必填输入

```text
任务: (见 §2 路由表；零到一四命令见 §2b)
profile: (yaml 名字或 all；不确定先 scan)   # doctor/setup/init/release 不需要
运行位置: (仓内自动向上找 plugins.registry.yaml | 仓外 --root <dir>)
```

## 工作流

### 1. 调用方式

```bash
bun innate-fe-cli/src/index.ts <cmd> [--profile <name>]  # 框架仓根或任意子目录
innate-fe <cmd> [--root <dir>]                           # 全局 binary（§5）；其余形式见 repo-map「命令」表
```

根脚本 `cli:build` / `ui:*` 是薄别名；没有 `dev:<profile>` 别名。

### 2. 任务 → 命令路由

flag 与说明的事实源 = `innate-fe-cli/README.md`「子命令」表。

**零到一（环境与新项目）**——这四个命令不依赖 profile，面向「新机器 / 新同事 / 新项目」：

| 任务                             | 命令（仓根）                                                  |
| -------------------------------- | ------------------------------------------------------------- |
| 环境体检（只读，缺什么怎么补）   | `doctor [--json]`                                             |
| 一键装环境（幂等七步）           | `setup [--yes] [--dry-run] [--with-registry] [--dev]`         |
| 脚手架新项目（iframe 或 domain） | `init <dir> --name <name> [--template domain] [--no-install]` |
| 一键式发布（构建→校验→打包）     | `release [--profile <name>] [--to pages\|static\|none]`       |

**选包与组装**：

| 任务                               | 命令（仓根）                                                    |
| ---------------------------------- | --------------------------------------------------------------- |
| 看选包状态                         | `scan`                                                          |
| 生成接缝（`--check` 只校验）       | `gen --profile <name>`                                          |
| 本地开发（壳 `:4020`）             | `dev --profile <name>`                                          |
| 静态 iframe 产物（`--force` 重建） | `prepare --profile <name>` 或 `--id <id>`                       |
| 导入外部产物（根需 `index.html`）  | `import <id> --from <dir>`                                      |
| 开关对账（拦未进包的死开关）       | `verify-flags [--profile <name>]`                               |
| pnpm 全局 store 校验               | `verify-store`（`dev` 启动时自动跑，`--skip-store-check` 跳过） |
| 打壳                               | `build [--profile <name>] [--with-standalone]`                  |
| 组装 deploy/（`manifest.json`）    | `assemble [--bundle-domains]`                                   |
| 一条龙打包 + 预览（`:4173`）       | `all [--profile <name>]` → `preview`                            |
| 私有源（本地 Verdaccio）           | `registry setup/start/stop/status/publish/migrate/init`         |
| 消费方接入私有源                   | `install`（在消费方目录跑）                                     |
| 基础仓指针                         | `fe-root show / set <dir> / unset`                              |

profile 名单以**所在仓** `plugins.registry.yaml` 为准（框架仓 `empty` + `orders`，CLI 另合成 `all`；具名 profile 在 examples 仓）；顶层 `references:` 只是参考仓克隆指针，不参与选包。

### 2b. 零到一：从「什么都没有」到「能跑起来」

用户说「帮我把这台机器弄好」「帮我新建个项目」时走这一段，**不要**先去看 profile：

```text
doctor → setup → init → dev → release
  体检     装环境   建项目   跑起来   发出去
```

- `doctor` 只读，不改系统；输出四层（工具链 / 私有源 / 工作区 / pnpm store），缺什么当场点名。
- `setup` 七步且**幂等**——已装好且版本满足就跳过；带 `--dry-run` 可先看它要做什么。
- `init` 生成骨架：装完依赖就能 build，也能直接被壳挂上（`--template domain` 出 domain 骨架，默认 iframe）。
- `release` **不替你推**——产物落磁盘，最后一步只打印该发去哪。

细节与排错见 `docs/use-cases/11-one-command-setup.md`；「四条路（仓内/仓外 × 独立/集成）」的取舍见 `docs/use-cases/06-create-new-project-with-cli.md`。

> ⚠️ `registry setup`（私有源子命令）与 `setup`（一键装环境）是**两个不同的命令**，别混。

### 3. 常见组合

- **新机器从零到跑起来**：`doctor`（先看缺什么）→ `setup --yes`（装齐）→ `init <dir>`（建项目）→ `dev`（起）→ `release`（发）。整条链路的命令与预期见 `docs/use-cases/11-one-command-setup.md` §六。
- **改 profile / 插件登记**：`gen --profile <name>` → `verify-flags` → `pnpm verify:codegen`；gen 后自动 `pnpm install` 收敛，**入库的 `pnpm-lock.yaml` 不得有 `domains/*` importer**。
- **插件构建命令特殊**：profile 条目写 `buildCommand`（domain 复制前在源目录执行；iframe prepare 时替代 `scripts.build`），缺省即默认，见 UC9。
- **iframe 产物缺失**：相对 `iframeSrc` 走 `prepare`，外部产物走 `import`（import 源码会报「产物根缺少 index.html」）；`localhost` iframe 不被 `all` prepare 覆盖，进静态站先 `import`。
- **消费方接入**：消费方目录跑 `innate-fe-cli install`（`--refresh` / `--no-publish` 纯消费，`--bump patch` 升版再发），发布模式与 `workspace:*` 改写见 README §install；脚本**不要**引用 `<feRoot>/innate-fe-cli/src/index.ts`（换机必炸，issue #37）。
- **跟进最新发布**：`install --refresh`；pnpm 等价 `pnpm update --latest @innate/*`（`^0.1.2` 只允许 0.1.x，跨 minor 要 `--latest`）。
- **发错检出**：`fe-root show` 查指针，`fe-root set <dir>` 指到当前树。
- **全量发布**：`pnpm ui:sync`（= 不带 `--only` 的 `registry publish`）发全部 `@innate/*` + CLI；同版本自动跳过，新版先升版本或 `--bump patch`；自动化见 `publish-private-registry.yml`。
- **打包面是复制不是链接**：gen 把 domain **复制**进 `domains/`；不能用链接——链接会让 pnpm `--frozen-lockfile` 新鲜度检查沿链解析 `workspace:*`、把打包面成员的本地依赖判成 outdated（CI 必挂，Windows junction 恰好不触发曾掩盖问题）。源目录不存在直接报错、不留悬空目标（悬空则该 domain 构建时静默消失）；旧版留下的链接在下次 gen 自动重物化成复制。

### 4. 常见坑

| 现象                     | 处理                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 仓外找不到 registry      | 加 `--root <仓库根>`；文件名须 `plugins.registry.yaml`                                                                                                                         |
| `gen --check` 不一致     | 重新 `gen --profile <name>`；别手改 `src/gen/*`                                                                                                                                |
| `verify-flags` 拦下开关  | 先登记进 profile（L1）再开开关（L2）                                                                                                                                           |
| 消费方 Module not found  | 改调 `node_modules/.bin/innate-fe-cli`                                                                                                                                         |
| Verdaccio 端口被占       | `registry status` 看归属；别的实例会被停掉接管                                                                                                                                 |
| `--frozen-lockfile` 失败 | lockfile 混入 `domains/*` importer，见 §3 组合一                                                                                                                               |
| `verify-store` 拦下 dev  | 按输出修：项目内 `.pnpm-store` → `rm -rf` 后 `pnpm install`；store-dir 相对/带 `~` → 改绝对路径；npm/yarn 锁文件 → 删掉统一 pnpm；临时绕过用 `dev --skip-store-check`          |
| 新命令报「未知子命令」   | PATH 上有旧版全局二进制（不认 `doctor`/`setup`/`init`/`release`）；`command -v innate-fe-cli` 查实际位置，改跑 `bun innate-fe-cli/src/index.ts <cmd>` 或 `pnpm cli:build` 重编 |

### 5. 全局安装

`pnpm cli:build` 编译单文件 `bin/innate-fe-cli` 进 PATH，双命令名（`innate-fe-cli` / `innate-fe`）；Windows hardlink 与交叉编译见 `docs/use-cases/07-global-cli-anywhere.md`。

用户级安装走 `setup` 第 4 步：它带 `npm install -g --force` 覆盖旧版——「升级 CLI」是最常见场景，默认不带 `--force` 会因「文件已存在」直接失败。

## 禁忌

- 手改 `shells/webshell/src/gen/*`（生成物，入库只有空壳接缝）；绕过 CLI 手搓选包 / 接缝 / 静态产物（fe-overview §4）。
- 在 `domains/`（打包面，gitignore）放源码或提交其生成物；把 `import` 指向源码目录（只收构建产物）。

## 完成标准

- [ ] 命令与 flag 与 `innate-fe-cli/README.md` 一致；profile 名来自 `plugins.registry.yaml`
- [ ] 改选包 / 接缝后 `verify:codegen` 绿（lockfile 口径见 §3 组合一）
- [ ] 未手改 `src/gen/*`；`domains/` 无新入库文件

## 参考文档

- `innate-fe-cli/README.md` · `innate-fe-cli/src/index.ts`（usage）
- `fe-overview`（§4 / §7）· `fe-starter`（登记 profile）· `fe-verify`（验证闭环）
- `docs/use-cases/`：05 私有源 · 06 CLI 新建项目 · 07 全局 CLI · 09 profile 打包 · 10 参考 registry · **11 一条龙（doctor/setup/init/release）**
