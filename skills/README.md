# FE skills(事实源)

> 本目录是 agent 技能的**唯一事实源**。不要编辑安装副本:
> `.agents/skills/` 由 `pnpm skills:install` 从这里生成。

## 技能清单

| 任务                              | 技能                                        |
| --------------------------------- | ------------------------------------------- |
| 通用约束 / 不确定用哪个           | [`fe-overview`](./fe-overview/SKILL.md)     |
| 零上下文入口（装环境 / 建项目）   | [`fe-bootstrap`](./fe-bootstrap/SKILL.md)   |
| 新建 domain / iframe 插件         | [`fe-starter`](./fe-starter/SKILL.md)       |
| 需求拆成页面清单（Page Plan）     | [`fe-plan`](./fe-plan/SKILL.md)             |
| 已有插件加页面 / 选型 / 接数据    | [`fe-page`](./fe-page/SKILL.md)             |
| 改 `@innate/ui` / shadcn / 主题   | [`fe-ui`](./fe-ui/SKILL.md)                 |
| 提交前验证 / 批次收尾             | [`fe-verify`](./fe-verify/SKILL.md)         |
| 任务收口 / 开 PR / 合并回 main    | [`fe-merge`](./fe-merge/SKILL.md)           |
| 打包 / 编排 CLI(选包·接缝·私有源) | [`innate-fe-cli`](./innate-fe-cli/SKILL.md) |
| 启动组合(`pnpm profiles` 选择器)  | [`fe-profiles`](./fe-profiles/SKILL.md)     |

- 场景 → 组件: [`fe-page/references/scenes.md`](./fe-page/references/scenes.md)
- 组件用法: [`fe-page/references/usage.md`](./fe-page/references/usage.md)
- 数据获取: [`fe-page/references/data.md`](./fe-page/references/data.md)
- 页面清单模板: [`fe-plan/references/plan-template.md`](./fe-plan/references/plan-template.md)
- 仓库地图(框架仓 / examples 仓 · 命令 · 门禁): [`fe-overview/references/repo-map.md`](./fe-overview/references/repo-map.md)
- 治理(路由表 / registry / 演进日志): [`skill-system/`](./skill-system/)

## 安装到 agent 目录

```bash
pnpm skills:install                          # 默认安装到 .agents/skills/(全量刷新)
bun skills-scripts/skills-install.mjs --target <dir>   # 任意目录(如 examples 仓的 .agents/skills)
```

- 安装副本含本 README(指回事实源);`--keep` 只补缺失不覆盖。
- 校验技能与仓库一致性(路径 / 根脚本 / 索引漂移):`pnpm skills:validate`;
  单测 `bun test skills-scripts/`——都进 `pnpm ci:check` 门禁。
- 路由表与 registry 见 [`skill-system/skill-routing.md`](./skill-system/skill-routing.md)
  与 [`skill-system/registry.md`](./skill-system/registry.md);改技能先看
  [`skill-system/skill-template.md`](./skill-system/skill-template.md)。
