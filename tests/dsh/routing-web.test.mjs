import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const assets = new URL('../../src/agent_team/assets/dsh/', import.meta.url);
const artifact = readFileSync(new URL('client.js', assets), 'utf8');
const en = JSON.parse(readFileSync(new URL('locale/en.json', assets), 'utf8')).routing;
const zh = JSON.parse(readFileSync(new URL('locale/zh.json', assets), 'utf8')).routing;
const slot = 'plugins.row.config';
const namespace = 'agent-team-routing';
const packageName = '@local/agent-team-dsh-presets';

function harness({ writable = true, base = {}, user = {} } = {}) {
  const hooks = [];
  const effects = [];
  const calls = [];
  let cursor = 0;
  let subscription;
  let served = false;
  let watcher;
  let disposeRegistration;
  let entry;
  let module;
  let dictionaries;
  let snapshot;
  let outcome;

  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useRef(initial) {
      const index = cursor++;
      hooks[index] ??= { current: initial };
      return hooks[index];
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = initial;
      return [hooks[index], update => {
        hooks[index] = typeof update === 'function' ? update(hooks[index]) : update;
      }];
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      subscription ??= subscribe(() => {});
      return getSnapshot();
    },
  };

  function update(revision, routes) {
    snapshot = { status: 'ready', writable, revision, base: { routes: base }, user: routes ? { routes } : {}, value: { routes: routes ?? base } };
  }
  update(0, Object.keys(user).length ? user : undefined);

  const form = {
    getSnapshot: () => snapshot,
    subscribe: listener => {
      assert.equal(typeof listener, 'function');
      return () => { subscription = undefined; };
    },
    async mutate(operations, revision) {
      const ops = structuredClone(operations);
      calls.push({ ops, revision });
      if (outcome) return outcome();
      if (revision !== snapshot.revision) return false;
      const next = { ...snapshot.value.routes };
      for (const { op, path: [root, role], value } of ops) {
        assert.equal(root, 'routes');
        if (op === 'set') next[role] = value;
        else if (Object.hasOwn(base, role)) next[role] = base[role];
        else delete next[role];
      }
      update(revision + 1, next);
      return true;
    },
  };

  function setServed(value) {
    served = value;
    if (served && watcher && !disposeRegistration) disposeRegistration = watcher(new Set([namespace]));
    if (!served && disposeRegistration) {
      disposeRegistration();
      disposeRegistration = undefined;
    }
  }

  runInNewContext(artifact, { window: { __ModuleLoader__: { load: registration => { module = registration; } } } });
  assert.equal(module.id, packageName);
  const plugin = module.factory(id => {
    assert.equal(id, 'react');
    return react;
  });
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'configForms']);
  plugin.apply({
    effect: effect => effects.push(effect()),
    locale: {
      register(ns, registered) {
        assert.equal(ns, namespace);
        dictionaries = structuredClone(registered);
        return () => { dictionaries = undefined; };
      },
    },
    configForms: {
      get(ns) {
        assert.equal(ns, namespace);
        return form;
      },
      whileServed(namespaces, register) {
        assert.deepEqual(Array.from(namespaces), [namespace]);
        watcher = register;
        setServed(served);
        return () => { watcher = undefined; setServed(false); };
      },
    },
    slots: {
      inject(name, register) {
        assert.equal(name, slot);
        return register();
      },
      register(options, renderer) {
        assert.equal(entry, undefined);
        assert.deepEqual(structuredClone(options), { name: slot, key: `${packageName}#${namespace}`, locale: namespace });
        entry = renderer;
        return () => { entry = undefined; subscription?.(); hooks.length = 0; };
      },
    },
  });

  function slotView(view, locale) {
    return entry({ view, t: key => {
      assert.ok(Object.hasOwn(dictionaries[locale], key), `missing ${locale} translation for ${key}`);
      return dictionaries[locale][key];
    } });
  }

  function render(locale = 'en') {
    const component = slotView('page', locale);
    cursor = 0;
    return component.type(component.props);
  }

  return {
    calls, setServed, render, update,
    get entry() { return entry; },
    get dictionaries() { return dictionaries; },
    snapshot: () => snapshot,
    summary: locale => slotView('summary', locale),
    fail: next => { outcome = next; },
    dispose: () => effects.reverse().forEach(off => off()),
    change(name, value) { select(render(), 'input', node => node.props.name === name).props.onChange({ target: { value } }); },
    click(label, root = render()) { select(root, 'button', node => text(node) === label).props.onClick(); },
    apply: () => render().props.onSubmit({ preventDefault() {} }),
  };
}

function nodes(root, type) {
  if (!root || typeof root !== 'object') return [];
  return [...(root.type === type ? [root] : []), ...root.children.flatMap(child => nodes(child, type))];
}

function select(root, type, predicate) {
  const node = nodes(root, type).find(predicate);
  assert.ok(node, `missing ${type}`);
  return node;
}

function text(node) {
  if (!node) return '';
  return typeof node === 'string' ? node : node.children.map(text).join(' ');
}

test('lazy factory registers a localized row only while the namespace is served', () => {
  const ui = harness();
  assert.equal(ui.entry, undefined);
  assert.deepEqual(ui.dictionaries, { en, zh });
  ui.setServed(true);
  assert.equal(ui.summary('en'), en.summary);
  assert.equal(ui.summary('zh'), zh.summary);
  assert.deepEqual(nodes(ui.render('zh'), 'legend').map(text), [zh.explorer, zh['design-agent'], zh.implementer, zh.ops, zh.reviewer]);
  assert.equal(nodes(ui.render(), 'input').length, 15);
  ui.setServed(false);
  assert.equal(ui.entry, undefined);
  ui.setServed(true);
  assert.ok(ui.entry);
  ui.dispose();
  assert.equal(ui.entry, undefined);
  assert.equal(ui.dictionaries, undefined);
});

test('Apply submits new routes and a staged Clear in one mutation with the served revision', async () => {
  const inherited = { provider: 'inherited', model: 'group/default' };
  const ui = harness({ base: { explorer: inherited }, user: { explorer: { provider: 'override', model: 'group/old' } } });
  ui.setServed(true);
  const explorer = select(ui.render(), 'fieldset', node => text(node).startsWith(en.explorer));
  ui.click(en.clear, explorer);
  assert.equal(select(ui.render(), 'input', node => node.props.name === 'explorer.model').props.value, 'group/default');
  ui.change('design-agent.provider', ' custom ');
  ui.change('design-agent.model', ' group/fast ');
  ui.change('reviewer.provider', 'custom');
  ui.change('reviewer.model', 'group/review');
  ui.change('reviewer.reasoningEffort', ' high ');
  assert.deepEqual(ui.calls, []);
  await ui.apply();
  assert.deepEqual(ui.calls, [{ revision: 0, ops: [
    { op: 'unset', path: ['routes', 'explorer'] },
    { op: 'set', path: ['routes', 'design-agent'], value: { provider: 'custom', model: 'group/fast' } },
    { op: 'set', path: ['routes', 'reviewer'], value: { provider: 'custom', model: 'group/review', reasoningEffort: 'high' } },
  ] }]);
  assert.deepEqual(ui.snapshot().value.routes.explorer, inherited);
  assert.deepEqual(ui.snapshot().user.routes.explorer, inherited);
  const cleared = select(ui.render(), 'fieldset', node => text(node).startsWith(en.explorer));
  assert.equal(select(cleared, 'button', node => text(node) === en.clear).props.disabled, true);
  assert.ok(text(ui.render()).includes(en.saved));
  ui.change('reviewer.reasoningEffort', '');
  await ui.apply();
  assert.deepEqual(ui.calls[1], { revision: 1, ops: [
    { op: 'set', path: ['routes', 'reviewer'], value: { provider: 'custom', model: 'group/review' } },
  ] });
});

test('a conflict reveals the recovered route and preserves the draft until explicit review', async () => {
  const ui = harness({ user: { explorer: { provider: 'my-provider', model: 'group/old' } } });
  ui.setServed(true);
  ui.change('explorer.model', 'group/draft');
  ui.fail(() => {
    ui.update(1, { explorer: { provider: 'other-provider', model: 'group/remote' } });
    return false;
  });
  await ui.apply();
  const page = ui.render();
  assert.equal(ui.calls[0].revision, 0);
  assert.ok(text(page).includes(en.conflict));
  assert.ok(text(page).includes('other-provider · group/remote'));
  assert.equal(select(page, 'input', node => node.props.name === 'explorer.model').props.value, 'group/draft');
  await ui.apply();
  assert.equal(ui.calls.length, 1);
  ui.click(en.review);
  ui.fail(undefined);
  await ui.apply();
  assert.equal(ui.calls[1].revision, 1);
  assert.equal(ui.snapshot().value.routes.explorer.model, 'group/draft');
});

test('invalid and read-only forms cannot write and unsaved routes can be discarded', async () => {
  const ui = harness();
  ui.setServed(true);
  ui.change('ops.provider', 'custom');
  assert.ok(text(ui.render()).includes(en.invalid));
  await ui.apply();
  assert.deepEqual(ui.calls, []);
  ui.click(en.clear, select(ui.render(), 'fieldset', node => text(node).startsWith(en.ops)));
  assert.equal(select(ui.render(), 'input', node => node.props.name === 'ops.provider').props.value, '');
  const readOnly = harness({ writable: false });
  readOnly.setServed(true);
  const page = readOnly.render();
  assert.ok(text(page).includes(en.readOnly));
  assert.ok(nodes(page, 'fieldset').every(node => node.props.disabled));
  await readOnly.apply();
  assert.deepEqual(readOnly.calls, []);
});

test('refusals and transport failures preserve the draft and pending writes are not duplicated', async () => {
  const ui = harness();
  ui.setServed(true);
  ui.change('reviewer.provider', 'my-provider');
  ui.change('reviewer.model', 'group/review');
  let finish;
  ui.fail(() => new Promise(resolve => { finish = resolve; }));
  const pending = ui.apply();
  assert.ok(text(ui.render()).includes(en.applying));
  await ui.apply();
  assert.equal(ui.calls.length, 1);
  finish(false);
  await pending;
  assert.ok(text(ui.render()).includes(en.failed));
  ui.fail(() => { throw new Error('transport details'); });
  await ui.apply();
  assert.ok(text(ui.render()).includes(en.failed));
  assert.ok(!text(ui.render()).includes('transport details'));
  assert.equal(select(ui.render(), 'input', node => node.props.name === 'reviewer.model').props.value, 'group/review');
  ui.click(en.discard);
  assert.equal(select(ui.render(), 'input', node => node.props.name === 'reviewer.model').props.value, '');
});
