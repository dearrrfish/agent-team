#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || $1 != --profile || ( $2 != web && $2 != dsh-tui ) ]]; then
  printf 'Usage: bash %s --profile {web|dsh-tui}\n' "$0" >&2
  exit 2
fi

profile=$2
repo=$(realpath "$(dirname "$0")/../..")
lab=$(mktemp -d '/tmp/agent-team routing.XXXXXX')
printf 'DSH %s, profile %s, test files %s\n' "$(dsh --version)" "$profile" "$lab"
export DSH_HOME="$lab/dsh"
export DSH_TELEMETRY_DISABLED=1
export AGENT_TEAM_ROUTING_SMOKE_MODEL="fixture/$profile"

if [[ -n ${AGENT_TEAM_SMOKE_BUNDLE:-} ]]; then
  bundle=$(realpath "$AGENT_TEAM_SMOKE_BUNDLE")
else
  bundle="$lab/bundle"
  PYTHONPATH="$repo/src" python3 -m agent_team dsh scaffold --output "$bundle"
fi
if [[ $profile == dsh-tui ]]; then
  dsh plugin --profile "$profile" add "${AGENT_TEAM_SMOKE_TUI_SPEC:-@deepseek-harness-tui/dsh-tui@0.21.1}"
fi
dsh plugin --profile "$profile" add "file:$bundle"

node --input-type=module - "$repo/tests/dsh/smoke-dynamic-routing.mjs" "$lab/probe.yml" "$profile" <<'JS'
import { writeFileSync } from 'node:fs';
const [, , probe, output, profile] = process.argv;
const patch = [{ insert: [{ id: 'agent-team-routing-smoke', name: probe }] }];
if (profile === 'dsh-tui') patch.push({ id: 'dsh-tui', disabled: true });
writeFileSync(output, JSON.stringify(patch));
JS

args=()
if [[ $profile == web ]]; then args=(--no-open --port 0); fi
for phase in exercise restart cleared; do
  log="$lab/$phase.log"
  if ! AGENT_TEAM_ROUTING_SMOKE_PHASE="$phase" timeout 75s \
    dsh --profile "$profile" --patch "$lab/probe.yml" "${args[@]}" >"$log" 2>&1; then
    printf 'Host smoke failed in %s. Log: %s\n' "$phase" "$log" >&2
    exit 1
  fi
  if ! grep -Fx "agent-team routing smoke: $phase passed" "$log"; then
    printf 'Host smoke did not finish. Log: %s\n' "$log" >&2
    exit 1
  fi
done

printf 'Host checks passed. For interactive settings in this disposable profile, run:\n'
printf 'DSH_HOME=%q DSH_TELEMETRY_DISABLED=1 dsh --profile %q' "$DSH_HOME" "$profile"
for arg in "${args[@]}"; do printf ' %q' "$arg"; done
printf '\n'
