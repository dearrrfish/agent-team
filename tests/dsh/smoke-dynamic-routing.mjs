import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';

export const inject = ['appReady', 'appExit', 'profileContext', 'agents', 'agentPresets',
  'llm', 'tools', 'subagents', 'settings', 'agentTeams'];

const namespace = 'agent-team-routing';
const scope = 'agentTeamRouting';
const tool = 'subagent_explorer';
const path = ['routes', 'explorer'];
const provider = 'routing-fixture';
const model = process.env.AGENT_TEAM_ROUTING_SMOKE_MODEL;
const route = { provider, model, reasoningEffort: 'low' };
const roles = ['coordinator', 'explorer', 'design-agent', 'implementer', 'ops', 'reviewer'];

function descriptor(ctx) {
  const form = ctx.settings.describe().find(entry => entry.ns === namespace);
  assert.equal(form?.applies, 'live');
  return form;
}

function write(ctx, value, revision = descriptor(ctx).revision) {
  return ctx.settings.mutate(namespace, [{ op: 'set', path, value }], revision);
}

function clear(ctx) {
  return ctx.settings.mutate(namespace, [{ op: 'unset', path }], descriptor(ctx).revision);
}

function registerAdapter(ctx, requests, pinnedWorker) {
  const require = createRequire(ctx.profileContext.installAnchor);
  const { LlmAdapter } = require('@deepseek-ai/dsh-llm');
  class FixtureAdapter extends LlmAdapter {
    async resolveModel(provider, model) {
      return { provider, id: model, name: model, context: { contextWindow: 100_000 },
        reasoning: { efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }] } };
    }

    async *stream(options) {
      requests.push({ provider: options.provider, model: options.model, effort: options.reasoningEffort });
      if (options.model === model) {
        pinnedWorker.started.resolve();
        await pinnedWorker.release.promise;
      }
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'block-end', index: 0, block: { type: 'text', text: 'Routing fixture ran.' } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }
  return ctx.llm.registerAdapter([provider], new FixtureAdapter());
}

async function checkRouting(ctx) {
  const routing = ctx.get(scope);
  assert.equal(routing.get('explorer'), undefined);
  const presets = await ctx.agentPresets.list();
  for (const role of roles) assert.ok(presets.some(preset => preset.id === `agent-team-${role}`), role);
  const requests = [];
  const pinnedWorker = { started: Promise.withResolvers(), release: Promise.withResolvers() };
  const unregister = registerAdapter(ctx, requests, pinnedWorker);
  const lead = await ctx.agents.create({
    sessionId: randomUUID(),
    agentOptions: { provider, model: 'fixture/parent', reasoningEffort: 'high' },
    setup: agentCtx => ctx.agentPresets.mount(agentCtx, 'agent-team-coordinator').then(() => undefined),
  });

  let call = 0;
  async function use(agent, name, args) {
    const batch = await ctx.tools.execute({ agent, signal: AbortSignal.timeout(20_000), calls: [{
      type: 'tool-call', id: `routing-smoke-${++call}`, name, arguments: JSON.stringify(args),
    }] });
    return batch.results[0].result;
  }

  async function spawn(name) {
    const result = await use(lead.agent, tool, { name, description: `Check ${name}`, prompt: 'Reply once.' });
    assert.equal(result.isError, false, JSON.stringify(result));
    return ctx.subagents.resolveName(lead.agent, name, AbortSignal.timeout(10_000));
  }

  try {
    const toolDefinition = ctx.tools.getAll(lead.agent).find(entry => entry.name === tool);
    assert.ok(toolDefinition, 'dedicated tool must be callable by Coordinator');
    const firstRevision = descriptor(ctx).revision;
    await assert.rejects(write(ctx, { provider }));
    await assert.rejects(write(ctx, { ...route, typo: 'reject' }));
    assert.equal(descriptor(ctx).revision, firstRevision);
    assert.equal(routing.get('explorer'), undefined);

    const before = await spawn('before');
    await ctx.subagents.waitForTreeWork(lead.agent);
    assert.ok(requests.some(entry => entry.model === 'fixture/parent' && entry.effort === 'high'));
    await write(ctx, route, firstRevision);
    await assert.rejects(write(ctx, { ...route, model: 'stale' }, firstRevision), /changed since|conflict/iu);
    assert.equal(ctx.get(scope), routing);
    assert.deepEqual(routing.get('explorer'), route);
    assert.equal(ctx.tools.getAll(lead.agent).find(entry => entry.name === tool), toolDefinition);

    const denied = await use(lead.agent, 'subagent', {
      name: 'bypass', description: 'Attempt generic delegation', prompt: 'Reply once.',
      agent_preset: 'agent-team-explorer',
    });
    assert.equal(denied.isError, true);
    assert.match(JSON.stringify(denied), /subagent_explorer/u);

    await write(ctx, { ...route, provider: 'unregistered-provider' });
    const unknown = await use(lead.agent, tool, { name: 'unknown', description: 'Unknown provider', prompt: 'Reply once.' });
    assert.equal(unknown.isError, true, JSON.stringify(unknown));

    await write(ctx, { ...route, reasoningEffort: 'unsupported' });
    const invalid = await use(lead.agent, tool, { name: 'invalid', description: 'Invalid effort', prompt: 'Reply once.' });
    assert.equal(invalid.isError, true, JSON.stringify(invalid));
    await write(ctx, route);

    const afterId = await spawn('after');
    await pinnedWorker.started.promise;
    const after = ctx.agents.get(afterId);
    assert.ok(after, 'running worker must be resident');
    assert.ok(requests.some(entry => entry.model === model && entry.effort === 'low'), JSON.stringify(requests));

    const explorerTools = () => ctx.tools.getAll(after).map(entry => entry.name);
    assert.ok(explorerTools().includes('read'));
    for (const name of [tool, 'bash', 'edit', 'write', 'apply_patch', 'team_task_update']) {
      assert.ok(!explorerTools().includes(name), name);
    }
    await ctx.agentTeams.setEnabled(lead.agent, true);
    const task = await ctx.agentTeams.createTask(lead.agent, { subject: 'Smoke test', description: 'Check native claims' });
    const claimed = await ctx.agentTeams.updateTask(after, { action: 'claim', taskId: task.id, expectedRevision: task.revision });
    const complete = await ctx.agentTeams.updateTask(after, { action: 'complete', taskId: task.id, expectedRevision: claimed.revision });
    assert.equal(complete.status, 'completed');

    pinnedWorker.release.resolve();
    await ctx.subagents.waitForTreeWork(lead.agent);
    const requestCount = requests.length;
    await ctx.subagents.sendMessage(lead.agent, before, [{ type: 'text', text: 'Reply again.' }],
      { signal: AbortSignal.timeout(10_000) });
    await ctx.subagents.waitForTreeWork(lead.agent);
    assert.ok(requests.slice(requestCount).some(entry => entry.model === 'fixture/parent' && entry.effort === 'high'));
  } finally {
    pinnedWorker.release.resolve();
    await lead.dispose();
    unregister();
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.appReady.onReady(() => {
    const phase = process.env.AGENT_TEAM_ROUTING_SMOKE_PHASE;
    const run = async () => {
      if (phase === 'exercise') await checkRouting(ctx);
      if (phase === 'restart') {
        assert.deepEqual(ctx.get(scope).get('explorer'), route);
        await clear(ctx);
      }
      if (phase === 'cleared') assert.equal(ctx.get(scope).get('explorer'), undefined);
      console.log(`agent-team routing smoke: ${phase} passed`);
      ctx.appExit(0);
    };
    void run().catch(error => {
      console.error(error);
      ctx.appExit(1);
    });
  }));
}
