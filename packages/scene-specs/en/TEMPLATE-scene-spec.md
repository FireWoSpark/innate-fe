---
id: <scene-id>
last_updated: YYYY-MM-DD
personas: [<role1>, <role2>]
depends_on_patterns:
  - pattern-<name>
category: <dashboard|list|detail|wizard|approval|integration|settings>
intent: <monitor|act|decide|govern|integrate|configure>
demo_route_admin_tanstack: </route>
demo_route_admin_nextjs: </dashboard/...>
---

# <Scene Name> Scene Spec

## Scene Goal

- **Problem it solves:**
- **Success criteria:** (observable, verifiable)
- **Use when:**
- **Avoid when:**

## Standard Component Tree

```tsx
<ScenePage>
  <SceneIntro />
  {/* optional blocks */}
  <SceneMain />
  <SceneAside />
  <SceneFooter />
</ScenePage>
```

## Page Structure

| Block        | Required    | Notes                                      |
| ------------ | ----------- | ------------------------------------------ |
| `SceneIntro` | Recommended | Scene title, description and pattern chips |
| …            |             |                                            |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative:
- Secondary information:
- Drill-down / details:

## Audit & States

- Permission / read-only / locked policy (if applicable)
- Must cover: `loading`, `empty`, `error`; as needed `partial`, `audit`, `locked`
- `loading` must use skeletons that **map the real layout** (header / card grid /
  table rows as separate blocks — never a single `bg-muted` slab); numerals use
  `tabular-nums` to avoid layout jitter

## Motion & Interaction

- **Entrance**: first screen uses `animate-fade-in-up`; card groups stagger
  (`animation-delay` in 60ms steps); never exceed `--duration-slow` for a full
  page fade
- **Transitions**: state switches (tabs, filters, time ranges) use
  `transition-*` with `duration-base ease-out-soft`; hover lift is
  `hover:shadow-sm` (elevation token) — never scale the card
- **Micro-interactions**: table rows `hover:bg-muted/50` (provided by
  `TableRow` by default); prefer tweened numeric changes (count-up), fallback
  to instant swap + one-shot highlight
- **Timing**: hover ≤ `--duration-fast`; open/close ≤ `--duration-base`;
  entrance ≤ `--duration-slow`
- **Accessibility**: every effect must be disabled under
  `prefers-reduced-motion` (tokens.css provides the global kill switch;
  components must not hardcode durations that bypass tokens)

## Key Constraints

- (Forbidden patterns, hierarchy rules, do not duplicate data)

## Acceptance Checklist

- [ ] Sits in the unified page shell (`SpecPageShell` / `PageContainer` / `dashboard/layout`)
- [ ] Spacing uses `gap-*`, not `space-x-*` / `space-y-*`
- [ ] Follows tokens like `--content-max-width`, `--spacing-section`
- [ ] First-screen structure maps to the component tree
- [ ] Primary actions give clear feedback (toast / state change)
- [ ] Loading skeleton maps the real layout, not a single slab
- [ ] Content enters with `animate-fade-in-up`; all durations go through `--duration-*` tokens
- [ ] Hover/transitions use `duration-base ease-out-soft`; elevation uses `shadow-*` tokens

## Reference Implementations

| App            | Page                                                 |
| -------------- | ---------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/<scene>/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/<scene>/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/<name>-scene-view.tsx`
