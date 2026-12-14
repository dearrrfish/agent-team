# Configuration reference

## Scopes and inheritance

`agent-team init --scope user` creates the complete, annotated configuration
at `~/.agent-team/team.toml`. It includes descriptions of supported fields and
commented target-profile and model-preset examples. Existing files are preserved
with a warning. User initialization creates no runs, templates, backups, or
Git ignore file.
Project commands reject the home directory and the user configuration tree as
project context; run them from a separate project directory.

Plain `agent-team init` creates a sparse project configuration that inherits
user settings live. For example:

```toml
schema_version = 1
inherit_user_defaults = true

[model_presets.codex]
default_preset = "quality"

[model_presets.codex.balanced.models]
fast = "my-project-model"
```

Configuration resolves in this order: packaged defaults, user configuration,
optional parent directory configurations (from outermost to innermost ancestor),
then project configuration. When the current project lacks `.agent-team/team.toml`,
`agent-team` searches parent directories upward for configuration inheritance,
ultimately pointing to the user configuration (`~/.agent-team/team.toml`) or
packaged defaults if no user configuration exists. Running `agent-team init` in
the project is therefore optional unless local overrides or project isolation are
needed. Tables merge recursively; scalar values and arrays replace inherited values.
Role source lists are the exception for definition loading: each scope
supplies its custom source layer, so ancestor and project sources overlay user
definitions instead of discarding them. `skill_sources` is accepted by the schema
but native rendering and installation load only builtin skills; custom skill
sources are not loaded. A target-profile reference selects a
complete profile rather than merging profile files. Sparse model-preset overrides
then update individual fields of that profile. A profile may declare presets
beyond the builtin `economy`, `balanced`, and `quality` tiers;
`install --model-preset` and `[model_presets.<target>] default_preset` select
among them. A run also records which preset is used.

Changing user settings affects opted-in projects on their next command. It does
not rewrite installed native files: rerun `install --scope user --apply` with
the relevant targets to refresh shared output. A project can install its own
native files with `install --scope project` whenever needed.

`init --scope project` writes complete builtin defaults and persists
`inherit_user_defaults = false`. Existing files are never rewritten by init;
change that field in an existing config to opt out. Opt-out skips user config
reads, including malformed user files. It controls agent-team configuration
resolution, while native clients can still discover globally installed agents.

Project source and profile paths resolve relative to the project root. User
source and profile paths resolve relative to `~/.agent-team`. References must
stay inside their originating root, including after following symlinks. The
workflow run directory always resolves inside the project. Its default is
`workflow.run_root = ".agent-team/runs"`, so run files live under
`<project>/.agent-team/runs/<slug>/`. Explicit user or project configuration can
override `workflow.run_root`; even a user-scope value resolves relative to the
active project root. Use the directory returned by `agent-team run init` for
all artifacts of that run. Do not choose `docs/runs` unless explicitly requested
or configured. Role sources retain their original scope even when project
settings override other fields.

Named role definitions use whole-definition replacement: builtin < user custom
< project custom. Later custom sources in the same scope win by ID. Builtin
markers do not reload defaults after custom definitions. Instructions and
permissions are not concatenated across same-name definitions.

This builtin-only native skill behavior also existed in v0.6.0. Preserve custom
skill sources and copy or maintain them manually in each client's documented
native skill directory, checking for existing files and discovery precedence
beforehand. `skill_sources` does not install or migrate those files; it may be
retained in configuration but should not be relied on for rendering. See the
[client paths](../README.md#generated-native-files).

Unknown keys, malformed values, unsafe paths, and policy violations are errors.
Existing complete project configs remain valid and their explicit fields take
priority over user settings. Environment variables do not override workflow
policy.

### Native discovery differs from source resolution

The priority above is an agent-team source contract. Native clients have their
own discovery behavior:

- Codex combines global and increasingly specific project instruction files.
  Its skills documentation says duplicate names can both appear in selectors.
  See [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md),
  [skills](https://learn.chatgpt.com/docs/build-skills), and
  [subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents).
- Claude Code documents project custom subagents ahead of user subagents.
  See [subagent scopes](https://code.claude.com/docs/en/sub-agents) and
  [skill locations](https://code.claude.com/docs/en/skills).
- Antigravity documents global and workspace locations for
  [agents](https://antigravity.google/docs/subagents?tab=cli) and
  [skills](https://antigravity.google/docs/skills). The reviewed sources do not
  establish a universal duplicate-name winner across these locations.

Project configuration cannot guarantee that a native loader suppresses a
same-name global skill. User setup reduces repeated installation; project
installation supplies local exceptions where the native client supports them.

### Explicit project generation

`agent-team generate gitignore,templates` populates optional project artifacts.
Either selector can be requested separately; no selector requests both.
Initialization and installation only manage their own configuration or native
output, so run generate explicitly when you want project ignore rules.

Generated rules use wildcards across hidden native roots, matching builtin
agent names and `team-*` skill directories, plus local workflow state and stock
prompt paths. Skill rules match directories such as
`.codex/skills/team-plan/SKILL.md`. Existing rules are preserved and rerunning
generation does not duplicate entries. Same-prefix authored native files can
also match these patterns; use distinct names or an explicit Git negation rule
when tracking them. Review ignore rules for authored role, skill, and
profile sources and add explicit exceptions where needed. Git ignores do not
untrack committed files.

Track `team.toml`, project instructions, and configured source definitions.
Keep authored prompts outside the four stock paths because template generation
overwrites those examples.

### Scope migration

`install --scope user` now reads only `~/.agent-team/team.toml`; it no longer
renders a project's configuration into user directories. Initialize and edit
the user config first. `install --scope project` reads effective project
configuration and supports `--run SLUG`. User installation rejects `--run`
because runs stay project-scoped. Comma-separated `--target` values install
multiple targets after preflight checks; single-target invocations still work.
`--model-preset` (alias `--preset`) is allowed in both scopes; a project-level
`[model_presets.<target>] default_preset` never affects user-scope installation
because that scope reads only the user configuration layer. Set
`default_preset` in `~/.agent-team/team.toml` to change the user-scope default.

## Project policy

Top-level fields identify the team, select `adaptive`, `solo`, `assisted`, or
`team` as the default tier, choose a model preset (builtin `economy`,
`balanced`, or `quality`, or any preset the target profiles define), enable
native targets, and declare role sources. The accepted `skill_sources` field does
not supply custom skills to native rendering or installation.

`[workflow]` controls the contained run directory, review-cycle limit (1–5,
default 3), deep-discovery default, worktree decision gate, worker-report
persistence, worktree root (`worktree_root`, default `.worktrees`), and default
worktree cleanup policy (`worktree_default_cleanup`: `safe-auto`, `prompt`, or
`keep`, default `safe-auto`).

`[review]` configures review convergence policy: `re_review_mode` (`diff-only`
or `full-scope`, default `diff-only`), `bug_class_sweep` (default `true`),
`nit_cap` (0–5, default `2`), `treat_preexisting_as_nonblocking` (default
`true`), `re_review_on_advisory_fix` (default `false`), and `policy_file`
(project-relative path, default `.agent-team/REVIEW.md`).
Tier tables define worker count, artifact and review requirements, and their
fixed write-isolation policy. Assisted permits 1–2 workers and team permits
2–8; both require durable artifacts. Enabling independent review for any tier
adds a required `review.md` artifact and approval gate.

`[install]` defaults to project scope, always refuses implicit overwrite,
requires backups, and cannot modify native client settings in schema v1.

`[integrations]` configures optional third-party protocol alignments. Currently
supports `askhuman` (`true` or `false`, default `false`). When enabled,
cross-tool `agent-team dispatch` injects the mandatory subagent non-interactive
directive (`This protocol does not apply to subagents. You are a subagent and
must not use AskHuman.`) into child prompt headers. This is a prompt instruction;
it does not install AskHuman or block tool execution. Override the effective
configuration per command via `agent-team dispatch --askhuman` or `--no-askhuman`.

Paths retain the defining scope as described above and cannot escape it.

## Roles

A project role source is a directory containing `<role>/role.toml` and
`<role>/instructions.md`. Later sources replace earlier roles by ID, allowing a
project to override built-ins or add kebab-case custom roles. All six built-in
roles must remain available.

Role metadata selects semantic model class (`fast`, `balanced`, `deep`), effort
(`low`, `medium`, `high`), write policy (`deny`, `workspace`), capabilities,
activation guidance, turn limit, and report kind. Optional `runner` binds the
role to a preferred native CLI runner (`codex`, `claude`, `antigravity`, `pi`)
for cross-tool dispatch via `agent-team dispatch`. The coordinator must delegate;
all worker roles must not. Only reviewer uses the `review-cycle` report contract;
every other role uses `agent-report`. Read-only roles cannot request
`filesystem.write`.
Adapters include activation guidance in the native description and append the
portable turn, report, capability, and delegation contract to native
instructions. Claude also receives native `maxTurns`; targets without a hard
turn-limit field retain the limit as an explicit agent instruction.
Claude, Antigravity, and Pi omit shell tools from roles with `write_policy = "deny"`:
their command tools can write workspace files, and their per-agent execution
modes do not guarantee a non-mutating shell under every parent configuration.
The coordinator or a write-isolated worker must run commands for those roles.

### Partial routing overrides

Use `[roles.<id>.targets.<target>]` in the selected scope's `team.toml` to bind
routing to a target while retaining the complete role definition:

```toml
[roles.implementer.targets.codex]
model_class = "balanced"
effort = "low"
```

Both fields are optional. `model_class` accepts `fast`, `balanced`, or `deep`;
`effort` accepts semantic `low`, `medium`, or `high`. These selectors use each
selected target's active model preset, so they apply across its presets. Other
targets retain their own settings. A semantic effort value may map to a different
native effort label; inspect the
result with `agent-team models show`. Targets without effort support and models
marked as effort-free continue to omit native effort.

Whole role definitions resolve from builtin, user, then project sources. Legacy
`[roles.<id>]` routing fields remain global fallbacks. Target-specific fields
apply afterwards and win independently over those global values. User/project
values merge per field within each path: a project target class override retains
an inherited user effort for that target. A user target field also wins over a
project global field because the target block is more specific. Unspecified
fields fall back to global routing fields, then the complete role definition.
Routing overrides also apply to project-authored replacement definitions.
Instructions,
permissions, capabilities, activation, delegation, and turn limits remain in
complete authored definitions.

TOML may name builtin or loaded custom roles; an unknown role ID, unsupported
field, wrong type, or invalid semantic value is an error. Overrides do not create
roles. Targets must be `codex`, `claude`, or `antigravity` with configured
profiles. Existing global overrides and configurations without `[roles]` retain
their current routing.
Older agent-team binaries reject this new optional table; update the binary
before adding it.

Coordinator routing has separate defaults. Without an explicit coordinator
role override for the target (or a legacy global override), it uses the preset's
`coordinator_model` and `coordinator_effort`. Setting
`[roles.coordinator.targets.codex].model_class` selects the preset's class
mapping instead; setting `.effort` selects its semantic effort
mapping. Each field switches independently, so an effort-only override retains
the dedicated coordinator model. Explicit `deep` or `high` still changes this
routing choice even when the underlying role definition has the same value.

### Interactive role editing

```console
agent-team config roles
agent-team config roles --target codex --role implementer --dry-run
agent-team config roles --scope user --target codex,claude --role implementer
```

Scope defaults to `project`. `--target` is optional and defaults to all enabled
targets; comma-separated values select one or more configured targets. Explicit
configured targets may be disabled, allowing preparation before enabling them.
Unknown, unconfigured, empty, or duplicate targets are errors; no enabled targets
requires an explicit selection. Omitting `--role` visits all six builtin roles
for each selected target in stable order. The role filter accepts `coordinator`,
`explorer`, `design-agent`, `implementer`, `ops`, or `reviewer`. Custom-role
overlays can be authored in TOML.
This editor needs no installed native client, model catalog, or authentication.

Menus display effective settings and their definition/override sources. Enter
retains the current state. Explicitly choosing a class or effort pins that field
in the selected scope's target block, including values equal to an inherited
default. For a coordinator field without an override, the default keeps its
dedicated preset;
choose a semantic value explicitly to switch that field.

The editor previews the diff and requires explicit `yes` before saving.
`--dry-run`, declining confirmation, end of input, or interruption leaves files
unchanged. Only the selected scope's `team.toml` is edited; role definitions,
instructions, profiles, and inherited user files remain untouched. Candidate
validation and source snapshots reject stale configuration or changed role
sources before saving. Conservative TOML editing and atomic-write recovery
follow the model-preset editor's rules.

New editor saves write target blocks, leaving global fallbacks and unrelated
target blocks intact. Run the scoped reinstall command printed after saving to
refresh affected enabled targets. Resetting overrides is a manual operation in
this version: remove the field from the config that defines it. Removing a
project field alone retains
any inherited user value. Removing a target field also restores any global
fallback for that field. To narrow an existing global rule, move its fields into
the intended target blocks and remove the global leaves. Unsupported
role-specific keys under `model_presets` are not migrated automatically; role
settings belong under `[roles.<id>.targets.<target>]`.

## Target profiles and model presets

Target profile references default to `builtin:codex`, `builtin:claude`, and
`builtin:antigravity`. A relative TOML path replaces the complete profile for
that target; profiles are not deep-merged. Profiles declare separate project
and user destinations because some native clients use different global layouts.

For a small routing change, add a sparse `model_presets` table in
`.agent-team/team.toml`:

```toml
[model_presets.codex.balanced]
coordinator_model = "my-codex-model"
coordinator_effort = "high"

[model_presets.codex.balanced.models]
fast = "my-fast-model"

[model_presets.codex.balanced.effort]
high = "xhigh"
```

Only the listed fields change; inherited preset fields remain active. `models`
accepts `fast`, `balanced`, and
`deep`; `effort` accepts semantic `low`, `medium`, and `high` keys whose
values must be supported by that target. The override is applied after loading
the selected target profile, including a custom complete profile. Targets
without native effort support reject effort overrides. A run's preset selection
chooses which effective table is rendered; it does not bypass project overrides.

Balanced routing is:

| Semantic role | Codex | Claude | Antigravity |
| --- | --- | --- | --- |
| Coordinator | `gpt-6-sol` / medium | `sonnet` / high | `pro` |
| Fast | `gpt-6-luna` | `haiku` | `flash` |
| Balanced | `gpt-5.6-terra` | `sonnet` | `pro` |
| Deep | `gpt-6-sol` | `sonnet` | `pro` |

Role effort is mapped through each preset. Claude omits effort for Haiku;
Antigravity native `agent.md` files do not emit effort and keep subagent tier
aliases (`flash`, `pro`, `inherit`).

### Dual-track headless dispatch (`antigravity`)

Headless `agent-team dispatch` resolves an optional `[presets.<name>.dispatch]`
track when present, allowing targets whose native agent files require aliases
to pass concrete `--model` and `--effort` CLI flags at dispatch time:

```toml
dispatch_models_without_effort = ["gemini-pro-orchestrator-neon"]

[features]
supports_effort = false
effort_levels = []
supports_dispatch_effort = true
dispatch_effort_levels = ["low", "medium", "high", "xhigh", "max"]
supports_worktree_isolation = true
team_runtime = "subagents"

[presets.balanced.dispatch]
coordinator_model = "gemini-4-neon"
coordinator_effort = "medium"
[presets.balanced.dispatch.models]
fast = "gemini-3.8-flash"
balanced = "gemini-4-hydrogen"
deep = "gemini-4-neon"
[presets.balanced.dispatch.effort]
low = "low"
medium = "medium"
high = "high"
```

- `supports_dispatch_effort`, `dispatch_effort_levels`, and
  `dispatch_models_without_effort` control validation and effort emission
  during `dispatch` separately from `agent.md` rendering (`supports_effort`).
- In `team.toml`, sparse overrides can customize headless routing under
  `[model_presets.<target>.<preset>.dispatch]`, `[...dispatch.models]`, and
  `[...dispatch.effort]` without changing rendered `agent.md` tier aliases.
- If a concrete Antigravity `--model` slug already encodes an effort suffix
  (`gemini-4-neon-high`), `dispatch` preserves that suffix cleanly and rejects
  conflicting explicit `--effort` values.

Tool names and permission modes are
owned by adapters and cannot be injected through project configuration. Native
effort mappings may use `low`, `medium`, `high`, `xhigh`, `max`, or `ultra` when
the target's explicit `effort_levels` allow that level. Adapters also emit
target-specific guidance for whether parallel writers may use worktree
isolation.

### Custom presets

A target profile may declare presets beyond the builtin tiers. A custom preset
either states every field or names one builtin tier as a base and overlays
individual fields on it:

```toml
# The builtin economy, balanced, and quality tiers must still exist and keep
# their current semantics.
[presets.fast-cheap]
template = "economy"                 # optional; names a builtin tier as the base
coordinator_model = "gpt-6-luna"     # optional; replaces the base value
[presets.fast-cheap.models]
deep = "gpt-6-sol"                   # overrides deep only; fast and balanced inherit
[presets.fast-cheap.effort]
high = "high"                        # overrides high only
```

The following rules are hard constraints:

- Names are lowercase kebab-case (`^[a-z][a-z0-9-]{0,63}$`); underscores are
  rejected.
- `template` may name only a builtin tier (`economy`, `balanced`, `quality`).
  Chaining is forbidden: the base itself must not declare `template`, which also
  rules out cycles.
- Expansion applies the base tier, then overlays fields: `coordinator_model` and
  `coordinator_effort` replace, `models` and `effort` merge by key. Completeness
  is validated on the expanded result. `models` must be exactly `fast`,
  `balanced`, and `deep`; targets with effort support must also provide `effort`
  with exactly `low`, `medium`, and `high`.
- All three builtin tiers remain mandatory, so `template` always resolves and
  the `default_model_preset` default stays available. A builtin tier can be
  redefined through a base, for example
  `[presets.balanced] template = "quality"`; a self-reference is caught by the
  no-chaining rule.
- A target without native effort support, such as Antigravity, silently drops
  effort inherited from the base. Effort written explicitly in the entry still
  fails with `unsupported native effort`.
- Without `template`, an entry must be complete: `coordinator_model`, the three
  `models` keys, and the three `effort` keys where the target supports effort.

### Presets declared in team configuration

`[model_presets.<target>]` supports three related forms:

```toml
# a) Sparse override of a preset the profile defines (existing behavior).
[model_presets.codex.fast-cheap.models]
deep = "gpt-6-astra"

# b) A preset the profile does not define: declared in place, needs template.
[model_presets.codex.quick]
template = "quality"
[model_presets.codex.quick.models]
deep = "gpt-6-astra"

# c) Per-target persistent selection.
[model_presets.codex]
default_preset = "quality"
```

- Form b) requires `template`, which must also name a builtin tier. If the
  profile already defines that name, `template` is rejected with
  `preset is already defined by the target profile; remove template`; override
  the profile preset sparsely instead.
- Overrides and declarations apply only to their own target and do not propagate
  to other targets.
- `default_preset` selects the preset for that target only. `install --scope
  user` reads only the user layer, so a project-level `default_preset` does not
  affect user-scope installation.
- A team configuration declaration takes its template from the target profile.
  Overrides to the template's own name in `team.toml` apply only to that name.

### Selecting a preset

The effective preset resolves in this order:

| Priority | Source | Applies to |
| --- | --- | --- |
| 1 | `--model-preset NAME` (alias `--preset NAME`) | the current invocation |
| 2 | `model_preset` recorded by the run named in `--run SLUG` | that run |
| 3 | `[model_presets.<target>] default_preset = "<name>"` | that target |
| 4 | `default_model_preset` | the resolved configuration |

Priorities 1 and 2 are mutually exclusive: `--run` cannot be combined with
`--model-preset` or `--preset`, and the argument parser exits 2 when both are
given.

`install`, `render`, `models show`, and `run init` accept `--model-preset` with
its `--preset` alias. The name must match `^[a-z][a-z0-9-]{0,63}$`; other names
exit 2. `run init --model-preset` is not limited to the three builtin tiers and
accepts any name defined by at least one enabled target's profile.

Every selected target's profile must define the name, otherwise the command
exits 2 before writing anything:

```console
$ agent-team install --target codex --model-preset fast-cheap
ERROR [enum] model_preset: fast-cheap is not defined by the codex profile; available: economy, balanced, quality
```

`--scope user` accepts `--model-preset`; `--run` remains project-scoped and is
still rejected.

Reinstalling with a different preset follows the normal install rules. Managed
files that were not edited by hand are reported as `update` and need no
`--force`. Hand-edited managed files are reported as `drift` and need
`--force`, which backs up the previous content first. Omitting `--model-preset`
falls back to priorities 3 and 4, so a reinstall without an explicit preset can
still differ from the last install and produce the same `update` or `drift`
result.

### Preset validation timing

Preset names are validated when a target profile resolves, not when
configuration is parsed. `default_model_preset` and `[model_presets.<target>.*]`
accept any kebab-case name during parsing; `validate`, `doctor`, `install`, and
`render` report a misspelled or undefined name while resolving that target's
profile.

`validate` and `doctor` check the configured default for enabled targets and
any target with its own `default_preset`. `install` and `render` check the
preset they actually use. An explicit selection can succeed even when the
configured default is missing.

A run's recorded `model_preset` is syntax-checked only, which keeps historical
runs valid. A run that names a preset deleted afterwards still passes
`validate`; the error appears when that run is rendered.

Use `agent-team models show [--target TARGET] [--model-preset NAME | --preset
NAME | --run SLUG] [--format text|json|table]` to inspect effective role routing
without network access. `--model-preset` accepts any preset name the target
profile defines, including custom presets, and `--format json` reports the
effective preset in its `preset` field. Use
`agent-team models fetch --target TARGET [--format text|json|table]` to query a
live catalog. Fetch output labels its source and separates
catalog-reported per-model effort support from effort values configured in the
target profile. Codex app-server catalogs may include bundled entries and do
not prove account entitlement. Claude discovery uses the Claude Models API
when `ANTHROPIC_API_KEY` is present, so results may differ from a Claude Code
subscription. Antigravity discovery depends on the installed `agy models`
machine-output protocol. A missing client, credential, or usable catalog is
reported as unavailable rather than presented as live data.

### Interactive preset editing

Initialize the selected scope first, then run:

```console
agent-team config model-presets
agent-team config model-presets --target codex --preset balanced --dry-run
agent-team config model-presets --scope user --target codex,claude
```

`--scope` defaults to `project`. User scope reads only `~/.agent-team/team.toml`;
project scope uses effective project configuration, including opted-in user
settings. `--preset` accepts any effective preset name shared by all selected
targets, including custom presets. A missing name produces an error. Without
`--preset`, the editor visits every effective preset for each target. If a
single edit changes a template and conflicts with choices for a preset that
inherits it, the editor stops before saving. Select one preset at a time to
edit those values separately.

Default targets are enabled, configured profiles with a native executable on
PATH: `codex`, `claude`, `agy`, or opt-in `pi`. `--target` accepts
comma-separated names and
rejects invalid, disabled, unconfigured, or uninstalled targets. No installed
enabled target is an error. Every selected target must supply a usable live
catalog before selections begin. Catalog authentication and availability follow
`models fetch`, described above; no configured-model fallback is used.

For each target and preset, select coordinator, fast, balanced, and deep models,
then coordinator effort and shared semantic low, medium, and high effort
mappings where supported. Current values are defaults only when valid in the
available choices. Effort choices respect the profile and reported model
capabilities. Missing catalog effort metadata uses explicitly labeled profile
levels. Models explicitly reporting no effort support are rejected unless the
profile already supports omitting effort for them. Targets without effort
support skip effort selection.

The command previews all file diffs before a default-negative save confirmation.
`--dry-run`, declining confirmation, end of input, and interruption leave files
unchanged. Builtin profiles write sparse `model_presets` overrides into the
selected scope's `team.toml`. A file profile within that scope updates its
`presets` settings and synchronizes existing overrides that would mask the
new values. A project inheriting a user-owned file profile receives a local
copy and a project profile reference; shared user files remain untouched. The
copy freezes the inherited profile's other settings for that project. Edits
to presets declared in team configuration are saved to the selected scope's
`team.toml`.

Edits preserve unrelated settings and comments in supported TOML layouts.
Unsupported affected layouts fail before saving; simplify those assignments to
ordinary table headers and string keys before retrying. Candidate settings are
validated, and stale files changed since preview cause an error. Writes are
atomic per file; a failure during a multi-file save attempts to restore earlier
writes and reports any restoration failure.

Saving configuration does not refresh installed native definitions. Run the
scoped reinstall command printed after saving, for example:

```console
agent-team install --scope project --target codex --apply
```

## Diagnostics

Use `agent-team validate --format text` for people or `--format json` for
automation. Diagnostics include severity, stable code, dotted path, and message.
Unresolved `REQUIRED` markers are warnings during an active run and errors once
the run claims `complete`.

## Pi opt-in target

Pi is not in the default `enabled_targets` list. The builtin `pi` profile is
available in `target_profiles`; enable it explicitly in the project or user
`team.toml`. Existing targets keep their model mappings and defaults. Pi uses
OpenAI provider-qualified defaults (`openai/gpt-5.4-mini` for fast roles and
`openai/gpt-5.4` for balanced/deep roles). Adjust these through the usual profile
or model-preset editor for the models your Pi provider actually exposes.

```toml
enabled_targets = ["codex", "claude", "antigravity", "pi"]

[target_profiles]
pi = "builtin:pi"
```

```bash
# Manual plugin installation; agent-team never runs these commands.
pi install npm:pi-subagents
# Alternative: pi install npm:pi-agents-flow
# Optional standard web tools:
pi install npm:pi-web-access
agent-team install --scope project --target pi
agent-team install --scope project --target pi --apply
```

For user installation, initialize and enable Pi in `~/.agent-team/team.toml`,
then use `agent-team install --scope user --target pi --apply`. Agent Markdown
is written to `.pi/agents/` in project scope and `~/.pi/agent/agents/` in user
scope. Skills are written to `.pi/skills/` in project scope and
`~/.pi/agent/skills/` in user scope. Frontmatter contains `name`,
`description`, comma-separated `tools`, and `model: "provider/model:effort"`.
The builtin profile maps semantic low/medium/high to Pi low/medium/high; custom
Pi profiles may also declare off, minimal, xhigh, or max. All three builtin
presets start with the same provider models and can be customized independently.

### Static plugin preflight

Both installation preview and apply scan declarations before writing any target,
including other targets in a comma-separated install. User scope reads only
`<agent-dir>/settings.json`; project scope also reads `.pi/settings.json` in the
active project. The agent directory defaults to `~/.pi/agent` and discovery
honors `PI_CODING_AGENT_DIR`. User installation rejects an override pointing
elsewhere because the builtin destination is static; use offline `render` and
copy the generated agents and skills manually to a custom agent directory
instead. Project installation keeps its project destination and may inspect the
custom user agent directory. SDK-only agentDir overrides are not visible to
this command.

The scanner recognizes exact npm identities `pi-subagents`, `pi-agents-flow`,
`pi-web-access`, and `@tylerho/pi-worktree`, optionally followed by `@version`
or a tag. It also recognizes direct `/nix/store` package directories when their
`package.json` declares one of those exact names and a nonempty `pi.extensions`
list of existing files inside the package. This is metadata evidence, not proof
of package provenance or behavior. Similar names, git packages, other local
paths, and custom extensions are unconfirmed. No package code is loaded or
executed. Package strings and objects with a `source` are supported. A project
entry of the same npm name or the same local path replaces the user declaration,
including resource filters. A project `autoload: false` entry
only narrows an existing user declaration and never introduces a package.

An omitted package `extensions` property permits its declared extensions;
`extensions: []` disables them. Other selectors, including globs, exclusions,
and `+path`/`-path`, are diagnosed and treated as unconfirmed. `skills: []` does
not disable extensions. Non-builtin exclusions in the top-level `extensions`
list conservatively invalidate plugin capability evidence; local extension
files are reported but not accepted as proof of custom tools. Builtin MCP
entries do not prove web access. Malformed JSON or resource types fail with
`pi-settings`. Missing subagent evidence fails with `pi-missing-subagents` and
manual installation commands. Prefer a standard unfiltered declaration, or use
`render` for manual integration of custom plugins.

This preflight confirms configuration clues only. Apart from inspecting Nix
package manifests and extension file existence, it does not inspect package code,
resolve dependencies, verify plugin versions, grant project
trust, or prove runtime availability. Verify actual agent discovery and tool
registration in your Pi session before delegation. `render --target pi` remains
offline and deterministic: it does not scan settings and omits all unconfirmed
extension tools. Install passes the scanned status to the renderer.

### Tools and isolation limits

Read-only roles always omit `bash`, `edit`, and `write`, including custom roles
that request those semantic capabilities. Writers receive only their declared
capabilities. Only the recognized unfiltered `pi-web-access` declaration enables
`web_search`, `fetch_content`, `get_search_content`, and `source_check` for
roles with `web.read` (filtered statically by `<agent-dir>/web-search.json`
when present); MCP configuration alone never enables this mapping. When the
installed `pi-web-access` package directory is resolved locally (under
`~/.pi/agent/npm/node_modules/pi-web-access`,
`.pi/npm/node_modules/pi-web-access`, or a direct `/nix/store/*` package),
install also emits `subagentOnlyExtensions: <package_dir>` on `web.read` roles
so foreground child sessions (`async: false`) load the provider while
background child sessions continue to inherit ambient extensions. If you have
older generated `.pi/agents/*.md` or `~/.pi/agent/agents/*.md` profiles that
still list the obsolete `fetch_url` tool name, regenerate them with
`agent-team install --target pi --scope user --apply --force` (or
`--scope project`). Coordinators receive `subagent` only for a recognized
`pi-subagents`
declaration supplied by install. Its loader activation and tool registration
still require runtime verification. `pi-agents-flow` satisfies the package
preflight, but its delegation tool names are unconfirmed: no guessed delegation
tool is emitted. Verify its workflow tools and manually configure the
coordinator allowlist before using that alternative.

A tool allowlist is not an OS sandbox. Pi's ordinary `--tools` allowlist does
not remove MCP tools: use `--no-mcp` or `--exclude-tools 'mcp__*'` when starting
Pi and verify how your subagent plugin configures children. Generated agent
frontmatter does not establish that these runtime flags propagate to children.
Codemode is not an OS sandbox. For recognized standard `pi-subagents` or
`pi-agents-flow` declarations, install emits conditional guidance to request
`worktree: true`, based on the reviewed plugin contract. Verify the installed
version, plugin loading, and actual child behavior before relying on this for
parallel writers; otherwise use file-disjoint ownership. Offline rendering
remains conservative. A standalone `pi-worktree` declaration or a separate
parent session worktree does not establish child isolation.

`doctor` checks `pi --version` when enabled and reports the static plugin
limitations. `models fetch --target pi` parses the native `pi --list-models`
table into provider-qualified model IDs. The table does not declare effort
options, so those remain unknown and the editor uses the configured profile's
effort levels. Empty catalogs are unavailable; malformed output and timeouts
are errors. Catalog discovery is an explicit native-client operation; unlike
render and static preflight it starts Pi, whose configured runtime environment
remains the user's responsibility. Unit fixtures do not establish native
plugin loading or model-backed delegation compatibility.
