# 架构说明

这一个目录只放一份东西：**innate-fe 与 innate-fe-examples 的架构说明**。

> **关于这两个 HTML 的打开方式**：它们是**自包含的独立页面**（图示为手写 SVG，字体走 CDN），
> 直接双击打开、或用任意静态服务器托管即可看。
> 文档站（`pnpm docs:build`）只渲染本 README——独立 HTML 与 `shots/` 截图**不会**被编译进站点，
> 这与既有的 `docs/arch-design/innate-fe-cli-architecture.html` 是同一个模式。

## 两个版本，按人挑

| 版本       | 文件         | 给谁看       | 讲什么                                                                                                    |
| ---------- | ------------ | ------------ | --------------------------------------------------------------------------------------------------------- |
| **通俗版** | `plain.html` | 不熟前端的人 | 这东西替你省掉哪三件事：一键装环境 / 按模板开发 / 照 SKILL 做新项目（可单独一个系统，也可与别的系统合并） |
| **技术版** | `index.html` | 开发者       | 一个壳三条轨道十三个示例；按领域（场景）划分页面的三层实物；用 SKILL 直接开发的完整流程                   |

- 两版**互不混写**：通俗版不出现 domain / iframe / profile / 接缝这类术语；技术版不解释「为什么要这么分」。
- 两页顶部有版本切换条，可以随时互跳。
- 打开方式：双击 `plain.html` / `index.html` 即可，或用任意静态服务器托管。
- 图示是手写 SVG（无外部依赖，离线可看）；字体走 Google Fonts CDN。
- `shots/` 下的截图来自本机实跑，不是设计稿：
  - 壳与 domain：`http://localhost:4020`
  - live iframe：`http://localhost:4011`、`http://localhost:4012`
  - 截图日期 2026-11-27，profile = `examples-all`

## 配套文档

| 想了解                                               | 看                                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 命令怎么用、环境怎么装、排错速查                     | [`../use-cases/11-one-command-setup.md`](../use-cases/11-one-command-setup.md)                                       |
| 从零建项目的四条路（仓内/仓外 × 独立/集成）          | [`../use-cases/06-create-new-project-with-cli.md`](../use-cases/06-create-new-project-with-cli.md)                   |
| 私有源与 GitHub Packages                             | [`../use-cases/05-private-registry-and-github-packages.md`](../use-cases/05-private-registry-and-github-packages.md) |
| SKILL 体系能不能同时喂饱小白与开发者、是否长期可维护 | [`../skill-review.md`](../skill-review.md)                                                                           |
| 用一个 domain 项目实测 SKILL 的方案                  | [`../skill-test-plan.md`](../skill-test-plan.md)                                                                     |

## 更新截图

```bash
# 在示例仓根目录，一次起齐 13 个插件
pnpm dev

# 起壳后按 shots/ 里的文件名逐个截（浏览器视口 1280×900）
#   domain：/admin-tanstack · /order-admin/orders · /making
#           /project-management/projects · /edu-notes/schedule
#           /awesome · /sqlite-admin
#   静态 iframe：/plugins/<id>/index.html
#   live iframe：直接截 :4011 / :4012
```

> ⚠️ 截完图后要把接缝复位成空壳接缝（入库只能是空壳接缝）：
> `git checkout -- shells/webshell/src/gen/`
