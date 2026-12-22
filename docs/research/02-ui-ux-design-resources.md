# 国内外 Top 10 UI/UX 设计资源网站（ToB/SaaS + 教育类）

> 对应 issue #58 第 3 项。调研时间 2026-11（个别站点拒抓或未找到官方页面的标注「未核实」）。
> 背景：innate-fe 是 ToB/SaaS 前端 monorepo（shadcn/ui + Tailwind + design token 分层），需为 agent 辅助 UI/UX 设计积累资源库。重点主题：**ToB/SaaS 设计**、**教育类设计**。

## 一、Top 10 总表

| #   | 名称                 | 来源 | 链接                                                     | 定位                 | 免费/付费          | 为什么值得收录                                                       | 主题标签                       |
| --- | -------------------- | ---- | -------------------------------------------------------- | -------------------- | ------------------ | -------------------------------------------------------------------- | ------------------------------ |
| 1   | Dribbble             | 国外 | [dribbble.com](https://dribbble.com)                     | 灵感库               | 免费浏览，Pro 付费 | 「SaaS Dashboard」等标签下海量概念稿，快速发散视觉方向               | ToB/SaaS、dashboard、灵感      |
| 2   | Mobbin               | 国外 | [mobbin.com](https://mobbin.com)                         | 灵感库（真实产品）   | 免费额度 + 订阅    | 真实上线产品的整屏与用户流程，可按屏幕类型（onboarding、表格等）检索 | ToB/SaaS、教育、onboarding     |
| 3   | 站酷 ZCOOL           | 国内 | [zcool.com.cn](https://www.zcool.com.cn)                 | 灵感库 / 社区        | 免费为主           | 国内最大设计师社区，中文 ToB 中后台、教育产品案例与改版复盘集中地    | ToB/SaaS、教育、国内案例       |
| 4   | Ant Design           | 国内 | [ant.design](https://ant.design)                         | 设计系统 + 组件库    | 开源免费           | 国内企业级中后台事实标准，表格/表单/详情页模式文档最全               | ToB/SaaS、dashboard、token     |
| 5   | Material Design 3    | 国外 | [m3.material.io](https://m3.material.io)                 | 设计系统与规范       | 免费               | design token 三层模型（ref / sys / comp）+ 主题上下文的教科书        | design token、主题、规范       |
| 6   | IBM Carbon           | 国外 | [carbondesignsystem.com](https://carbondesignsystem.com) | 设计系统（数据密集） | 开源免费           | 面向企业数据密集界面，token/主题、数据表格与图表规范成熟             | ToB/SaaS、dashboard、图表      |
| 7   | shadcn/ui            | 国外 | [ui.shadcn.com](https://ui.shadcn.com)                   | 组件与模式库         | 免费开源           | 与 `packages/ui` 技术底座一致，组件与 token 组织方式可直接对照       | 组件库、design token、Tailwind |
| 8   | Nielsen Norman Group | 国外 | [nngroup.com](https://www.nngroup.com)                   | 文章 / 用研          | 文章免费，课程付费 | UX 方法论与用研金标准（启发式、心智模型、旅程地图）                  | 用户研究、可用性、ToB 工作流   |
| 9   | 优设网 UISDC         | 国内 | [uisdc.com](https://www.uisdc.com)                       | 文章 / 资源导航      | 免费为主           | 中文设计文章与资源导航总入口，发现国内新资源的元资源                 | 教程、国内资源                 |
| 10  | Lucide               | 国外 | [lucide.dev](https://lucide.dev)                         | 图标                 | 免费开源（ISC）    | 约 2000 个线性图标，shadcn/ui 默认图标系，正是本仓图标来源           | 图标、组件库                   |

补充：国内设计系统双雄 **Arco Design**（[arco.design](https://arco.design)，字节）与 **TDesign**（[tdesign.tencent.com](https://tdesign.tencent.com)，腾讯，Token 全量变量 + 多端覆盖）未进主表但强烈建议收录；数据可视化首推 **FT Visual Vocabulary**（见下）。

## 二、按类别分组

### 1. 灵感库

- **Dribbble**（国外）——概念稿发散，搜 `saas dashboard`、`edtech`、`admin panel` 标签。偏视觉，需自行判断可实现性。
- **Mobbin**（国外）——真实产品整屏 + 用户流程，可按「屏幕类型」和行业检索，ToB 模式对照的第一手来源。
- **站酷 ZCOOL**（国内）——中文原创案例、改版复盘；找国内教育产品 / 中后台案例优先。姊妹站：[花瓣网](https://huaban.com)（灵感采集板）。
- 补充：[SaaSFrame](https://www.saasframe.io)（SaaS 专项 UI 截图库；官网拒抓 403，存在性经搜索证实，定价未核实）、[Refero](https://refero.design)（真实 web app 流程，未核实）、[Page Flows](https://pageflows.com)（流程录屏，未核实）。

### 2. 设计系统与规范

- **Ant Design**（国内）——企业级中后台事实标准；生态含 Ant Design Pro / Pro Components / AntV Charts。
- **Material Design 3**（国外）——token 体系（`md.ref.*` / `md.sys.*` / `md.comp.*`）与深浅色主题机制的规范范本。
- **IBM Carbon**（国外）——数据密集型 ToB；多主题 token map、数据表格 / 图表指南。
- 补充：**Arco Design**（国内，含 DesignLab / Palette / IconBox 工具链）、**TDesign**（国内）、**Atlassian Design System**（[atlassian.design](https://atlassian.design)，token 命名 + 主题版本化，ToB 复杂工作流 / 导航模式极佳）。

### 3. 组件与模式库

- **shadcn/ui**（国外）——与 `packages/ui` 同底座，组件 copy-in 模式、CVA 变体、语义 token 用法直接对照 L1 层规范。
- 补充：**Ant Design Pro Components**（国内，ProTable / ProForm 等 ToB 高阶模式）、SaaSFrame / Refero（按 dashboard、pricing、login、modal 等页面类型归档）。

### 4. 文章与课程

- **NN/g**（国外）——用研与可用性方法论；免费文章库 + 付费课程 / 认证。
- **优设网 UISDC**（国内）——中文文章教程 + 资源导航。
- 补充：[Interaction Design Foundation](https://www.interaction-design.org)（订阅制，免费开放 UX 文献库）、[人人都是产品经理](https://www.woshipm.com)（国内 ToB / 教育产品改版复盘案例库）、Smashing Magazine / UX Collective（实操长文）。

### 5. 图标与其他资产

- **Lucide**（国外）——本仓图标事实来源（`data-icon` 约定同源）；ISC 协议可商用。
- 补充：[Iconify](https://iconify.github.io/iconify/)（统一 API 聚合 200+ 图标集）、[Phosphor Icons](https://phosphoricons.com)（6 种描边权重）。
- **数据可视化资产**：[FT Visual Vocabulary](https://github.com/Financial-Times/chart-doctor)（MIT）按「相关性 / 分布 / 流向 / 时序 / 偏差 / 排名」分类选图表；[Observable](https://observablehq.com) 提供 Plot / D3 / Vega-Lite 可 fork 的图表与看板模板。

## 三、深挖路径

### A. ToB/SaaS 设计

1. **Ant Design + Pro / AntV**——中后台页面模板（工作台、列表页、详情页、结果页）、ProComponents 模式、图表选型。
2. **Atlassian Design System**——复杂导航（侧栏 + 顶栏 + 面包屑）、empty state、宏任务工作流、token 主题版本化。
3. **IBM Carbon**——数据表格、数据可视化指南、多主题 token。
4. **SaaSFrame / Refero / Mobbin**——按页面类型逐个击破：dashboard、onboarding、pricing 页、登录/注册、settings、权限管理、empty state。
5. **FT Visual Vocabulary + Observable**——dashboard 图表语言（指标卡 / 趋势 / 占比 / 排名怎么选图）。

**子主题推进顺序**：`dashboard`（指标卡布局、图表密度）→ `数据表格`（排序、筛选、批量操作、行内编辑）→ `onboarding`（空状态 → 首个成功时刻）→ `pricing / 套餐页` → `权限 / 多租户` → `settings / 信息架构`。每个子主题在 Mobbin/Refero 找真实截图、在 Ant/Carbon/Atlassian 找规范依据、在 NN/g 找方法论。

### B. 教育类设计

1. **Duolingo Design Blog**（[blog.duolingo.com](https://blog.duolingo.com)）——已核实有设计向长文：核心 tab 视觉刷新（设计系统分级、四种视觉方向对比测试）、Friend Streak 原型方法论（「dumbest version」原型）、server-driven UI。深挖点：游戏化激励、学习漏斗、跨端一致性。
2. **Khan Academy Blog**（[khanacademy.org/blog](https://www.khanacademy.org/blog)）——已核实有「Rebuilding Graphs for Accessibility」（可访问性 + 交互图表）、「skills to proficient」掌握度测量等文。深挖点：学习进度可视化、可访问性、掌握度模型。
3. **Coursera 文章 / 产品案例**（[coursera.org/articles](https://www.coursera.org/articles)）——偏职业科普；建议当**产品拆解对象**（选课流程、课程页、学习面板），配套 Medium / UX Collective 上的 edtech case study。
4. **人人都是产品经理**（[woshipm.com](https://www.woshipm.com)）——国内深挖入口：站内搜「在线教育」「教育硬件」「学习激励」改版复盘（具体篇目未核实，需站内检索）。
5. **教育 SaaS / LMS**——Instructure 开源的 [instructure-ui](https://github.com/instructure/instructure-ui)（Canvas LMS，活跃度未核实）；ClassDojo / Schoology 等多角色产品拆解（Mobbin 按 Education 分类检索）。

**子主题推进顺序**：`onboarding / 首次激活` → `课程浏览与选课`（信息密度、筛选）→ `学习进度可视化`（掌握度、打卡、成就）→ `游戏化激励`（streak、徽章、积分——Duolingo 是金矿）→ `多角色`（学生 / 教师 / 家长 / 管理员，与 ToB 权限主题交叉）→ `可访问性`。教育 × ToB 的交叉地带（教育管理后台、题库系统、排课 dashboard）建议单列标签 `edtech-saas`。

## 四、结论：资源库的组织维度建议

按「**三维主键 + 元数据**」组织（可仿照 `plugins.registry.yaml` 做一份 `design-resources.yaml` 事实源，文档站按目录自动生成索引）：

1. **分类维度（一级）**：灵感库 / 设计系统与规范 / 组件与模式库 / 文章与课程 / 图标与其他资产 /（数据可视化与用研视场景并入或单列）。
2. **主题标签体系（二级，可多标签）**：
   - 领域：`tob-saas`、`edtech`、`edtech-saas`（交叉）
   - 模式：`dashboard`、`data-table`、`onboarding`、`pricing`、`settings`、`empty-state`、`auth`、`permission`
   - 技术资产：`design-token`、`component`、`icon`、`chart`
   - 方法：`user-research`、`usability`、`gamification`、`a11y`
3. **辅助元数据**：来源（国内/国外）、免费/付费、链接、一句话定位、技术栈匹配度、核实状态与日期。

落地节奏：先收 Top 10 + 深挖 10 条形成 v1 清单；之后每个 UI 任务（`fe-ui` / `fe-feature`）收口时把用到的参考顺手回填标签，让资源库随任务生长。
