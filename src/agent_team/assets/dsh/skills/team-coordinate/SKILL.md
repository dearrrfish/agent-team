---
name: team-coordinate
description: Coordinate bounded native subagents and integrate evidence-backed results.
---

# Team coordination

## DeepSeek Harness (DSH)

Use `subagent` to start children. Use the native Team board for shared tasks
when the Team tools are available. Otherwise, keep scope and evidence in the
delegation prompt and child result.
Use `team_task_create` to record the goal, acceptance evidence, and dependency
IDs in `blocked_by`. Give each writer disjoint workspace-relative paths in
`write_scopes` and use an empty scope for read-only work. Scope warnings are
advisory. Sequence overlapping writers through dependencies.

Set `agent_preset` on `subagent` when its enum offers the matching worker ID.

| Role | Preset ID | Work |
| --- | --- | --- |
| Explorer | `agent-team-explorer` | Read-only discovery |
| Design agent | `agent-team-design-agent` | Read-only design or requirements audit |
| Implementer | `agent-team-implementer` | Bounded code and verification |
| Ops | `agent-team-ops` | Bounded packaging, CI, and operations |
| Reviewer | `agent-team-reviewer` | Independent read-only review |

Give each child a unique `name` and include the task ID, scope, checks, and
expected evidence in its `prompt`. If the preset field or ID is unavailable,
either keep the task local or, when the current tool permits it and the work
can rely on prompt-level boundaries, spawn a generic child with the role and
constraints in its prompt. Only rely on the worker preset's tool restrictions
when it was selected successfully.

The coordinator uses `team_task_list` to find ready entries. The child uses
`team_task_get` on the same board. If the task is ready and unowned, the child
claims it with `team_task_update` using `action: claim`, `task_id`, and the
current `expected_revision`. The root can also assign an existing child with
`action: reassign` and its native agent name. That puts the task in progress
and the owner can begin work. After verification, the owner gets the current
revision and updates with `action: complete`. DSH sends the child result and
evidence to the coordinator in its completion notice. On a revision conflict,
reread the task before retrying. If the child lacks the update tool, the
coordinator can own and update the task using the child's reported evidence.
Creating or assigning a task leaves starting and messaging agents to `subagent`
and `send_message`. The coordinator reviews the diff and runs relevant checks
before integrating changes.

Only when the current host is known to be outside DSH and the current workflow
is managed by Agent Teams CLI, read
[the Agent Teams CLI workflow](references/agent-team-workflow.md).
