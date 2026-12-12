---
name: team-plan
description: Convert approved requirements into a decision-complete implementation plan.
---


# Team planning

Map each functional and non-functional requirement ID to implementation changes,
acceptance evidence, and exact verification. Specify interfaces, ownership of
files and shared resources, dependencies, failure behavior, migration or
rollback,
documentation, and assumptions requiring evidence. Resolve routine engineering
choices within existing authorization; ask the user only about material product,
scope, or risk decisions not already settled.

In DeepSeek Harness (DSH), record shared work and dependencies with
`team_task_create`. Give writers disjoint workspace-relative `write_scopes`
and ready-to-check acceptance criteria. Use an empty scope for read-only
discovery. Set `blocked_by` on implementation tasks that need its findings.
Use `team-coordinate` to select workers and start them through native delegation.

Only when the current host is known to be outside DSH and the current workflow
is managed by Agent Teams CLI, read
[the Agent Teams CLI workflow](references/agent-team-workflow.md).
