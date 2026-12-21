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

| Role | Tool | Preset ID | Tools | Work |
| --- | --- | --- | --- | --- |
| Explorer | `subagent_explorer` | `agent-team-explorer` | Read, search, web (no shell) | Read-only discovery |
| Design agent | `subagent_design_agent` | `agent-team-design-agent` | Read, search, web (no shell) | Read-only design or requirements audit |
| Implementer | `subagent_implementer` | `agent-team-implementer` | Read, search, write, shell, jobs | Bounded code and verification |
| Ops | `subagent_ops` | `agent-team-ops` | Read, search, write, shell, jobs, web | Bounded packaging, Nix, CI, daemon, and runtime diagnostics |
| Reviewer | `subagent_reviewer` | `agent-team-reviewer` | Read, search (no shell) | Independent read-only review |

### Context discipline & delegation boundaries

Keep the coordinator context lean. Keep only trivial 1–2 file reads/edits or final
integration checks local. Delegate multi-file implementation, iterative compile/test
debugging, verbose log inspection, and shell-based runtime, Nix, or daemon
investigation to `implementer` or `ops`—never to shell-less `explorer` or
`reviewer`. Give workers bounded file/step targets and ask for concise evidence-backed
reports. Do not pile new phases onto an already long worker via `send_message`; spawn
a fresh child with a short handoff summary instead. Compact or start a fresh
coordinator session between major phases, and run `/compact` before long user
waits when context is already large so cache-TTL expiry does not re-bill a huge
prompt.

### Async completion & waiting

DSH delivers child completion notices asynchronously. **By default, end the current
turn after launching background workers** (when no independent local work remains)
instead of calling `wait_agent` or polling `list_agents`. Only call `wait_agent` when
explicitly instructed to wait in-turn, and pass a long timeout (for example,
`timeout_ms: 300000`–`600000`) instead of 30–60s polling loops.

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
