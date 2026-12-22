# Skill Authoring Template

Copy this into `<skill-name>/SKILL.md` and replace placeholders.

````md
---
name: <kebab-case-skill-name>
description: <what this skill does + when to use it, with trigger terms>
disable-model-invocation: true
---

# <Skill title>

## When to use

- <trigger 1>
- <trigger 2>
- <trigger 3>

## Inputs required

```text
<input-name-1>:
<input-name-2>:
<input-name-3>:
```
````

## Workflow

1. <step 1>
2. <step 2>
3. <step 3>
4. <step 4>

## Output contract

- <artifact 1>
- <artifact 2>
- <artifact 3>

## Guardrails

- <must avoid 1>
- <must avoid 2>
- <must avoid 3>

## Definition of done

- [ ] <verification 1>
- [ ] <verification 2>
- [ ] <verification 3>

```

## Quality gate before merge

- Name is unique and scope is narrow.
- Description contains both WHAT and WHEN.
- Workflow is executable (not conceptual prose).
- DoD includes at least one command-based validation.
- References point to canonical docs in this repo.
```
