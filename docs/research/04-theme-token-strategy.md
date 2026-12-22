# 主题 / token 设计系统策略：innate-fe × examples（issue #58 · 第 4 项）

> 问题：examples 需要构建不同主题的 examples、设计不同的 token design 系统；当前默认 themes 太多，需要合并到 3-4 个，可相互借鉴后合并精简。
> 结论：**已合并为 4 档**（`default` / `webshell` / `linear` / `notion`，另有 web-showcase 专用 `custom`），token 架构保持「框架仓定义、examples 消费」单向流；themed examples 的 token 差异全部收敛到 `data-theme` variant CSS，不在插件里另起 token 系统。
> 增补（2026-11）：引入 **`edu`**（手账纸感教育风），色板取自 MIT 的 looseleaf 参考仓（`ref/looseleaf`，经 `plugins.registry.yaml` `references.looseleaf` 克隆）。随后追加 **`aihot`**（纸感编辑风，源自 innate-feeds 的 AIHot 调色板），共享 variant 现为 6 档 + custom。

## 一、现状：token / 主题怎么分层

### 框架仓（innate-fe）——token 事实源

```
packages/ui/src/
├── tokens.css                    # D0 语义 token 唯一事实源（:root / .dark = default 主题）
│                                 #   + --spacing-* / --content-* / --surface / --code / --success|warning|info 扩展 token
├── themes/
│   ├── webshell.css              # variant token（:root[data-theme="webshell"] / .dark[data-theme=...]）
│   ├── linear.css                #   同上
│   ├── notion.css                #   同上
│   ├── edu.css                   #   同上（手账纸感教育）
│   ├── aihot.css                 #   同上（纸感编辑，AIHot 调色板）
│   ├── theme-provider.tsx        # ThemeVariant 类型 + <html data-theme> / .dark + localStorage
│   └── theme-selector.tsx        # THEME_SELECTOR_OPTIONS（菜单事实源）+ ThemeSelector 唯一切换入口
└── globals.css                   # Tailwind 入口（@source + @import ./tokens.css）
```

- 主题 = 一组同名语义 token 覆盖（`data-theme` 属性切换）；组件只用语义 class（`bg-primary`），**永远不感知主题**。
- 明暗是第二维（`.dark`），与 variant 正交：每个 variant 都自带 light/dark 两套值。
- `custom` variant 是唯一「动态主题」通道：web-showcase 的 Theme Editor 用内联 CSS 变量写 `<html data-theme="custom">`，供实验，不入库。

### examples 仓——消费与展示

- 各 app（`web-showcase` / `admin-tanstack` / `admin-nextjs` / `skel-lean-ui`）的 `theme-provider.tsx` 都是**薄 re-export**（`export { ThemeProvider, useTheme, ... } from "@innate/ui"`）——单一事实源保持在框架仓，做法正确，保持不变。
- iframe 轨道（自带打包器的 app）各自包一层 ThemeProvider 是必须的（独立 React 树）；domain 轨道（与壳同树）直接用壳的 ThemeProvider。
- `web-showcase` 的 `ThemeSelector` 包装共享组件并追加 `extraVariants: [{ value: "custom", ... }]`——这是「app 独有 variant」的标准姿势，保留。

## 二、问题：11 个 variant 太多

合并前 `ThemeVariant` 有 11 个共享 variant：

| 原 variant                           | 问题                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------- |
| default                              | = shadcn Neutral 基线，保留                                                                 |
| webshell                             | 产品品牌（蓝），保留                                                                        |
| linear · notion                      | 两个有设计立场的风格（ToB 冷调 / 暖调编辑），保留                                           |
| shadcn-zinc/slate/stone/gray/neutral | 5 个 shadcn 官方色板平铺，与 default 语义重复（neutral 就是 default），只换灰阶没有设计信息 |
| marshmallow · art-deco（Studio）     | 字体绑定（Gabriela / Geist Mono）+ 展示型配色，任何 app 都渲染不对就露馅，维护成本高        |

`THEME_SELECTOR_OPTIONS` 菜单塞 11 项，选择成本高；examples 侧 `theme-editor` 的 `THEME_SWATCHES` 还复制了一份色值（第二事实源），variant 越多漂移风险越大。

## 三、合并方案（已执行）：11 → 4 + custom

| variant    | 定位                                 | 服务的 themed example                                | 来源                |
| ---------- | ------------------------------------ | ---------------------------------------------------- | ------------------- |
| `default`  | Neutral 中性基线                     | 文档 / 通用场景 / 组件 showcase                      | tokens.css `:root`  |
| `webshell` | 产品品牌（蓝主色 + 冷灰侧栏）        | 工作台壳、品牌化 ToB 产品                            | themes/webshell.css |
| `linear`   | ToB/SaaS 效率风（冷调、紧圆角）      | **ToB/SaaS 主题示例**：dashboard、数据表格、管理后台 | themes/linear.css   |
| `notion`   | 暖调编辑 / 教育风（暖中性 + 暖主色） | **教育类主题示例**：课程、内容、学习面板             | themes/notion.css   |
| `custom`   | 实验通道（web-showcase 专用）        | Theme Editor 动态 token                              | 内联变量            |

**删除**：`shadcn-zinc/slate/stone/gray/neutral`（`themes/shadcn-default.css` 整文件）、`marshmallow` / `art-deco`（`themes/shadcn-studio.css` 整文件）。

**相互借鉴的取舍**（合并精简时吸收的部分）：

- 5 个 shadcn 色板的信息量全部让位给 default（= neutral）；需要换灰阶对比时用 Theme Editor 的 `custom` 实验，不再占常驻菜单。
- Studio 两套的「展示型设计语言」价值保留在 git 历史里；其中 marshmallow 的亲和感（粉主色、低对比边框）是教育主题下一步调优 `notion` 时的参考素材，art-deco 的字体实验不进默认集（字体是 app 级决策，不该绑在 variant 上）。
- linear 与 notion 一对冷暖，覆盖 issue 关心的两条主线（ToB/SaaS、教育）；加上 default 基线与 webshell 品牌，4 档各司其职、无重叠。教育线随后由 `edu`（手账纸感，取自 looseleaf）承接更鲜明的「纸感 + 文具色」定位，notion 退回中性编辑排版骨架，两者分别服务「教育产品视觉」与「教育内容排版」。

## 四、风格差异化（第二轮加强，已执行）：让 4 档「骨架」不同

合并后发现 4 档只差色相，切主题观感变化太小。第二轮把差异化从「换色」升级到「换骨架参数」——每个主题改 **chrome 深浅 / 圆角 / 密度 / 边框强度 / 表面层次**，颜色只是其中一维：

| 维度               | default（基线） | webshell（品牌）    | linear（ToB/SaaS 效率）          | notion（暖调编辑·教育）                  |
| ------------------ | --------------- | ------------------- | -------------------------------- | ---------------------------------------- |
| 圆角 `--radius`    | 0.625rem        | 0.5rem              | **0.25rem（锐利）**              | **0.75rem（大圆角亲和）**                |
| 侧栏 chrome        | 浅灰中性        | **蓝味冷灰**        | **深色骨架**（light 模式也深色） | 暖纸色                                   |
| 背景 / 表面        | 纯白 / 中性灰   | 纯白 + 蓝味 surface | 冷白 + 收紧边框                  | **暖纸背景** + 暖白卡片                  |
| 密度 `--spacing-*` | 1.5rem 标准     | 1.5rem 标准         | **1.25rem 紧凑**                 | **1.75rem 宽松编辑排版**                 |
| 边框               | 中性实边        | 冷灰                | 紧（深一档 alpha）               | **软（6-8% alpha）**                     |
| 主色 / accent      | Neutral 黑      | 品牌蓝              | 冷蓝                             | 暖黄 + **暖粉 accent（借 marshmallow）** |
| 字体               | Inter           | Inter               | Inter（效率工具标配）            | Inter（字阶靠间距拉，不绑展示字体）      |

**关键判断**：

1. **风格差异的主体是骨架不是色相**——圆角、chrome 深浅、密度、边框在切主题的瞬间就可感知，色相反而是最后辨认的维度。
2. **借的不是配色是「气质」**：marshmallow 的亲和感降维成 notion 的暖粉 accent 与大圆角；art-deco 的强对比降维成 linear 的收紧边框。原 studio 两套的展示型字体绑定（Gabriela 等）不吸收——字体是 app 级决策，绑进 variant 会让任意 app 渲染不对。
3. **不跨档复刻产品**：linear 的深色侧栏是「效率工具骨架」的信号而非抄 Linear 配色；notion 的纸感同理。
4. **后续再加主题时先问「骨架参数填哪格」**：新主题必须至少在一个骨架维度上与现有 4 档不同，否则不收（参见 `fe-ui`「主题 / preset 采纳」）。

## 五、themed examples 的 token design 系统怎么结合

原则：**token 设计系统只有 1.5 层**——框架仓 D0 token（含 variant 覆盖）是唯一事实源；插件/示例最多有「语义映射层」（把业务概念映射到语义 token），不允许自带色板。

1. **主题差异全部收敛到 `data-theme` variant CSS**（框架仓 `packages/ui/src/themes/`）。themed example（如「教育主题示例」）不改组件、不写色值，只声明 `data-theme="notion"` 并选好内容与布局。
2. **example 要新主题时走 `fe-ui`「主题 / preset 采纳」流程**：create 页选色 → token 写进 `themes/<name>.css` → 注册 `ThemeVariant` + `THEME_SELECTOR_OPTIONS`。主题是仓库资产，不是示例私产——这保证任意 app 切任意主题都渲染正确。
3. **每个主题 example 的产出 = 内容 + 布局 + 语义映射**，例如：
   - ToB/SaaS 示例（`linear`）：dashboard / 数据表格 / 权限管理页；语义映射如 `success` → 成交、`warning` → 库存预警。
   - 教育示例（`notion`）：课程列表 / 学习进度 / 答题卡；语义映射如 `progress` → 掌握度、`accent` → 成就高亮。
4. **`custom` / Theme Editor 只做实验**，实验结论要「毕业」成正式 variant 才能被 examples 引用。

### examples 仓后续动作（跨仓，待办）

1. `web-showcase` `theme-editor/page.tsx` 的 `THEME_SWATCHES`：删掉已移除的 7 个 preset，`id: ThemeVariant` 类型会随之收敛；中期建议改为从 `@innate/ui` 读 token（导出一份 token 清单），消灭色值第二事实源。
2. 按 4 档建主题化 examples：ToB/SaaS（linear）、教育（notion）、品牌工作台（webshell）、组件基线（default）。
3. 主题 example 的深挖方向对齐调研文档 `02-ui-ux-design-resources.md` 的子主题路径（dashboard → 数据表格 → onboarding → 权限；教育侧 onboarding → 学习进度 → 游戏化激励）。

## 六、验证

- 框架仓内已无任何已删 variant 的引用（`shadcn-zinc` 等全局检索为 0）。
- `ThemeSelector` 菜单 4 项 + custom；localStorage 里的旧值由 `isThemeVariant` 守卫兜底回 `default`。
- 门禁见 PR 检查。
