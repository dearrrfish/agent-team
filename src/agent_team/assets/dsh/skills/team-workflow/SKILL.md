---
name: team-workflow
description: Select and operate the smallest adequate agent-team workflow tier.
---
# Team workflow

## DeepSeek Harness (DSH)

In a DSH session, use the smallest useful scope, clear ownership, bounded work,
and evidence-based handoff as planning guidance. DSH and its presets own
subagent spawning and recovery. `dsh.agentTeams` owns task coordination, and
`dsh-delivery` owns the per-task delivery lifecycle.

To continue an existing Agent Teams run, enable the native Team with `/team on`
and preview its slug with `delivery_import_preview` or `/delivery import-preview`.
Show the unfinished tasks, dependencies, and historical evidence. Ask the user to
run `/delivery import <slug> <sourceVersion>` with the digest in the preview.
Link each imported task that needs managed delivery with `teamTaskId` and prepare
a new plan for approval against the current worktree. The source reports remain
historical evidence.

For read-only discovery tasks managed by `dsh-delivery`, propose a plan with
`"mode": "explore"` (omitting `writeScope` and `checks`) to run the read-only
`explorer` role (`dsh-delivery-explorer`, resolved from `agent-team-explorer`).
Delivery plans that need discovery before implementation can set
`"exploreFirst": true` so `explorer` findings feed into `writer`.

Only when the current host is known to be outside DSH and the current workflow
is managed by Agent Teams CLI, read
[the Agent Teams CLI workflow](references/agent-team-workflow.md).
