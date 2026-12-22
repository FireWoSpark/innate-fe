# Skill System Hub

技能体系治理层。**在此编辑**（`skills/skill-system/`）。技能清单：`fe-overview`、`fe-bootstrap`、`fe-starter`、`fe-plan`、`fe-page`、`fe-ui`、`fe-verify`、`innate-fe-cli`、`fe-profiles`、`fe-merge`（详见 [`../README.md`](../README.md)）。

## Layout

```text
skills/
├── <name>/SKILL.md       # 技能事实源（每个技能一个目录）
├── README.md             # 技能清单 + 安装方法（安装副本也带这份）
└── skill-system/         # 本目录：治理
```

Runtime install: `pnpm skills:install` 把 `skills/` 全量复制到 `.agents/skills/`（缺省 `--clean --overwrite`；`--target <dir>` 装到任意目录）——不要编辑安装副本。

## Files

| File                | Purpose                                              |
| ------------------- | ---------------------------------------------------- |
| `registry.md`       | Skill inventory, status, overlap checks              |
| `skill-routing.md`  | Scenario → skill routing table                       |
| `skill-template.md` | New skill template + quality checklist               |
| `evolution-log.md`  | Changes from real deliveries（历史日志，旧条目不改） |

## Operating workflow

1. Define or refine a use case in `registry.md`.
2. Create/update a skill under `skills/<name>/` using `skill-template.md`.
3. Run `pnpm skills:validate` and `pnpm skills:install`（仓根直跑；都在 `pnpm ci:check` 门禁里）.
4. Record what changed in `evolution-log.md`.

## References

- Installed index: `.agents/skills/README.md`
- Skills index: `../README.md`
