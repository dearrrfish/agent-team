---
name: team-coordinate
description: Coordinate bounded native subagents and integrate evidence-backed results.
---

# Team coordination

## DeepSeek Harness (DSH)

Use the matching role tool to start children. Use the native Team board for shared tasks
when the Team tools are available. Otherwise, keep scope and evidence in the
delegation prompt and child result.
Use `team_task_create` to record the goal, acceptance evidence, and dependency
IDs in `blocked_by`. Give each writer disjoint workspace-relative paths in
`write_scopes` and use an empty scope for read-only work. Scope warnings are
advisory. Sequence overlapping writers through dependencies.

| Role | Tool | Preset ID | Work |
| --- | --- | --- | --- |
| Explorer | `subagent_explorer` | `agent-team-explorer` | Read-only discovery |
| Design agent | `subagent_design_agent` | `agent-team-design-agent` | Read-only design or requirements audit |
| Implementer | `subagent_implementer` | `agent-team-implementer` | Bounded code and verification |
| Ops | `subagent_ops` | `agent-team-ops` | Bounded packaging, CI, and operations |
| Reviewer | `subagent_reviewer` | `agent-team-reviewer` | Independent read-only review |

Give each child a short `description` and a unique `name`. Include the task ID,
scope, checks, and expected evidence in its `prompt`. The role tool selects the
worker preset and applies the current Agent Teams route for that role when set.
If the role tool is unavailable, use `subagent` with the matching `agent_preset`
when its enum offers that ID. Native `subagent` also supports authorized
per-call model selection for roles without an Agent Teams route. If it directs
you to a role tool, use that tool. If neither path offers the preset, keep the
task local or delegate to a generic child only when prompt-level boundaries
suffice. Rely on worker tool restrictions only after selecting its preset.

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
Creating or assigning a task leaves starting agents to the delegation tools
and messaging them to `send_message`. The coordinator reviews the diff and runs relevant checks
before integrating changes.

Only when the current host is known to be outside DSH and the current workflow
is managed by Agent Teams CLI, read
[the Agent Teams CLI workflow](references/agent-team-workflow.md).
