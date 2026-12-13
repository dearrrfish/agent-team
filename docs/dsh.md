# DeepSeek Harness integration

Agent Teams supplies role presets and skills for DeepSeek Harness (DSH) 0.3.x
starting at `0.3.0-alpha.1`. Use the native Team board to track shared work
and native subagents to execute it. The lead assigns clear ownership, checks
worker evidence, and integrates the result.

## Install shared CLI skills for DSH use

The optional CLI setting renders DSH guidance into existing client installs.
To enable it for a project, add this to `.agent-team/team.toml`:

```toml
[compatibility]
dsh = true
```

Preview and apply the update with the same target you already install for:

```bash
agent-team install --scope project --target codex --diff
agent-team install --scope project --target codex --apply
```

For a user installation, put the setting in `~/.agent-team/team.toml` and use
`--scope user`. A project can opt out of inherited compatibility with
`dsh = false`. The setting controls rendering for the selected scope, including
when preparing files from a shell outside DSH. Enabling it adds DSH guidance to
agents and installs the compatible skills and their CLI workflow references.
The supported target list stays the same.

Managed files update in place. Edited or unmanaged files follow the installer's
existing `--force` and backup rules. To restore standard agents and skills,
set `dsh = false` and reinstall. Unused CLI workflow references remain on disk
as stale managed files. A project skill can take precedence over the user copy
in DSH. Refresh the applicable scope and verify the loaded source in a fresh
session.

## Detect the current host

`agent-team status --format json` reports `host` and `host_source` separately
from the CLI's `active_target`. A DSH shell supplies `DSH_SHELL=1` and a
nonempty `DSH_SESSION_ID`. Partial DSH markers report an unknown host. The
report does not include the session ID. Client installation paths and
`--target` do not change the host result.

With compatibility enabled for the project, `agent-team dispatch` rejects
execution in a detected DSH session before it loads a run or starts a runner.
`--dry-run` still previews an explicit CLI
run. The shell markers protect against accidental dispatch and can be
inherited by nested shells. Native DSH delegation belongs to the host.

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
The bundle makes shared skills such as `team-coordinate`
available in Standard where the `skill` tool is mounted. A same-name project or
user skill can take precedence. Use the bundle's `agent-team-coordinator`
preset when you want supported worker preset selection. Standard uses its
ordinary delegation tool, which omits `agent_preset` by default. To generate a
standalone bundle for manual installation, use `agent-team dsh scaffold
--output ./dsh-role-presets` and follow the generated `README.md`.

## Set a worker's startup model

Install or update the bundle in each profile you use. For the native DSH
backend in dsh-TUI, use `agent-team dsh update --profile dsh-tui`. Start a
fresh session with the `agent-team-coordinator` preset after upgrading the bundle.

- In Web, open **Plugins**, find **Agent Teams role presets**, and open
  **Configure** on the routing row. Enter the provider ID, model ID, and
  optional reasoning effort for a role, then save. Clear a role to restore
  default routing.
- In dsh-TUI, open `/settings` and select the **Role routing** tab. Enter
  `provider :: model` or `provider :: model :: effort` for a role. Submit an
  empty field to restore default routing.

Each profile saves its own settings. The Coordinator's next delegation uses
the saved route and existing workers keep their current model. The dedicated
tools are `subagent_explorer`, `subagent_design_agent`, `subagent_implementer`,
`subagent_ops`, and `subagent_reviewer`. The generic `subagent` tool still accepts
an explicit worker preset and model for roles without a saved route.

Web asks you to review your draft if a concurrent save changes the revision.
dsh-TUI 0.20.2 and 0.21.1 automatically retry the same edit against the latest
revision. Avoid concurrent edits to the same role in the same profile when
using TUI.

DSH checks provider availability, credentials, model IDs, and effort when it
starts a worker. If a configured worker fails to start, correct or clear its
route in the same profile. You can also edit the `agent-team-routing` row's
`routes` in the profile patch before startup. When a lower configuration
layer supplies a route, Clear restores that value, and DSH stores a copy in
the profile settings. That copy keeps overriding later lower-layer changes
until you use Clear again or edit the profile patch. The
[feasibility study](dsh-dynamic-config.md) describes the underlying DSH APIs.

The `team.toml` flag controls native client files. Preset deployment is a
separate step in DSH. If `team-coordinate` or
`team-workflow` still loads older guidance, check its source path. Rerun
`agent-team install --scope user --target codex --apply` for a managed user
copy, substituting the target originally installed. Use `--scope project` for
a managed project copy. Update a hand-maintained copy at its source.

## Context management for role presets

Each of the six role presets includes a preset-local isolated DSH compaction
and tool-result-pruning group, including `/compact`. Automatic compaction uses
the native pressure threshold and retention ratios (0.8 and 0.16), prunes
eligible tool results before summarizing when needed, and allows one native
context-overflow recovery retry. The bundle sets `headroomTokens` and summary
`maxTokens` to 8192; the summary uses the session route by default. For a
32,768-token window with a 4,096-token request output reservation, the pressure
threshold is 20,480 tokens. Actual budgets depend on the routed model and its
output reservation; small windows may require a smaller headroom and summary
budget. The host's token meter and output spill policy remain in use.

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
2. Start a child with `subagent` and give it a unique `name`. Put the task ID,
   scope, checks, and acceptance criteria in its `prompt`. Choose `agent_preset`
   from the tool's live enum based on the role below.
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
