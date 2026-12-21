# Agent Teams role presets for DeepSeek Harness

This bundle provides six Agent Teams role presets, role routing, and shared
skills for DSH 0.3.x starting at `0.3.0-alpha.1`. Use a profile with the agent
preset registry and its native Team, delegation, and skill services. Routing
feasibility was tested on DSH `0.3.0-alpha.1`; role context management was
tested on `0.3.0-rc.1`. Keep the generated directory at a stable path when
linking it as an installed bundle.

| Preset | Tool access |
| --- | --- |
| `agent-team-coordinator` | Read, `read_image`, write, shell, jobs, web, skills, `ask_user_question`, native Team tasks, and fresh delegation to worker presets |
| `agent-team-explorer` | Read, `read_image`, glob, grep, and web |
| `agent-team-design-agent` | Read, `read_image`, glob, grep, and web |
| `agent-team-implementer` | Read, `read_image`, write, shell, and jobs |
| `agent-team-ops` | Read, `read_image`, write, shell, jobs, and web |
| `agent-team-reviewer` | Read, `read_image`, glob, and grep |

Workers can list, read, claim, and complete tasks on the root's shared board
while Team mode is enabled. Host sandbox permissions, attachment storage,
model image support, and web provider readiness govern tool access.

1. Use `agent-team dsh install --profile web` for CLI installation. For a
   manually generated bundle, add this directory's absolute path in
   **Plugins**. Open a fresh session and verify all six preset IDs are
   available. Use `agent-team dsh update --profile web` after upgrading the CLI.
2. Select `agent-team-coordinator` for the main session. The preset mounts its
   filesystem, shell, web, skill, question, and delegation tools. Structured
   questions require the Host `userQuestions` service and a client answerer.
   Enable native Team mode in the root session for the shared board.
3. Use the dedicated `subagent_*` tool for a worker with a saved route. For an
   unconfigured worker, `subagent` also accepts the corresponding `agent_preset`
   and explicit model selection. Give each child its own instance name and
   include the shared task ID in the prompt.

## Configure role routing

In Web, open **Agent Teams Role Presets** in Settings, or use **Configure**
on the routing row under **Plugins**. Expand a role, choose **Custom route**,
select its provider, model, and optional reasoning effort, then **Apply**. Choose
**Follow default route** and apply to remove an override. Both entries include
expandable help. In dsh-TUI with the native DSH backend, select **Agent Teams Role Presets**
under `/settings` and enter `provider :: model` or `provider :: model :: effort`.

Each profile stores its own routes. Changes apply to the Coordinator's next
delegation. If DSH rejects a route at worker startup, correct it or restore
default routing by following the default in Web or using an empty value in TUI.
Upgrading the bundle requires a fresh Coordinator session to load the new tools.

dsh-TUI 0.20.2 and 0.21.1 retry settings edits after revision conflicts. In a
0.21.2 test with two editors changing the same role and profile, both saves
succeeded and the later stale edit overwrote the first. Avoid concurrent edits
to the same role in the same profile when using TUI.

## Context management for role presets

Each role includes an isolated native compaction and tool-result-pruning group
with `/compact`, plus a preset-scoped `spill-policy` row. All thresholds and
guardrails are editable live in **Agent Teams Role Presets** (Web Settings /
Plugins Configure, or TUI `/settings`) under `guardrails`:

- `coordinatorThresholdRatio`: `0.35`, `workerThresholdRatio`: `0.6`, `retainRatio`: `0.12`
- `headroomTokens` / `maxTokens`: `8192`
- `prunerThresholdChars` / `prunerHeadChars` / `prunerTailChars`: `8192` / `4096` / `1024`
- `spillMaxInlineTokens`: `4000` (`0` disables preset-level truncation)
- `minWaitTimeoutMs`: `120000` (`0` disables short `wait_agent` blocking)
- `bypassAutoReviewForReadOnly`: `true` (downgrades read-only children from `auto` to `workspace-write`)

For a 32,768-token window and 4,096-token request output reservation, pressure
starts at 11,468 tokens for the coordinator and 19,660 tokens for workers, with
3,440 retained tail tokens. If the host exposes writable volatile settings for
`spill-policy`, `session-title-llm`, or `auto-review`, the page detects and
shows them automatically.

Use the DSH profile patch to edit the target role's complete plugin list.
In the `compaction-basic` row, add an exact route override to its `config`.
Replace the example provider and model with your route.

```yaml
headroomTokens: 8192
maxTokens: 8192
modelPolicies:
  - provider: example-provider
    model: example-model
    headroomTokens: 2048
    maxTokens: 2048
```

To disable the capability for one role, set `disabled: true` on its
`compaction` group or remove the group from that role's complete list. This
also removes `/compact`. In `$DSH_HOME/profiles/<profile>/cordis.patch.yml`
(default home `~/.dsh`), target the top-level `preset-agent-team-<role>` row;
its `config` replaces the whole preset config, including `plugins`, rather than
merging nested rows. Copy the current complete config and preserve its tools,
delegation and `role-policy`. `--patch` overlays use the same replacement rule.
Other roles keep their own groups. Saved overrides can mask future bundle
updates, so review them when upgrading. Open a fresh session to verify changes;
remove the preset override or restore its original complete config to recover
the defaults. Keep durable decisions and evidence in tasks, plans, reports and
the working tree.

Load `team-coordinate` through `skill` for the role map and task lifecycle.
The bundle makes it available to Standard where the skill tool is mounted.
Project and user skills with the same name can take precedence. Standard's
ordinary `subagent` omits `agent_preset` by default. Use the coordinator
preset for explicit worker selection. When a matching preset is unavailable,
keep the task local or delegate to a generic child if prompt-level constraints
suffice and the current tool permits it. Treat the generic child's tool access
according to its active configuration.

Keep write scopes disjoint in the shared workspace. The lead reviews worker
results and verifies the integrated change after members record task progress.

To roll back an upgrade, reinstall the previous bundle in the affected
profile. Substitute the profile name and the absolute path to the previous
bundle in this command.

```sh
dsh plugin --profile web add file:/absolute/path/to/previous-bundle
```

Remove any preset overrides introduced for the upgrade, then open a fresh
session and verify all six role presets are available. Existing sessions and
task records need no migration. To remove the role presets entirely, uninstall
this bundle in DSH.
