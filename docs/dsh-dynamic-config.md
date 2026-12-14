# Dynamic preset configuration on DSH

Feasibility decision pack for configuring the Agent Teams presets from inside
DSH instead of editing the bundle patch. Verified against DSH `0.3.0-alpha.1`
and dsh-TUI `0.20.2`. This is a historical feasibility study; routing has since
shipped. See [DSH integration](dsh.md#set-a-workers-startup-model) for current
operation and limitations.

## Question

Can a user change per-role routing (provider, model, reasoning effort) for
`agent-team-coordinator` and its workers without editing YAML, and have the
change take effect without restarting the session — on both the `web` and
`dsh-tui` profiles?

## Answer

Yes. One Host row with volatile configuration serves both frontends, and the
same values persist per profile. Two capabilities differ:

| Capability | Web profile | TUI profile |
| --- | --- | --- |
| Native editable form | Needs a small `dsh.client` half | Native, no UI code |
| Where it appears | Plugins page, row **Configure** | `/settings` |
| Save path | `settings.mutate` → ConfigEditor | `settings.mutate` → ConfigEditor |
| Applies to | Next delegation | Next delegation |

A Host Config schema alone produces no form on either frontend. The Web
Plugins page renders only contributed forms, so a bundle must ship a client
half. The TUI renders a form for any section a live plugin registers, so the
same Host plugin needs only a descriptor there.

## Facts established by the spike

A throwaway bundle row `agent-team-routing-spike` with one volatile field
group (`routes.explorer.{provider,model,reasoningEffort}`) was installed into
two disposable profiles, `web` and `audit-tui`.

- `settings.describe()` reports the namespace with `applies: 'live'` in both
  profiles.
- The TUI section registered from the plugin row's own context lists its three
  fields. Registration must come from the plugin activation; a root context is
  refused with `tuiSettingsSections.register requires a non-root calling
  activation`.
- A write that names only `provider` is rejected; the stored value and the
  live Config stay unchanged. A stale revision is rejected with
  `changed since it was read`.
- After a successful write the plugin instance identity is unchanged, which
  confirms an in-place volatile update rather than a remount.
- A live Coordinator Agent composed from the same preset used the edited route
  on its **next** native spawn; a child started before the edit kept its own
  route.
- The values survived a process restart, and each profile stored its own copy
  in `$DSH_HOME/profiles/<profile>/cordis.patch.yml`.

Enforcement was then tested separately: the same row registered a
`subagent_explorer` tool whose `agentOptions` came from the volatile route.

- The tool re-registered on `loader/volatile-update`; the new child used the
  newly pinned model without a restart.
- The Coordinator's role policy had to allow the new tool name. Without
  `extraToolPrefixes: ['subagent_']` the policy denied it, and the tool never
  appeared in the Coordinator's catalog.

## Constraints

- Only fields declared `.volatile()` are exposed and writable through
  `settings.mutate`. Ordinary fields require a ConfigEditor edit and remount
  the plugin.
- A preset declaration has no model field. Routing belongs to the delegation
  tool, so configuration must reach the child through tool arguments or
  tool-configured `agentOptions`.
- `tools/execute` wrappers may replace only `exec.signal`; call arguments are
  immutable, so a wrapper cannot inject a route into an existing `subagent`
  call.
- The TUI field vocabulary is `text`, `number`, `boolean`, and `select`, with
  optional groups and pages. Arrays of objects cannot be edited there, so a
  per-role map must be a dict of scalar fields. `optionsSource: 'effort'` reads
  the current session's route, not each worker's route.
- Web needs a `dsh.client` module; the shipped bundle now includes one.
- Values are per profile. Sharing one policy across `web` and `dsh-tui` needs a
  deliberate shared layer, not an automatic side effect.
- `agent-team dsh install` defaults to `web`; the TUI profile is `dsh-tui`.

## Options

| Option | Dynamic edit | Enforcement | Effort | Risk |
| --- | --- | --- | --- | --- |
| A. Prompt guidance only | Yes | Soft | Low | Model may omit or ignore the route |
| B. Volatile routes + generated pinned spawn tools | Yes | Hard | Medium | More tools in the catalog; policy must allow the prefix |
| C. Configure DSH's own `subagentModelSelection` | Yes | Host-wide only | Low | One default route for every worker, no per-role values |
| D. Rewrite the bundle patch on save | Yes | Hard | Medium | Duplicates ConfigEditor; fights profile layering |

Option C cannot express per-role routes. Option D reimplements an owned seam.
Option A is a useful fallback for profiles without the Host plugin.

## Recommended path: Option B

1. Add one Host row `agent-team-routing` to the bundle patch with volatile
   Config: `enabled`, `roles.<id>.{provider,model,effort}` for the five worker
   roles, plus an optional `defaults` block. Flat scalars only.
2. The Host plugin validates routes against the live LLM catalog, registers a
   per-role spawn tool (`subagent_<role>`) with `agentOptions` taken from the
   route, and re-registers on `loader/volatile-update`. An empty route keeps
   today's inheriting behavior.
3. Add `extraToolPrefixes: ['subagent_']` to the Coordinator role policy so
   generated tools survive the allowlist, and remove the pinned roles from the
   generic `agent_preset` enum when a route is configured.
4. Register a TUI section over the same namespace. No TUI-specific code.
5. Ship a small Web client half that registers `plugins.row.config` for
   `@local/agent-team-dsh-presets#agent-team-routing` and binds
   `ctx.configForms.get('agent-team-routing')`. Reuse the shared settings form
   primitives; do not reimplement chrome or writes.
6. Keep the prompt section from Option A for profiles without the Host plugin,
   and document the manual `cordis.patch.yml` fallback.

Sequencing: Host row and TUI section first (usable on both profiles
immediately), then the Web client half, then route validation against the live
catalog. Each step is independently shippable.

## Verification for implementation

- Both profiles: edit a role route, confirm the next child uses it and an
  already-running child does not.
- Reject an unknown provider/model and confirm the stored value is unchanged.
- Confirm a stale revision is refused and the file keeps its previous content.
- Restart each profile and confirm the value persists in that profile only.
- Confirm read-only roles still lack write tools after the change.

## Open questions

- Whether the Web client half should also expose route discovery from the live
  model catalog rather than free-text provider/model fields.
- Whether a shared home-layer policy is worth the loss of per-profile values.
