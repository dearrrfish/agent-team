---
name: team-review
description: Run an independent read-only review with stable findings and a verdict.
---
# Team review

Focus on correctness, functionality, regressions, and security risks.

## DeepSeek Harness (DSH)

Identify DSH from the current session's runtime context even when Team tools are
hidden. The skill's installation path, available CLIs, and `agent-team status`
do not identify the host.

Use this skill as review guidance. Check the supplied scope against its baseline
and evidence. Return actionable findings with `file:line` references, impact,
and a verdict. Reuse the review context that DSH or its preset supplies.

When coordinating an independent review, use `team-coordinate` to start a
reviewer with `agent-team-reviewer` when available. Give review tasks an empty
write scope. The reviewer uses the native Team task ID to follow the shared
board lifecycle in `team-coordinate`. Include findings and the verdict in
the result the coordinator receives through DSH's completion notice. The
coordinator integrates the findings and verifies closure.

Only when the current host is known to be outside DSH and the current workflow
is managed by Agent Teams CLI, read
[the Agent Teams CLI workflow](references/agent-team-workflow.md).
