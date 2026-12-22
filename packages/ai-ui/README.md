# @innate/ai-ui

AI 工作台的 L2 组合件：外框、图标栏、工具面板、输入框、起手页。和 `admin-composites`（管理页形状）并列的另一族 L2。

- **纯界面**：不带路由、运行时和数据。跳转、开关、发送都经回调交给调用方
- **建立在 L1 之上**：用的是 `@innate/ui` 的 AI Elements（`PromptInput`、`Conversation`、`Message`、`Persona`、`Artifact`）
- **只用语义 token**：颜色全部落在 D0 的 token 上（Agent 身份色是 `--agent-*`，角色阴影是 `--shadow-dock / panel / composer`）
- **私有包**：workspace 内部使用，不发布

## 导出

| 入口                            | 组件 / Hook                      | 用途                                                        |
| ------------------------------- | -------------------------------- | ----------------------------------------------------------- |
| `@innate/ai-ui`                 | 全部导出                         | —                                                           |
| `@innate/ai-ui/dock`            | `Dock`、`DockItem`               | 竖排图标栏；`as="nav"` 是导航，`as="aside"` 是工具栏        |
| `@innate/ai-ui/tool-panel`      | `ToolPanel`                      | 内容区与右栏之间的可选面板：头部 + 可滚动主体 + 展开 / 关闭 |
| `@innate/ai-ui/workspace-frame` | `WorkspaceFrame`                 | 工作台外框：画布 + 左栏 + 内容区 + 可选面板 + 右栏          |
| `@innate/ai-ui/composer`        | `Composer`、`ComposerAction`     | 输入框：包 `PromptInput`，补发送对象、模型选择、附加块      |
| `@innate/ai-ui/prompt-launcher` | `PromptLauncher`、`PromptLink`   | 空会话时的起手页：主张 + 提示卡 + 快捷入口                  |
| `@innate/ai-ui/agent-picker`    | `AgentPicker`                    | 选执行目标：原生下拉                                        |
| `@innate/ai-ui/status-badge`    | `StatusBadge`、`statusToneClass` | 带语义色的状态徽章；色调类名可单独用于图标片、状态点        |
| `@innate/ai-ui/work-brief`      | `WorkBrief`                      | 开工前的澄清卡：一个问题 + 几个可直接点的回答               |
| `@innate/ai-ui/module-page`     | `ModuleHeader`、`ModulePage`     | 单面板的视图页：页头 + 可滚动内容区                         |
| `@innate/ai-ui/use-escape`      | `useEscape`                      | Esc 关闭；已被弹层处理过的 Esc 不接                         |
| `@innate/ai-ui/metadata.json`   | 机读元数据                       | codegen 输入，`generate:llms` 读它                          |
| `@innate/ai-ui/docs/llms.txt`   | LLM 索引                         | 生成物，勿手改                                              |

## 用法

```tsx
import {
  Dock,
  Composer,
  ToolPanel,
  WorkspaceFrame,
  useEscape,
} from "@innate/ai-ui"
import { Toaster, TooltipProvider } from "@innate/ui"

useEscape(tool !== null, () => setTool(null))

return (
  <TooltipProvider>
    <WorkspaceFrame
      left={<Dock label="导航" tooltipSide="right" items={navItems} />}
      panel={tool ? <ToolPanel title={tool.title} onClose={close}>{body}</ToolPanel> : null}
      right={<Dock as="aside" label="工具" tooltipSide="left" items={toolItems} />}
    >
      {children}
    </WorkspaceFrame>
    <Toaster />
  </TooltipProvider>
)

<Composer
  onSubmit={({ text }) => void send(text)}
  status={sending ? "submitted" : "ready"}
  placeholder="帮我安排一件工作："
  target="发送给 Mira Bot"
  models={models}
  model={model}
  onModelChange={setModel}
/>
```

整页参考实现在 [innate-fe-examples](https://github.com/qdriven/innate-fe-examples) 仓的 `examples/mira-workspace`：独立预览 `pnpm --filter @innate/domain-mira-workspace dev:standalone`（:4024）。

## 约定

- **组件保持纯界面**。以后要做生成式 UI，从「受控」起步：组件只渲染传入的结构，动作全部回调，不在组件里解释 schema 或调模型
- **不带断点**。`WorkspaceFrame` 只管布局，小屏怎么收由调用方通过 `className` 决定（例如右栏 `hidden md:flex`）
- **可访问名称是契约**。图标栏的 `label` 是 `aria-label`，也决定激活态用 `aria-current`（nav）还是 `aria-pressed`（aside）；`Composer` 的输入框用 placeholder 或 `textareaLabel` 作可访问名称
- **依赖单向**：`@innate/ai-ui` → `@innate/ui`。不得 import app / domain 的路由、环境变量或业务服务

## 命令

```bash
pnpm --filter @innate/ai-ui typecheck   # tsc --noEmit
pnpm --filter @innate/ai-ui test        # vitest run
pnpm --filter @innate/ai-ui lint        # oxlint
pnpm --filter @innate/ai-ui generate:llms   # 改了 src/metadata.json 之后重生成 docs/llms.txt
```

根 `pnpm test` 的白名单里已经包含本包。

## 加一个组合件

1. 在 `src/<kebab-case>.tsx` 里实现，`export function` 具名导出，带中文注释说明职责与边界
2. 在 `src/index.ts` 补一行 `export *`
3. 在 `src/metadata.json` 的 `components[]` 登记（id / name / intent / description / dataSlots）
4. 在 `package.json` 的 `exports` 里按文件加子路径
5. 写测试 `src/<name>.test.tsx`，然后跑上面四条命令

## 相关

- L1 与分层规则：[packages/ui/README.md](../ui/README.md)
- 管理面 L2：`packages/admin-composites`
- 技能入口：`skills/fe-overview`（约束）、`skills/fe-page/references/usage.md`（查法）
