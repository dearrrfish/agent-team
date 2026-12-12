# Agent Teams role presets for DeepSeek Harness

This bundle provides six Agent Teams role presets and shared skills for DSH
`^0.3.0-alpha.1`. Use a profile with the agent preset registry and its native
Team, delegation, and skill services. Keep the generated directory at a stable
path when linking it as an installed bundle.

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
3. Check that `subagent` exposes `agent_preset` with the five worker presets,
    and set it explicitly on each call. Give each child its own instance name
    and include the shared task ID in the prompt. Verify that the child can
    claim and complete the task and that read-only roles expose no file
    mutation tools.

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

To roll back, uninstall this bundle in DSH. Open a fresh session to verify the
configuration. Existing run and task records need no migration.
