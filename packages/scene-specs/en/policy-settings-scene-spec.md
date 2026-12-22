---
id: policy-settings
last_updated: 2026-08-18
personas: [admin, governance]
depends_on_patterns: []
category: settings
intent: configure
demo_route_admin_tanstack: /policy-settings
demo_route_admin_nextjs: /policy-settings
---

# Policy Settings Scene Spec

## Scene Goal

- **Problem it solves:** Centralized configuration of org-level default policies, audit rules, unit preferences, notifications and release toggles.
- **Success criteria:** Users clearly know whom each policy affects, what the currently effective config is, and whether a change is risky.
- **Use when:** rules and toggles affecting the whole organization need centralized management.
- **Avoid when:** preference settings scoped to a single object (handled within the record itself).

## Standard Component Tree

```tsx
<PolicySettingsSceneView>
  <SceneIntro
    title="Policy Settings Sample"
    chips={["Settings", "Policy", "Governance", "Org Default"]}
  />
  <div className="grid xl:grid-cols-[1fr_1fr]">
    <Card>
      <CardHeader>
        <CardTitle>Org-level Policies</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Checkbox + Label list */}
        <Label>
          <Checkbox checked />
          Org-level default units apply to all dashboards and reports
        </Label>
        <Label>
          <Checkbox checked />
          Audit read-only allows change requests and note supplements
        </Label>
        <Label>
          <Checkbox checked />
          Locked historical periods allow export and comparison only
        </Label>
        <Label>
          <Checkbox />
          High-risk approvals auto-escalate to governance admins
        </Label>
      </CardContent>
    </Card>
    <InfoListCard
      title="Currently Effective Config"
      items={[
        { label: "Display Units", value: "tCO2e / MWh" },
        { label: "Lock Period", value: "T+3 after month close" },
        { label: "Default Channel", value: "In-app + email" },
        {
          label: "Default Approval Chain",
          value: "Analyst → Review Manager → Admin",
        },
      ]}
    />
  </div>
</PolicySettingsSceneView>
```

## Page Structure

| Block        | Required    | Notes                                                                                     |
| ------------ | ----------- | ----------------------------------------------------------------------------------------- |
| Header       | Yes         | Config name, scope; first state whom the rules affect                                     |
| Main         | Yes         | Policy groups and config items (`Checkbox` list); carries toggles, rules and value inputs |
| Side Summary | Recommended | Effective-config snapshot (`InfoListCard`); helps confirm before/after differences        |
| Support      | Optional    | Risk hints and change logs; explain the impact scope of high-risk changes                 |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: the org-level policy toggle list, each item explaining its impact scope.
- Secondary information: the right-side effective-config snapshot for before/after comparison.
- Drill-down / details: high-risk toggles expand the impact scope and approval requirements.

## Audit & States

- Draft: a new config not yet published → allow diffing against the currently effective version.
- Risky change: involves permissions, locks or basis changes → must show impact scope and approval requirements.
- Effective: the new config is live → show effective time and version.
- Rollback-able: supports reverting to a historical version → keep rollback notes and dependency checks.

## Key Constraints

- Every policy must state whom it affects; bare toggles are forbidden.
- The effective-config snapshot and the draft coexist; never show only the pending state.
- High-risk changes must trigger confirmation or approval; no silent effect.

## Acceptance Checklist

- [ ] Policy toggle list + effective-config snapshot two-column structure is complete
- [ ] Every policy text explains its impact scope
- [ ] The main config entry has a save / publish action with feedback

## Reference Implementations

| App            | Page                                                         |
| -------------- | ------------------------------------------------------------ |
| admin-tanstack | `examples/admin-tanstack/src/pages/policy-settings/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/policy-settings/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/policy-settings-scene-view.tsx`
