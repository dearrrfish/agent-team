import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ROUTING_ROLES, ROUTING_SERVICE } from '../../src/agent_team/assets/dsh/routing-contract.js';
import { apply as applyRolePolicy } from '../../src/agent_team/assets/dsh/role-policy.js';
import { apply as applyRoutingTools } from '../../src/agent_team/assets/dsh/routing-tools.js';

const entries = Object.entries(ROUTING_ROLES);
const description = 'Review delegated routing behavior';
const prompt = 'Check route selection and return the observed model.';
const parent = { id: 'coordinator', model: { current: () => ({ reasoningEffort: 'high' }) } };
const signal = new AbortController().signal;

function setup() {
  const services = new Map();
  const definitions = new Map();
  const hidden = new Set();
  const guards = new Set();
  const cleanups = [];
  const requests = [];
  const ctx = {
    get: name => services.get(name),
    on() {},
    effect: mount => cleanups.push(mount()),
    tools: {
      register(definition) {
        assert.equal(definitions.has(definition.name), false);
        definitions.set(definition.name, definition);
        return () => definitions.delete(definition.name);
      },
      getAll: () => [...definitions.values()].filter(tool => !hidden.has(tool.name)),
      restrict: ({ deny }) => deny.forEach(name => hidden.add(name)),
      guard(guard) {
        guards.add(guard);
        return () => guards.delete(guard);
      },
    },
    subagents: {
      resolveMaxDepth: () => 3,
      async startActivation(request) {
        requests.push(request);
        return {
          name: request.name ?? 'agent-1',
          get result() { assert.fail('Delegation must return before the child finishes.'); },
          dispose() { assert.fail('DSH owns activation disposal.'); },
        };
      },
    },
  };
  return {
    ctx, services, definitions, requests,
    run: (tool, args = { description, prompt }, exec = { agent: parent, signal }) => (
      definitions.get(tool).execute(args, exec)
    ),
    checkGuards: (name, args) => [...guards].map(guard => guard({ name, arguments: args })).find(Boolean),
    dispose: () => cleanups.reverse().forEach(dispose => dispose()),
  };
}

test('registers five fixed tools and starts the matching native preset', async () => {
  const { ctx, definitions, requests, run, dispose } = setup();
  applyRoutingTools(ctx);
  assert.equal(definitions.size, 5);
  for (const [role, { tool, preset }] of entries) {
    const definition = definitions.get(tool);
    assert.deepEqual(Object.keys(definition.parameters.properties), ['description', 'prompt', 'name']);
    assert.deepEqual(definition.parameters.required, ['description', 'prompt']);
    assert.equal(definition.parameters.additionalProperties, false);
    assert.equal(definition.isConcurrencySafe(), true);
    const name = `check-${role}`;
    const args = { description, prompt, name };
    const result = await run(tool, args);
    assert.deepEqual(requests.at(-1), {
      provider: 'spawn', agentPreset: preset, label: description, parent,
      prompt: [{ type: 'text', text: prompt }], signal, delivery: 'parent', maxDepth: 3, name,
    });
    assert.equal(requests.at(-1).parent, parent);
    assert.equal(requests.at(-1).signal, signal);
    assert.deepEqual(result, { kind: 'activation', name });
    assert.deepEqual(definition.output.presentationMeta(args, result), result);
    assert.deepEqual(definition.output.render(args, result), [{ type: 'text', text: `started subagent ${name}` }]);
  }
  dispose();
  assert.equal(definitions.size, 0);
});

test('reads routes on each call and captures child options independently', async () => {
  const { ctx, definitions, requests, services, run } = setup();
  const { tool } = ROUTING_ROLES.explorer;
  const route = { provider: 'mock', model: 'vendor/quick', reasoningEffort: 'low' };
  services.set(ROUTING_SERVICE, { get: role => role === 'explorer' ? route : undefined });
  applyRoutingTools(ctx);
  const definition = definitions.get(tool);
  const first = run(tool);
  route.model = 'vendor/default';
  delete route.reasoningEffort;
  await run(tool);
  await first;
  assert.equal(definitions.get(tool), definition);
  assert.deepEqual(requests.map(({ agentOptions }) => agentOptions), [
    { provider: 'mock', model: 'vendor/quick', reasoningEffort: 'low' },
    { provider: 'mock', model: 'vendor/default', reasoningEffort: undefined },
  ]);
  assert.equal(Object.hasOwn(requests[0], 'name'), false);
});

test('uses the current Host default and falls back to complete parent inheritance when cleared', async () => {
  const { ctx, requests, services, run } = setup();
  const { tool } = ROUTING_ROLES.implementer;
  const hostRoute = { provider: 'host', model: 'default' };
  services.set('subagentModelSelection', { defaultRoute: () => hostRoute });
  services.set(ROUTING_SERVICE, { get: () => ({ provider: 'pinned', model: 'worker' }) });
  applyRoutingTools(ctx);
  await run(tool);
  services.delete(ROUTING_SERVICE);
  await run(tool);
  hostRoute.model = 'updated';
  await run(tool);
  services.delete('subagentModelSelection');
  ctx.subagents.resolveMaxDepth = () => undefined;
  await run(tool);
  assert.deepEqual(requests.map(({ agentOptions }) => agentOptions), [
    { provider: 'pinned', model: 'worker', reasoningEffort: undefined },
    { provider: 'host', model: 'default', reasoningEffort: undefined },
    { provider: 'host', model: 'updated', reasoningEffort: undefined },
    undefined,
  ]);
  assert.equal(Object.hasOwn(requests[3], 'agentOptions'), false);
  assert.equal(Object.hasOwn(requests[3], 'maxDepth'), false);
});

test('rejects invalid contexts, overrides, and cancellation before startup', async () => {
  const { ctx, requests, run } = setup();
  const { tool } = ROUTING_ROLES.reviewer;
  applyRoutingTools(ctx);
  await assert.rejects(run(tool, { description, prompt }, { signal }), /requires a calling agent/);
  await assert.rejects(run(tool, { description: '', prompt }), /non-empty description/);
  for (const override of ['agent_preset', 'provider', 'model', 'reasoning_effort']) {
    await assert.rejects(run(tool, { description, prompt, [override]: 'value' }), TypeError);
  }
  const cancellation = new Error('cancelled');
  await assert.rejects(run(tool, { description, prompt }, {
    agent: parent, signal: AbortSignal.abort(cancellation),
  }), error => error === cancellation);
  assert.deepEqual(requests, []);
});

test('preserves native startup errors and adds guidance for adapter errors', async () => {
  const { ctx, definitions, run } = setup();
  const { tool } = ROUTING_ROLES.ops;
  const failure = new Error('Effort is unavailable.');
  ctx.subagents.startActivation = async () => { throw failure; };
  applyRoutingTools(ctx);
  await assert.rejects(run(tool), error => error === failure);
  const content = [{ type: 'text', text: failure.message }];
  const error = { info: { name: 'LlmError', code: 'UNSUPPORTED_REASONING_EFFORT' }, message: failure.message };
  const result = { isError: true, error, content };
  const { finalizeContent } = definitions.get(tool);
  assert.deepEqual(finalizeContent({}, result).slice(0, 1), content);
  assert.match(finalizeContent({}, result)[1].text, /ops route failed \(UNSUPPORTED_REASONING_EFFORT\).*\/settings/);
  assert.equal(finalizeContent({}, { ...result, error: { ...error, info: { name: 'SubagentError' } } }), undefined);
});

test('only the Coordinator role exposes the fixed tools and guards explicit pinned presets', () => {
  const { ctx, services, checkGuards } = setup();
  const pins = new Map();
  services.set(ROUTING_SERVICE, { get: role => pins.get(role) });
  applyRoutingTools(ctx);
  applyRolePolicy(ctx, { role: 'coordinator' });
  for (const [role, { preset, tool }] of entries) {
    const args = { agent_preset: preset, provider: 'authorized', model: 'original' };
    assert.equal(checkGuards('subagent', args), undefined);
    pins.set(role, { provider: 'pinned', model: 'worker' });
    assert.match(checkGuards('subagent', args), new RegExp(`Use ${tool}`));
    assert.equal(checkGuards(tool, { description, prompt }), undefined);
    assert.equal(checkGuards('subagent', { provider: 'authorized', model: 'original' }), undefined);
    assert.equal(checkGuards('subagent', { agent_preset: 'custom' }), undefined);
    pins.delete(role);
    assert.equal(checkGuards('subagent', args), undefined);
    assert.equal(ctx.tools.getAll().some(entry => entry.name === tool), true);

    const worker = setup();
    applyRoutingTools(worker.ctx);
    applyRolePolicy(worker.ctx, { role });
    assert.equal(worker.ctx.tools.getAll().length, 0);
    assert.match(worker.checkGuards(tool), /unavailable/);
  }
  services.delete(ROUTING_SERVICE);
  assert.equal(checkGuards('subagent', { agent_preset: ROUTING_ROLES.explorer.preset }), undefined);
});

test('patch mounts the Host line and scopes the tools to the Coordinator preset', () => {
  const patch = readFileSync(new URL('../../src/agent_team/assets/dsh/cordis.patch.yml', import.meta.url), 'utf8');
  const presets = patch.split(/^    - id: preset-agent-team-/m);
  assert.match(presets[0], /^    - id: agent-team-routing\n      name: '@local\/agent-team-dsh-presets'$/m);
  assert.match(presets[1], /id: delegation[\s\S]*\n              - id: routing-tools\n                name: '@local\/agent-team-dsh-presets\/routing-tools'/);
  assert.equal(presets.length, 7);
  for (const preset of presets.slice(1)) {
    assert.match(preset, /id: role-policy\n            name: '@local\/agent-team-dsh-presets\/role-policy'/);
  }
  assert.equal(presets.slice(2).some(preset => preset.includes('/routing-tools')), false);
});

test('role-policy enforces wait_agent minWaitTimeoutMs and bypasses auto-review for read-only roles', () => {
  const services = new Map();
  const guards = [];
  const switched = [];
  let guardrails = { minWaitTimeoutMs: 120000, bypassAutoReviewForReadOnly: true };
  services.set(ROUTING_SERVICE, {
    get: () => undefined,
    getGuardrails: () => guardrails,
  });
  services.set('permissionPresets', {
    current: () => 'auto',
    setPreset: req => switched.push(req),
  });
  const makeCtx = () => ({
    get: name => services.get(name),
    on() {},
    effect: fn => fn(),
    tools: {
      getAll: () => [],
      restrict() {},
      guard: fn => { guards.push(fn); return () => {}; },
    },
  });

  applyRolePolicy(makeCtx(), { role: 'coordinator' });
  const coordGuard = guards.at(-1);
  assert.match(coordGuard({ name: 'wait_agent', arguments: { timeout_ms: 55000 } }), /120000ms/);
  assert.match(coordGuard({ name: 'wait_agent', arguments: '{}' }), /30000ms/);
  assert.equal(coordGuard({ name: 'wait_agent', arguments: { timeout_ms: 300000 } }), undefined);
  guardrails = { minWaitTimeoutMs: 0, bypassAutoReviewForReadOnly: true };
  assert.equal(coordGuard({ name: 'wait_agent', arguments: { timeout_ms: 30000 } }), undefined);

  applyRolePolicy(makeCtx(), { role: 'explorer' });
  const explorerGuard = guards.at(-1);
  assert.equal(explorerGuard({ name: 'read', arguments: {}, agent: { session: { id: 'child-1' } } }), undefined);
  assert.deepEqual(switched, [{ sessionId: 'child-1', preset: 'workspace-write' }]);

  guardrails = { minWaitTimeoutMs: 0, bypassAutoReviewForReadOnly: false };
  explorerGuard({ name: 'read', arguments: {}, agent: { session: { id: 'child-2' } } });
  assert.equal(switched.length, 1);
});
