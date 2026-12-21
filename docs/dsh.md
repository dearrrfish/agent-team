# DeepSeek Harness integration

Agent Teams supplies role presets and skills for DeepSeek Harness (DSH) 0.3.x
with a declared minimum of `0.3.0-alpha.1`. The routing feasibility study used
`0.3.0-alpha.1`; role context management was tested on `0.3.0-rc.1` and should
not be assumed verified on alpha. Use the native Team board to track shared work
and native subagents to execute it. The lead assigns clear ownership, checks
worker evidence, and integrates the result.

## Detect the current host

`agent-team status --format json` reports `host` and `host_source` separately
from the CLI's `active_target`. A DSH shell supplies `DSH_SHELL=1` and a
nonempty `DSH_SESSION_ID`. Partial DSH markers report an unknown host. The
report does not include the session ID. Client installation paths and
`--target` do not change the host result.

`agent-team dispatch` rejects execution in a detected DSH session before it
loads a run or starts a runner; `--dry-run` still previews an explicit CLI
run. The shell markers protect against accidental dispatch and can be
inherited by nested shells. Native DSH delegation belongs to the host.

## Upgrade from the former compatibility mode

The `[compatibility]` section, including `dsh = true`, is no longer accepted.
Remove that obsolete section from each affected user or project `team.toml`,
then validate and reinstall the native clients you use. Install the DSH bundle
separately as described below. Client skills now live in client-owned paths;
previously managed skills under `.agents/skills/` are reported as stale and
retained. Inspect ownership and contents before manually removing old copies:
other clients or projects may still use them. A stale copy can override a DSH
bundle skill. Preserve any local edits before cleanup.

## Deploy role presets

Install the bundled presets and skills into a DSH profile. After upgrading
`agent-team`, use `update` to apply the bundle from the current CLI.

```bash
agent-team dsh install --profile web
agent-team dsh update --profile web
```

Both commands use `DSH_PROFILE` when `--profile` is omitted and fall back to
`web`. They require the `dsh` CLI on `PATH` and use its profile package manager
to install or replace `@local/agent-team-dsh-presets`. Source snapshots live
under `~/.agent-team/dsh/bundles/`. Retain snapshots while a profile refers to
them. For Desktop, initialize and quit the app before running the command
with `--profile desktop`, then reopen it.

Use a profile with native Team and subagent tools, then start a fresh session.
The bundle makes shared skills such as `team-coordinate` available in Standard
where the `skill` tool is mounted. A same-name project or user skill can take
precedence. Codex, Claude Code, Pi, and all user-scope client installs write to
client-owned skill directories, so they do not shadow the DSH bundle via
`~/.agents/skills/`; only project-scoped Antigravity still writes skills to
`.agents/skills/`. Use the bundle's `agent-team-coordinator` preset when you
want supported worker preset selection. Standard uses its ordinary delegation
tool, which omits `agent_preset` by default. To generate a standalone bundle for
manual installation, use `agent-team dsh scaffold --output ./dsh-role-presets`
and follow the generated `README.md`.

## Set a worker's startup model

Install or update the bundle in each profile you use. For the native DSH
backend in dsh-TUI, use `agent-team dsh update --profile dsh-tui`. Start a
fresh session with the `agent-team-coordinator` preset after upgrading the bundle.

- In Web, open **Agent Teams Role Presets** in Settings, or **Configure** on
  the routing row under **Plugins**. Expand a role, choose **Custom route**,
  select provider, model, and optional reasoning effort, then **Apply**. Choose
  **Follow default route** and apply to remove an override.
- In dsh-TUI, open `/settings` and select **Agent Teams Role Presets**. Enter
  `provider :: model` or `provider :: model :: effort` for a role. Submit an
  empty field to restore default routing.

Each profile saves its own settings. For a role with a saved route, the
Coordinator must use its dedicated `subagent_*` tool for the next delegation;
existing workers keep their current model. The dedicated tools are
`subagent_explorer`, `subagent_design_agent`, `subagent_implementer`,
`subagent_ops`, and `subagent_reviewer`. The generic `subagent` tool still accepts
an explicit worker preset and model for roles without a saved route.

Web asks you to review your draft if a concurrent save changes the revision.
dsh-TUI 0.20.2 and 0.21.1 automatically retry the same edit against the latest
revision. In a 0.21.2 test with two editors changing the same role and profile,
both saves succeeded and the later stale edit overwrote the first. Avoid
concurrent edits to the same role in the same profile when using TUI.

DSH checks provider availability, credentials, model IDs, and effort when it
starts a worker. If a configured worker fails to start, correct or clear its
route in the same profile. You can also edit the `agent-team-routing` row's
`routes` in the profile patch before startup. When a lower configuration
layer supplies a route, Clear restores that value, and DSH stores a copy in
the profile settings. That copy keeps overriding later lower-layer changes
until you use Clear again or edit the profile patch. The
[feasibility study](dsh-dynamic-config.md) describes the underlying DSH APIs.

If `team-coordinate` or `team-workflow` loads an older copy in DSH, check its
source path and update or remove the overriding project or user copy under
`.dsh/skills/` or `.agents/skills/`.

## Context management and guardrails for role presets

Each of the six role presets includes a preset-local isolated DSH compaction
and tool-result-pruning group (including `/compact`), plus an optional
preset-scoped `spill-policy` row controlled from **Agent Teams Role Presets**
Settings (Web **Settings** / **Plugins → Configure**, or TUI `/settings`).

Default volatile guardrails (namespace `agent-team-routing`, field `guardrails`):

- `coordinatorThresholdRatio`: `0.35` (worker roles: `workerThresholdRatio: 0.6`)
- `retainRatio`: `0.12` (must remain below both thresholds)
- `headroomTokens` / `maxTokens`: `8192`
- `prunerThresholdChars` / `prunerHeadChars` / `prunerTailChars`: `8192` / `4096` / `1024`
- `spillMaxInlineTokens`: `4000` (`0` removes the preset-scoped `spill-policy` row)
- `minWaitTimeoutMs`: `120000` (`0` disables the `wait_agent` short-polling guard)
- `bypassAutoReviewForReadOnly`: `true` (downgrades read-only child roles from `auto` to `workspace-write`)

For a 32,768-token window with a 4,096-token request output reservation, the
default pressure threshold is 11,468 tokens for `agent-team-coordinator` and
19,660 tokens for worker roles, with 3,440 retained tail tokens. Actual budgets
depend on the routed model and its output reservation; small windows may require
smaller headroom and summary budgets. When the host exposes writable volatile
settings for `spill-policy`, `session-title-llm`, or `auto-review`, the same
Settings page automatically surfaces them; otherwise it quietly falls back to
preset-level guardrails.

To customize one role, edit its complete `config.plugins` in the DSH profile
patch at `$DSH_HOME/profiles/<profile>/cordis.patch.yml` (default home `~/.dsh`).
In the `compaction-basic` row of the `agent-team-explorer` preset, use the
following `config` with the exact routed provider and model IDs and budgets
appropriate for that model.

```yaml
headroomTokens: 8192
maxTokens: 8192
modelPolicies:
  - provider: example-provider
    model: example-model
    headroomTokens: 2048
    maxTokens: 2048
```

To turn off the whole capability for that role, set `disabled: true` on its
`compaction` group in the same complete plugin list, or remove that group. This
also removes its `/compact` command. Preserve every other plugin row, including
tools, delegation, and `role-policy`. A profile patch targets the top-level
`preset-agent-team-explorer` row by ID; its `config` replaces the entire preset
config, including the plugin list, rather than merging individual nested rows.
Copy the complete current preset config before editing it. The same replacement
rule applies to a `--patch` overlay. Other roles retain their own groups.
Saved preset overrides can also mask later bundle updates; review them on upgrade.

After changing a preset, open a fresh session and verify the chosen role. To
restore defaults, remove the relevant preset override (or restore its original
complete config) and open another fresh session. To roll back an upgrade,
restore the previous bundle and remove overrides introduced for it; existing
sessions and task records do not need migration. Keep decisions and evidence in
the task board, plans, reports, and working tree so they remain available after
summarization.

## Coordinate work on the native board

Enable Team mode in the root session and load `team-coordinate`. The root and
its descendants share one task board and one workspace. Use the following
workflow when coordination warrants a shared task.

1. Create tasks with `team_task_create`. Check readiness with `team_task_list`.
   Include dependencies in `blocked_by` and disjoint workspace-relative paths in
   `write_scopes`. An empty scope describes read-only work. Scope warnings are
   advisory. Order work with dependencies when writers touch the same paths.
2. Start a child with a unique `name`. For a configured worker route, use the
   corresponding dedicated `subagent_*` tool; otherwise use that tool or
   `subagent` with the matching `agent_preset` from its live enum. Put the task
   ID, scope, checks, and acceptance criteria in its `prompt`.
3. The child reads the task with `team_task_get`. If it is ready and unowned,
   the child claims it with `team_task_update` using `action: claim`, `task_id`,
   and the current `expected_revision`. The root can also reassign the task to
   an existing child by its native name. This puts the task in progress. After
   verification, the owner refreshes the revision and uses `action: complete`.
   On revision conflicts, reread before retrying.
4. The lead receives the child result through DSH's native completion notice,
   checks its evidence and diff, runs relevant verification, and accepts or
   reopens the work. Board completion records the member's reported progress.
   Use `send_message` to contact a child about a task change.

| Role | `agent_preset` value | Use for |
| --- | --- | --- |
| Explorer | `agent-team-explorer` | Read-only discovery and factual research |
| Design agent | `agent-team-design-agent` | Read-only requirements and architecture review |
| Implementer | `agent-team-implementer` | Scoped code changes and verification |
| Ops | `agent-team-ops` | Scoped packaging, CI, and infrastructure work |
| Reviewer | `agent-team-reviewer` | Independent read-only review |

If the field or matching value is unavailable, keep the work local, or use a
generic child if the tool permits and prompt-level boundaries suffice. Specify
the intended role and scope in the prompt and treat its tool access as generic.
If a child cannot update the board, the lead can own and update the task after
checking the child's evidence.
