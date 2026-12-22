# 框架仓 / examples 仓地图

`innate-fe`（框架）与 `innate-fe-examples`（示例）是两个仓。技能里的路径默认相对**当前仓**；跨仓操作先按本表判定，不要把一个仓的路径当成另一个仓的。

## 仓形态

| 形态                               | 放什么                                                                  | 门禁                                                   |
| ---------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| 框架仓 `innate-fe`（本仓）         | `packages/*`、`shells/webshell`、`innate-fe-cli`、`scripts/*`、`docs/*` | `pnpm ci:check`                                        |
| examples 仓（并列检出）            | `examples/<id>` 插件源码、examples 的 `plugins.registry.yaml`           | `pnpm typecheck && pnpm lint && pnpm test && pnpm all` |
| 框架仓内克隆 `innate-fe-examples/` | gitignored 浅克隆（`pnpm clone:reference`），`pnpm ci:check` 自动克隆   | 同 examples 仓                                         |

框架仓的 `domains/` / `apps/` 是空的打包面 / 入口目录；**插件源码在 examples 仓的 `examples/<id>/`**，`domains/<id>` 只是 `gen` 复制出来的打包面。克隆目录由 `scripts/clone-reference.mjs` 按 registry `references:` 段维护（幂等 / `--update` 拒脏树 / `--check`，用法见 `docs/use-cases/10-reference-registry.md`）；仓内读 examples 源码的路径 = `innate-fe-examples/examples/<id>`，并列检出的 examples 仓仍是权威工作副本（路径随本机布局）。

## 命令

| 任务               | 框架仓                                                                                 | examples 仓                                                                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 起空壳             | `pnpm dev`                                                                             | —                                                                                                                                                         |
| 起具名 profile     | `bun innate-fe-cli/src/index.ts dev --profile <name>`（本仓 `empty` + `orders`）       | `pnpm dev --profile <name>`                                                                                                                               |
| gen / verify-flags | `bun innate-fe-cli/src/index.ts gen --profile <name>`                                  | `pnpm gen --profile <name>` / `pnpm verify-flags`                                                                                                         |
| 整站组装           | `bun innate-fe-cli/src/index.ts all --profile <name>`                                  | `pnpm all`                                                                                                                                                |
| 新增 primitive     | 根 `pnpm ui:add`                                                                       | 在 `examples/web-showcase` 加 demo（先完成框架侧）                                                                                                        |
| AI 工作台组合件    | `packages/ai-ui`（L2，纯界面；加组件后跑 `pnpm --filter @innate/ai-ui generate:llms`） | 整页参考 examples 仓的 `mira-workspace` 示例（包 `@innate/domain-mira-workspace`，独立预览 `pnpm --filter @innate/domain-mira-workspace dev:standalone`） |

## 门禁

- **框架仓**：`pnpm ci:check`。除常规 lint / test / 构建外另含三步：克隆参考 registry（`bun scripts/clone-reference.mjs`）、技能校验（`bun skills-scripts/skills-validate.mjs`）、技能单测（`bun test skills-scripts/`）。`pnpm verify` 末尾的 `verify:e2e` 需要 examples 仓的 `e2e` profile；在框架仓单跑会报未知 profile，不是你的改动弄坏的。
- **examples 仓**：`pnpm typecheck && pnpm lint && pnpm test && pnpm all`；Pages 由 `.github/workflows/deploy-pages.yml` 把 examples 覆盖进框架仓构建。
- **两套门禁交替跑时中间要重装**：examples 的 `pnpm install` 会把框架 `packages/*` 的 `node_modules` 链到它那侧的 store，框架包随后双 React（壳测试报 `useSyncExternalStore` of null）。顺序：examples 门禁 → 框架 `pnpm install --force`（普通 install 报「Already up to date」也不换链）→ 框架 `pnpm ci:check`。详见 `docs/use-cases/10-reference-registry.md` §六。
- **e2e**：先把 examples 的 registry 覆盖进框架壳（CI 的 overlay 路径），再跑 `pnpm --filter @innate/webshell test:e2e`；框架仓单独跑不了。

## 跨仓契约

- **registry `references:` 段**：顶层参考仓克隆指针，**不参与选包**——协议解析器静默忽略未知顶层键，谁进包仍只由 `profiles` 决定；`orders` 这类源在克隆目录的 profile 靠它就位。schema 与用法见 `docs/use-cases/10-reference-registry.md`。
- **框架 → examples**：`@innate/*` 包、`shells/webshell`、`innate-fe-cli`、`scripts/next-allowed-dev-origins.js`（examples 的三个 Next 应用在覆盖构建时引用）。
- **examples → 框架 CI**：`examples/*`、examples 的 `plugins.registry.yaml`、三个 Next 应用的构建产物。
- 改框架 `packages/*` / `scripts/*` / shell 后：到 examples 仓跑一遍 examples 门禁；改 examples 插件后：同样跑 examples 门禁，并看 Pages workflow。
- **不要用“本仓 grep 无引用”判断脚本可删**——先扫 examples 仓。PR #50 删 `next-allowed-dev-origins.js` 就是这样漏掉的，最终由 pages 构建报错才发现。

## 技能安装

技能源在框架仓 `skills/`，`pnpm skills:install` 覆盖框架仓的 `.agents/skills`（入库）与任意 `--target` 目录。装到 examples 仓（绝对路径最稳）：`bun skills-scripts/skills-install.mjs --target <examples-repo>/.agents/skills`。
