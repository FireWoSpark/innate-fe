# `@innate/ui`

Shared component library for the **innate-fe** monorepo. A single source of truth for shadcn/ui primitives — apps depend on this package, they do not duplicate primitives locally.

> **示例已迁出**：`@innate/ui` 的 live showcase（`examples/web-showcase`）现住在 [innate-fe-examples](https://github.com/qdriven/innate-fe-examples) 仓；下文 `examples/web-showcase` 路径指该仓。

- **Style preset**: `base-vega` (shadcn/ui)
- **Behavior primitive**: [`@base-ui/react`](https://base-ui.com) v1.x — accessible, unstyled, composable
- **Styling**: Tailwind CSS v4 + CSS variables (OKLCH palette in `src/globals.css`)
- **Icons**: `lucide-react` (shadcn convention)
- **Package type**: `private: false` — workspace-internal, not published

---

## Quick start

```bash
# From the monorepo root — installs @innate/ui into every workspace app.
pnpm install

# Live preview of every primitive
pnpm --filter @innate/web-showcase dev   # http://localhost:4003
```

```tsx
// any page component
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
} from "@innate/ui"

export default function Page() {
  return (
    <Card className={cn("max-w-md p-6")}>
      <CardHeader>
        <CardTitle>Hello</CardTitle>
      </CardHeader>
      <CardContent>
        <Button>Get started</Button>
      </CardContent>
    </Card>
  )
}
```

Nearly every primitive (all except `theme-provider`) exports a named `<Slot>Demo` companion in `examples/web-showcase/src/components/blocks/` — open `http://localhost:4003/components/<slug>` to see live variants, sizes, and slot contracts.

---

## Architecture

```
@innate/ui (packages/ui)
├── src/
│   ├── components/ui/<name>.tsx     ← one file per primitive (shadcn convention)
│   ├── hooks/use-mobile.ts          ← `useIsMobile()` hook
│   ├── lib/utils.ts                 ← `cn()` (clsx + tailwind-merge)
│   ├── themes/                      ← CSS presets + ThemeProvider / ThemeSelector
│   ├── globals.css                  ← CSS variables + base layers
│   └── index.ts                     ← barrel — only file apps import
├── components.json                  ← shadcn CLI config (style, aliases, tailwind)
└── README.md
```

Apps consume `@innate/ui` as a workspace dependency and re-use the same primitives. The `Sidebar`, `SidebarProvider`, `useIsMobile()`, and theme tokens are **the same code** across the host shell and plugins (e.g. `examples/admin-tanstack`, `examples/web-showcase`).

---

## Coverage: `@innate/ui` vs `@base-ui/react`

`@innate/ui` is **shadcn/ui-style, not a 1:1 Base UI re-export**. Of Base UI's 37 component primitives, 30 are wrapped. Where shadcn's UX doesn't match Base UI 1.x, we substitute a third-party library and document the swap.

### Wrapped Base UI primitives (36)

accordion · alert-dialog · autocomplete · avatar · badge · breadcrumb · button · checkbox · checkbox-group · collapsible · context-menu · dialog · direction-provider · fieldset · input · menu (→ DropdownMenu) · menubar · navigation-menu · meter · number-field · popover · preview-card (→ HoverCard) · progress · radio-group · scroll-area · select · separator · sheet · sidebar · slider · switch · tabs · toggle · toggle-group · toolbar · tooltip

### Implemented differently (not Base UI primitives)

| shadcn component                    | Built on                                           | Why not Base UI                                |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------------- |
| `Avatar`                            | Radix-style (`<AvatarImage>` + `<AvatarFallback>`) | Base UI's Avatar is a different API            |
| `Drawer`                            | `vaul`                                             | shadcn ships vaul for drawer UX                |
| `InputOTP`                          | `input-otp`                                        | Base UI's `otp-field` has a different shape    |
| `Resizable`                         | `react-resizable-panels` v4                        | Not a Base UI primitive                        |
| `Sonner` / toast                    | `sonner`                                           | shadcn ships sonner for toasts                 |
| `Form`                              | `react-hook-form`                                  | Base UI's `form` is the field context, not RHF |
| `Calendar`                          | `react-day-picker` v10                             | Date picker UX                                 |
| `Chart`                             | `recharts` v3                                      | Visualization                                  |
| `MessageScroller` / `Questionnaire` | `@shadcn/react`                                    | shadcn's chat/AI behavior primitives           |

### Coverage gap（已补齐）

2026-11 对照官方 registry 与 Base UI 原语清单做过两轮覆盖同步（见 [`docs/research/03-shadcn-coverage-and-sync.md`](../../docs/research/03-shadcn-coverage-and-sync.md)）：

- **registry 差量**：`attachment` · `bubble` · `code-block` · `combobox` · `marker` · `message` · `message-scroller` · `native-select` · `questionnaire` · `trace`（Base UI 版 `toast` 与 sonner 撞名不双轨）。
- **Base UI 原语**：`autocomplete` · `checkbox-group` · `fieldset` · `meter` · `number-field` · `toolbar`——registry 无 recipe，手动 wrap `@base-ui/react`（在上方 36 项名单内），已登记 `innate-fe-cli` 的 vendored 名单（`ui:update` 跳过）。

### AI Elements（组合件，`src/components/ai-elements/`）

shadcn 的 AI Elements（base 版）没有独立 registry 源码，是底层原语的组合配方；本包把 22 个元素实现为**组合组件**（`Reasoning` · `Tool` · `Task` · `Plan` · `PromptInput` · `Conversation` · `Terminal` · `TestResults` …），保留 AI SDK Elements 的导出名与 props，渲染在 `trace` / `message` / `bubble` / `code-block` 等原语上。`message` 元素即现有 `components/ui/message.tsx`。经 `src/index.ts` 导出。

### Non-Base UI shadcn additions (no Base UI counterpart)

`aspect-ratio` · `badge` · `breadcrumb` · `card` · `code-block` · `command` · `empty` · `item` · `kbd` · `label` · `marker` · `message` · `native-select` · `pagination` · `sidebar` · `skeleton` · `spinner` · `table` · `textarea` · `trace`

---

## Common tasks

> 所有 add / update / diff 命令都在**仓库根**跑（转 `innate-fe-cli shadcn`：跨平台、自动修 alias、跑 typecheck）。不要在 `packages/ui` 内直接跑 `npx shadcn`。

| Task                               | Command                              |
| ---------------------------------- | ------------------------------------ |
| Add one new primitive              | `pnpm ui:add -- <name>`（仓库根）    |
| Update all installed primitives    | `pnpm ui:update`（仓库根）           |
| See upstream diffs                 | `pnpm ui:diff`（仓库根）             |
| Open shadcn docs for one primitive | `pnpm dlx shadcn@latest docs <name>` |
| Type-check the package             | `pnpm --filter @innate/ui typecheck` |
| Lint                               | `pnpm --filter @innate/ui lint`      |

CLI 细节（flags、vendored 名单、失败处理）见 `innate-fe-cli/src/commands/shadcn.ts` 顶部注释；agent 侧流程见 `fe-ui` 技能。

---

## Constraints apps must respect

### 1. Don't duplicate primitives

Apps in the monorepo **must not** add their own `components/ui/<name>.tsx`. If `@innate/ui` is missing a primitive you need, add it to the package — `pnpm ui:add -- <name>` from the repo root (agent flow: the `fe-ui` skill).

### 2. Align peer-library versions

`@innate/ui` wraps several libraries internally. If your app imports them **directly** (e.g., `recharts`, `react-day-picker`, `react-resizable-panels`, `vaul`, `input-otp`, `react-hook-form`), pin to the same version as `@innate/ui/package.json` or you'll get two installed copies and a runtime/typecheck mismatch.

| Library                  | Version @innate/ui pins | Why it matters                                        |
| ------------------------ | ----------------------- | ----------------------------------------------------- |
| `@base-ui/react`         | `^1.4.1`                | All behavior primitives                               |
| `react-resizable-panels` | `^4.10.0`               | `Group` export renamed in v4 (was `PanelGroup` in v2) |
| `react-day-picker`       | `10.0.2`                | v10 has breaking API changes                          |
| `react-hook-form`        | `^7.90.0`               | `Form` wrapper                                        |
| `recharts`               | `3.10.1`                | `Chart` wrapper                                       |
| `vaul`                   | `^1.1.2`                | `Drawer`                                              |
| `input-otp`              | `1.5.0`                 | `InputOTP`                                            |
| `cmdk`                   | `1.1.1`                 | `Command`                                             |
| `sonner`                 | `^2.0.7`                | `Sonner` (toast)                                      |

### 3. Import the CSS

Apps must import `@innate/ui/globals.css` in their root layout for CSS variables and Tailwind base layers to apply. (Apps that already import `@innate/ui` from a component don't need to do anything extra — the side-effect-free barrel doesn't include the CSS.)

```tsx
// app root / layout component
import "@innate/ui/globals.css"
```

### 4. React 18

`react` and `react-dom` are peer dependencies. `^18.2.0` is required（2026-11-05 从 React 19 降级；@types 用 18.3.x）。

### 5. Use semantic tokens

Style with `bg-primary`, `text-muted-foreground`, `border-ring`, etc. — **not** raw `bg-blue-500`. The tokens are defined in `src/globals.css` and flip automatically via the `ThemeProvider`'s `class` strategy (`<html class="dark">`).

---

## Adding a primitive — short form

```bash
# 1. From the repo root (wraps npx shadcn add, fixes aliases, runs typecheck):
pnpm ui:add -- <name>

# 2. Re-export from src/index.ts
echo 'export * from "./components/ui/<name>"' >> src/index.ts

# 3. Add a demo at examples/web-showcase/src/components/blocks/<name>-demo.tsx
#    + register in examples/web-showcase/src/app/components/routes.ts
#    + import into examples/web-showcase/src/app/components/[slug]/page.tsx

# 4. Run pnpm typecheck at the workspace root, then fe-verify
```

---

## Troubleshooting

| Symptom                                                         | Cause                                                                                                                                     | Fix                                                                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `Property 'X' does not exist on type 'IntrinsicAttributes & …'` | App installed a different major version of a peer lib (`recharts`, `react-day-picker`, `react-resizable-panels`) than `@innate/ui` pinned | Align your app's `package.json` to `@innate/ui/package.json` and re-run `pnpm install` |
| `Group is not a function` at runtime                            | You pinned `react-resizable-panels` to v2.x; `@innate/ui` requires v4                                                                     | Bump to `^4.10.0`                                                                      |
| Component renders unstyled                                      | Missing `globals.css` import                                                                                                              | Add `import "@innate/ui/globals.css"` to the root layout                               |
| `cn is not exported`                                            | App imports from a deep path instead of the barrel                                                                                        | Import from `"@innate/ui"`, not `"@innate/ui/lib/utils"`                               |
| Hydration warning on `<html class="dark">`                      | Missing `suppressHydrationWarning` on `<html>`                                                                                            | Already wired in the showcase; copy the pattern                                        |
| New primitive from `shadcn add` uses different icon library     | shadcn pulls from `lucide` by default; confirm `components.json` has `"iconLibrary": "lucide"`                                            | Yes — confirmed                                                                        |

---

## See also

- `innate-fe-cli/src/commands/shadcn.ts` — add / update / diff 的实现与 flags
- [`src/index.ts`](./src/index.ts) — what's exported
- examples 仓的 `examples/web-showcase/` — live preview of every primitive at `http://localhost:4003`
