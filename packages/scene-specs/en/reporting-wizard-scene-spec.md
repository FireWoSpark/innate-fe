---
id: reporting-wizard
last_updated: 2026-11-15
personas: [analyst]
depends_on_patterns:
  - pattern-wizard-stepper
category: wizard
intent: act
demo_route_admin_tanstack: /reporting-wizard
demo_route_admin_nextjs: /reporting-wizard
---

# Reporting Wizard Scene Spec

## Scene Goal

- **Problem it solves:** Multi-step reporting, modeling initialization, complex configuration and pre-submit validation flows.
- **Success criteria:** At any step the user knows where they are, what to do next and how good the current input is.
- **Use when:** the task must be completed in a fixed order across multiple steps.
- **Avoid when:** a single form suffices (use a plain Card form) or batch records need browsing (use workspace-list).

## Standard Component Tree

```tsx
<ReportingWizardSceneView>
  <SceneIntro
    title="Reporting Wizard Sample"
    chips={["Wizard", "Validation", "Preview", "Submit"]}
  />
  <Card>
    <CardHeader>
      <CardTitle>Step Navigation</CardTitle>
    </CardHeader>
    <CardContent>
      {/* Clickable step sequence: ChevronRight arrows show flow direction,
          the active step uses the default variant; clicking any step switches freely:
          1.Choose scope → 2.Configure basis → 3.Fill data → 4.Preview → 5.Submit */}
    </CardContent>
  </Card>
  <div className="grid xl:grid-cols-[1.2fr_0.8fr]">
    <Card>
      <CardHeader>
        <CardTitle>Current Step: {step.title}</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Per-step body: structured form / preview table, replaced on step switch */}
        {/* Footer Actions: Save draft + Previous + Next (Submit on the last step) */}
      </CardContent>
    </Card>
    <InfoListCard
      title={step.checkTitle}
      description="Fixed on the right; validation results, missing items and suggested actions (switch with the step)."
      items={[
        { label: "Missing Fields", value: "2" },
        { label: "Abnormal Basis", value: "1 to confirm" },
        { label: "ETA", value: "in 8 minutes" },
        { label: "Approval Path", value: "Analyst → Review Manager" },
      ]}
    />
  </div>
</ReportingWizardSceneView>
```

## Page Structure

| Block          | Required    | Notes                                                                           |
| -------------- | ----------- | ------------------------------------------------------------------------------- |
| Stepper        | Yes         | Step navigation; shows progress and allows going back to completed steps        |
| Main Form      | Yes         | Current-step form; focuses on the current task, no jumping between areas        |
| Side Summary   | Recommended | Validation results / risk hints; real-time feedback on input quality            |
| Footer Actions | Yes         | Save draft, previous, next, submit; unified flow action entry                   |
| Result         | Optional    | Summary confirmation page; final confirmation and risk disclosure before submit |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: step navigation + current-step form; the task path is visible at a glance.
- Secondary information: the right-side pre-submit check reports missing items and abnormal basis in real time.
- Drill-down / details: validation failures can jump-locate to the corresponding input.

## Audit & States

- Draft: not all steps completed → allow saving a draft and record the last edited time.
- Validation failed: fields, steps or cross-table relations violate rules → focus the error and support jump-locating.
- Conflict notice: another user modified the same object or the template updated → show the diff and require confirmation.
- Submitted: the flow moved to the next node → show a result summary and next actions.

## Key Constraints

- The current-step form only carries that step's fields; cramming all steps into one screen is forbidden.
- Validation results must link to concrete fields/steps; vague "N errors" summaries are forbidden.
- Primary actions (save draft, next) have fixed positions and do not scroll away.

## Acceptance Checklist

- [ ] Step navigation covers the whole flow (5-step sample)
- [ ] The current step and the side validation panel are shown side by side
- [ ] Primary actions (save draft / next) give clear feedback

## Reference Implementations

| App            | Page                                                          |
| -------------- | ------------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/reporting-wizard/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/reporting-wizard/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/reporting-wizard-scene-view.tsx`
