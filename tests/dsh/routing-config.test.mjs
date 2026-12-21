import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_GUARDRAILS, PRUNE_MARKER_LENGTH, ROUTING_NAMESPACE, ROUTING_ROLES, ROUTING_SERVICE,
  createRoutingConfig, createRoutingService,
} from '../../src/agent_team/assets/dsh/routing-contract.js';

// Use the real Schemastery in the runtime probe. Here the schema factory can
// exercise the strict wrapper while the final validation call stays observable.
function routingSchemaFixture(result = input => ({ value: input })) {
  const inputs = [];
  function schema(type, dict, meta = {}) {
    return {
      type, dict, meta,
      pattern: pattern => schema(type, dict, { ...meta, pattern }),
      step: step => schema(type, dict, { ...meta, step }),
      min: min => schema(type, dict, { ...meta, min }),
      max: max => schema(type, dict, { ...meta, max }),
      required: () => schema(type, dict, { ...meta, required: true }),
      default: value => schema(type, dict, { ...meta, default: value }),
      volatile: () => schema(type, dict, { ...meta, volatile: true }),
      '~standard': {
        version: 1,
        vendor: 'schemastery-test',
        validate(input) {
          inputs.push(input);
          return result(input);
        },
      },
    };
  }
  const config = createRoutingConfig({
    object: dict => schema('object', dict, { default: {} }),
    string: () => schema('string'),
    number: () => schema('number'),
    boolean: () => schema('boolean'),
  });
  return { config, inputs, validate: config['~standard'].validate };
}

test('defines the namespace, lookup service, and five frozen role mappings', () => {
  assert.equal(ROUTING_NAMESPACE, 'agent-team-routing');
  assert.equal(ROUTING_SERVICE, 'agentTeamRouting');
  assert.deepEqual(ROUTING_ROLES, {
    explorer: { preset: 'agent-team-explorer', tool: 'subagent_explorer' },
    'design-agent': { preset: 'agent-team-design-agent', tool: 'subagent_design_agent' },
    implementer: { preset: 'agent-team-implementer', tool: 'subagent_implementer' },
    ops: { preset: 'agent-team-ops', tool: 'subagent_ops' },
    reviewer: { preset: 'agent-team-reviewer', tool: 'subagent_reviewer' },
  });
  assert.ok(Object.isFrozen(ROUTING_ROLES));
  for (const route of Object.values(ROUTING_ROLES)) assert.ok(Object.isFrozen(route));
});

test('declares the default volatile routes object and required fields for each role', () => {
  const { config, validate } = routingSchemaFixture();
  const { routes } = config.dict;
  assert.equal(routes.type, 'object');
  assert.deepEqual(routes.meta, { default: {}, volatile: true });
  assert.deepEqual(Object.keys(routes.dict), Object.keys(ROUTING_ROLES));
  for (const role of Object.values(routes.dict)) {
    assert.equal(role.type, 'object');
    assert.equal(role.meta.default, undefined);
    assert.deepEqual(Object.keys(role.dict), ['provider', 'model', 'reasoningEffort']);
    assert.equal(role.dict.provider.meta.required, true);
    assert.equal(role.dict.model.meta.required, true);
    assert.equal(role.dict.reasoningEffort.meta.required, undefined);
  }
  assert.deepEqual(validate(), { value: {} });
  assert.deepEqual(validate({ routes: {} }), { value: { routes: {} } });
});

test('normalizes route IDs before Standard Schema validation without mutating input', () => {
  const { validate } = routingSchemaFixture();
  const input = { routes: {
    explorer: { provider: ' local ', model: '\tgroup/fast ', reasoningEffort: ' low ' },
    reviewer: { provider: 'remote', model: 'group/review' },
  } };
  assert.deepEqual(validate(input), { value: { routes: {
    explorer: { provider: 'local', model: 'group/fast', reasoningEffort: 'low' },
    reviewer: { provider: 'remote', model: 'group/review' },
  } } });
  assert.equal(input.routes.explorer.provider, ' local ');
});

test('reports unknown fields and invalid values before Schemastery normalizes them', () => {
  const { validate, inputs } = routingSchemaFixture();
  const valid = { provider: 'local', model: 'group/fast' };
  const cases = [
    [{ enabled: true }, ['enabled']],
    [{ routes: { explorerr: valid } }, ['routes', 'explorerr']],
    [{ routes: JSON.parse('{"__proto__":{}}') }, ['routes', '__proto__']],
    [{ routes: { explorer: { ...valid, effort: 'low' } } }, ['routes', 'explorer', 'effort']],
    [{ routes: { explorer: { ...valid, provider: '  ' } } }, ['routes', 'explorer', 'provider']],
    [{ routes: { explorer: { ...valid, model: 42 } } }, ['routes', 'explorer', 'model']],
    [{ routes: { explorer: { ...valid, reasoningEffort: null } } }, ['routes', 'explorer', 'reasoningEffort']],
    [{ routes: { explorer: null } }, ['routes', 'explorer']],
    [{ routes: [] }, ['routes']],
    [null, []],
  ];
  for (const [input, path] of cases) {
    assert.deepEqual(validate(input).issues?.map(issue => issue.path), [path]);
  }
  assert.deepEqual(inputs, []);
});

test('propagates required-field failures from Schemastery for incomplete routes', () => {
  const issues = [{ path: ['routes', 'explorer', 'model'], message: 'missing required value' }];
  const { validate, inputs } = routingSchemaFixture(() => ({ issues }));
  assert.deepEqual(validate({ routes: { explorer: { provider: ' local ' } } }), { issues });
  assert.deepEqual(inputs, [{ routes: { explorer: { provider: 'local' } } }]);
});

test('returns detached snapshots and reads the volatile routes on every lookup', () => {
  let current = {};
  const service = createRoutingService({ get: () => current });
  assert.ok(Object.isFrozen(service));
  assert.equal(service.get('explorer'), undefined);
  assert.equal(service.get('toString'), undefined);

  current = { explorer: { provider: 'local', model: 'group/fast' } };
  const snapshot = service.get('explorer');
  assert.deepEqual(snapshot, current.explorer);
  assert.equal(Object.hasOwn(snapshot, 'reasoningEffort'), false);
  snapshot.model = 'changed-by-consumer';
  assert.equal(service.get('explorer').model, 'group/fast');

  current = { explorer: { provider: 'remote', model: 'group/review', reasoningEffort: 'high' } };
  assert.deepEqual(service.get('explorer'), current.explorer);
  assert.equal(snapshot.model, 'changed-by-consumer');
  current = {};
  assert.equal(service.get('explorer'), undefined);
});

test('declares volatile guardrails defaults, validates invariants, and notifies subscribers', () => {
  const { config, validate } = routingSchemaFixture();
  assert.deepEqual(config.dict.guardrails.meta, { default: {}, volatile: true });
  assert.deepEqual(validate({ guardrails: { coordinatorThresholdRatio: 0.4, spillMaxInlineTokens: 0 } }), {
    value: { guardrails: { coordinatorThresholdRatio: 0.4, spillMaxInlineTokens: 0 } },
  });
  assert.equal(validate({ guardrails: { retainRatio: 0.35 } }).issues?.[0].path.join('.'), 'guardrails.retainRatio');
  assert.equal(validate({ guardrails: { prunerHeadChars: 8192 } }).issues?.[0].path.join('.'), 'guardrails.prunerThresholdChars');
  assert.equal(validate({ guardrails: { minWaitTimeoutMs: 1.5 } }).issues?.[0].path.join('.'), 'guardrails.minWaitTimeoutMs');
  assert.equal(validate({ guardrails: { bypassAutoReviewForReadOnly: 'yes' } }).issues?.[0].path.join('.'), 'guardrails.bypassAutoReviewForReadOnly');
  assert.equal(validate({ guardrails: { unknownField: 1 } }).issues?.[0].path.join('.'), 'guardrails.unknownField');
  assert.equal(PRUNE_MARKER_LENGTH, 38);

  let currentGuardrails = { coordinatorThresholdRatio: 0.42 };
  const listeners = new Set();
  const service = createRoutingService(
    { get: () => ({}) },
    { get: () => currentGuardrails },
    fn => { listeners.add(fn); return () => listeners.delete(fn); },
  );
  assert.equal(service.getGuardrails().coordinatorThresholdRatio, 0.42);
  assert.equal(service.getGuardrails().workerThresholdRatio, DEFAULT_GUARDRAILS.workerThresholdRatio);
  assert.ok(Object.isFrozen(service.getGuardrails()));

  let seen = 0;
  const off = service.subscribe(() => { seen += 1; });
  for (const fn of listeners) fn();
  assert.equal(seen, 1);
  off();
  for (const fn of listeners) fn();
  assert.equal(seen, 1);
});
