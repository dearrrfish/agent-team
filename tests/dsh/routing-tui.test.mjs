import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUTING_NAMESPACE, ROUTING_ROLES } from '../../src/agent_team/assets/dsh/routing-contract.js';
import { registerTuiRouting } from '../../src/agent_team/assets/dsh/routing-tui.js';

function host(initialService) {
  const warnings = [];
  let activate;
  let dispose;
  let currentService;
  let loaded = true;
  const ctx = {
    inject(dependencies, callback) {
      assert.deepEqual(dependencies, ['tuiSettingsSections']);
      assert.equal(activate, undefined);
      activate = callback;
    },
  };
  registerTuiRouting(ctx);

  function announce(service) {
    if (!loaded || service === currentService) return;
    dispose?.();
    dispose = undefined;
    currentService = service;
    if (service === undefined) return;

    const child = {
      parent: ctx,
      effect(setup) { dispose = setup(); },
      logger: { warn: warning => warnings.push(warning) },
      tuiSettingsSections: { register: section => service.register(section, child) },
    };
    activate(child);
  }

  announce(initialService);

  return {
    ctx,
    warnings,
    announce,
    unload() {
      announce(undefined);
      loaded = false;
    },
  };
}

function registry() {
  const registrations = [];
  return {
    registrations,
    register(section, ctx) {
      const entry = { section, ctx, disposals: 0 };
      registrations.push(entry);
      return () => { entry.disposals += 1; };
    },
  };
}

test('waits for the optional TUI service in a child activation owned by the Host row', () => {
  const owner = host();
  const first = registry();
  const second = registry();

  assert.equal(first.registrations.length, 0);
  owner.announce(first);
  owner.announce(first);
  assert.equal(first.registrations.length, 1);
  assert.equal(first.registrations[0].ctx.parent, owner.ctx);
  assert.equal(first.registrations[0].disposals, 0);

  owner.announce(second);
  assert.equal(first.registrations[0].disposals, 1);
  assert.equal(second.registrations.length, 1);
  assert.equal(second.registrations[0].ctx.parent, owner.ctx);

  owner.announce(undefined);
  assert.equal(second.registrations[0].disposals, 1);
  owner.announce(first);
  assert.equal(first.registrations.length, 2);
  owner.unload();
  assert.equal(first.registrations[1].disposals, 1);
  owner.announce(second);
  assert.equal(second.registrations.length, 1);
  assert.equal(first.registrations.length, 2);
  assert.deepEqual(owner.warnings, []);
});

test('registration failures leave the Host activation running', () => {
  const owner = host({ register() { throw new Error('registry rejected the section'); } });
  assert.match(owner.warnings[0], /registry rejected the section/);

  const service = registry();
  owner.announce(service);
  assert.equal(service.registrations[0].ctx.parent, owner.ctx);
  owner.unload();
});

test('registers a bilingual native settings page with route and guardrail fields', () => {
  const service = registry();
  const owner = host(service);
  const { section, ctx } = service.registrations[0];

  assert.equal(ctx.parent, owner.ctx);
  assert.equal(section.ns, ROUTING_NAMESPACE);
  assert.equal(section.page.id, ROUTING_NAMESPACE);
  assert.equal(section.page.title, 'Agent Teams Role Presets');
  assert.equal(section.page.descriptions.zh, 'Agent Teams 角色预设');
  const routeFields = section.fields.filter(field => field.path[0] === 'routes');
  const guardrailFields = section.fields.filter(field => field.path[0] === 'guardrails');
  assert.deepEqual(routeFields.map(field => field.path), Object.keys(ROUTING_ROLES).map(role => ['routes', role]));
  for (const field of routeFields) {
    assert.equal(field.kind, 'text');
    assert.match(field.descriptions.zh, /\p{Script=Han}/u);
    assert.match(field.hint, /Blank clears/);
    assert.match(field.hintDescriptions.zh, /留空清除/);
    assert.equal(field.optionsSource, undefined);
  }
  assert.equal(guardrailFields.length, 11);
  assert.ok(guardrailFields.some(field => field.path[1] === 'spillMaxInlineTokens' && field.kind === 'number'));
  assert.ok(guardrailFields.some(field => field.path[1] === 'bypassAutoReviewForReadOnly' && field.kind === 'boolean'));
  owner.unload();
});

test('formats effective routes and parses atomic set and clear drafts', () => {
  const service = registry();
  const owner = host(service);
  const field = service.registrations[0].section.fields[0];
  const route = { provider: 'demo', model: 'group/fast', reasoningEffort: 'low' };

  assert.equal(field.format(undefined), '');
  assert.equal(field.format({ provider: 'demo', model: 'group/fast' }), 'demo :: group/fast');
  assert.equal(field.format(route), 'demo :: group/fast :: low');
  assert.deepEqual(field.parse(' demo ::  group/fast :: low  '), { kind: 'set', value: route });
  assert.deepEqual(field.parse(' demo::group/fast  '), {
    kind: 'set', value: { provider: 'demo', model: 'group/fast' },
  });
  assert.deepEqual(field.parse('  \t '), { kind: 'clear' });
  for (const text of ['demo', '::group/fast', 'demo::', 'demo::group/fast::', 'demo:: ::low', 'demo::group/fast::low::extra']) {
    assert.equal(field.parse(text), undefined, text);
  }

  const reserved = field.format({ provider: 'demo::alternate', model: 'group/fast' });
  assert.match(reserved, /demo::alternate/);
  assert.equal(field.parse(reserved), undefined);
  assert.equal(field.parse(field.format({ provider: 'demo' })), undefined);
  owner.unload();
});
