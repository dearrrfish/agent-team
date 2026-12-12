---
name: team-status
description: Inspect effective configuration, role routing, model presets, and active runs/worktrees.
---

# Team status

Inspect the effective runtime configuration, target discovery, role routing matrix,
model preset resolutions, active workflow runs, and managed git worktrees.

## DeepSeek Harness (DSH)

For DSH session status, use `team_task_list` and `team_task_get` for current
tasks, ownership, and blockers. Use `list_agents` for the agent tree and inspect
the current `subagent` schema for selectable presets. Report which information
the current session provides.

For an explicit request to inspect the separate Agent Teams CLI, see
[the Agent Teams CLI workflow](references/agent-team-workflow.md).
