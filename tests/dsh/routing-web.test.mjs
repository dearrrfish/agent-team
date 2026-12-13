import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const assets = new URL('../../src/agent_team/assets/dsh/', import.meta.url);
const artifact = readFileSync(new URL('client.js', assets), 'utf8');
const en = JSON.parse(readFileSync(new URL('locale/en.json', assets), 'utf8')).routing;
const zh = JSON.parse(readFileSync(new URL('locale/zh.json', assets), 'utf8')).routing;
const slot = 'plugins.row.config';
const namespace = 'agent-team-routing';
const packageName = '@local/agent-team-dsh-presets';

test('each role resolves its preset and metadata without resolving a JavaScript icon', () => {
  const resolve = createRequire(new URL('package.json', assets)).resolve;
  for (const role of ['coordinator', 'explorer', 'design-agent', 'implementer', 'ops', 'reviewer']) {
    const preset = `${packageName}/preset/${role}`;
    assert.equal(resolve(preset), fileURLToPath(new URL('preset.js', assets)));
    for (const language of ['en', 'zh']) {
      const metadata = JSON.parse(readFileSync(resolve(`${preset}/locale/${language}.json`), 'utf8'));
      assert.ok(metadata.meta.title);
      assert.ok(metadata.meta.description);
    }
    assert.throws(() => resolve(`${preset}/icon`), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  }
});

function harness({ writable = true, base = {}, user = {}, catalog, modelSelection } = {}) {
  const hooks = [];
  const effects = [];
  const calls = [];
  let cursor = 0;
  const listeners = new Map();
  const observable = value => ({ subscribe: () => () => {}, getSnapshot: () => value });
  let served = false;
  let watcher;
  let disposeRegistration;
  let entry;
  let settings;
  let activeLocale = 'en';
  let module;
  let dictionaries;
  const presetDictionaries = {};
  let snapshot;
  let outcome;

  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useId: () => 'test-form',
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
    useEffect(effect) {
      const index = cursor++;
      hooks[index] ??= effect() ?? (() => {});
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      const index = cursor++;
      hooks[index] ??= subscribe(() => {});
      return getSnapshot();
    },
  };

  function update(revision, routes) {
    snapshot = { status: 'ready', writable, revision, base: { routes: base }, user: routes ? { routes } : {}, value: { routes: { ...base, ...routes } } };
  }
  update(0, Object.keys(user).length ? user : undefined);

  const form = {
    getSnapshot: () => snapshot,
    subscribe: listener => {
      assert.equal(typeof listener, 'function');
      return () => {};
    },
    async mutate(operations, revision) {
      const ops = structuredClone(operations);
      calls.push({ ops, revision });
      if (outcome) return outcome();
      if (revision !== snapshot.revision) return false;
      const next = { ...snapshot.user.routes };
      for (const { op, path: [root, role], value } of ops) {
        assert.equal(root, 'routes');
        if (op === 'set') next[role] = value;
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
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'configForms', 'uiSession', 'remote', 'remote.models']);
  function on(event, handler) {
    listeners.set(event, handler);
    return () => listeners.delete(event);
  }
  plugin.apply({
    effect: effect => effects.push(effect()),
    on,
    remote: { $on: on, models: { catalog: async () => ({ ok: Boolean(catalog), value: catalog }) } },
    uiSession: { adapter: { current: observable({ keyedHooks: { projection: () => observable(modelSelection) } }) } },
    locale: {
      bind: () => key => dictionaries[activeLocale][key],
      register(ns, registered) {
        if (ns !== namespace) {
          presetDictionaries[ns] = structuredClone(registered);
          return () => { delete presetDictionaries[ns]; };
        }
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
        assert.ok([slot, 'settings.section'].includes(name));
        return register();
      },
      register(options, renderer) {
        if (options.name === 'settings.section') {
          assert.equal(options.id, namespace);
          settings = { options, renderer };
          return () => { settings = undefined; };
        }
        assert.equal(entry, undefined);
        assert.deepEqual(structuredClone(options), { name: slot, key: `${packageName}#${namespace}`, locale: namespace });
        entry = renderer;
        return () => {
          entry = undefined;
          for (const hook of hooks) if (typeof hook === 'function') hook();
          hooks.length = 0;
        };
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

  function open(role) {
    const header = select(render(), 'button', node => node.props.id === `test-form-${role}-header`);
    if (!header.props['aria-expanded']) header.props.onClick();
  }

  function control(role, field, type = 'select') {
    open(role);
    return select(render(), type, node => node.props.name === `${role}.${field}`);
  }

  function mode(role, value) {
    const field = control(role, 'mode');
    if (field.props.value !== value) field.props.onChange({ target: { value } });
  }

  return {
    calls, setServed, render, update, open, control, mode,
    get entry() { return entry; },
    get dictionaries() { return dictionaries; },
    presetDictionaries,
    get settings() { return settings; },
    setLocale(locale) { activeLocale = locale; },
    listeners,
    refreshCatalog() { return listeners.get('llm/models-updated')(); },
    snapshot: () => snapshot,
    summary: locale => slotView('summary', locale),
    fail: next => { outcome = next; },
    dispose: () => effects.reverse().forEach(off => off()),
    change(name, value) {
      const [role, field] = name.split('.');
      mode(role, 'custom');
      control(role, field, 'input').props.onChange({ target: { value } });
    },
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
  assert.equal(ui.settings.options.label(), en.title);
  ui.setLocale('zh');
  assert.equal(ui.settings.options.label(), zh.title);
  assert.ok(text(ui.settings.renderer({ t: key => zh[key] })).includes(zh.title));
  const cards = nodes(ui.render('zh'), 'h3');
  assert.deepEqual(cards.map(card => text(nodes(card, 'strong')[0])), [zh.explorer, zh['design-agent'], zh.implementer, zh.ops, zh.reviewer]);
  assert.deepEqual(cards.map(card => nodes(card, 'button')[0].props['aria-expanded']), [true, false, false, false, false]);
  assert.equal(nodes(ui.render(), 'input').length, 0);
  ui.setServed(false);
  assert.equal(ui.entry, undefined);
  ui.setServed(true);
  assert.ok(ui.entry);
  ui.dispose();
  assert.equal(ui.entry, undefined);
  assert.equal(ui.dictionaries, undefined);
});

test('catalog choices default to the current session and preserve unlisted routes', async () => {
  const current = { provider: 'first', model: 'second', reasoningEffort: 'high' };
  const saved = { provider: 'legacy', model: 'archived', reasoningEffort: 'custom' };
  const ui = harness({
    modelSelection: { next: current },
    user: { ops: saved },
    catalog: {
      default: { provider: 'other', model: 'fast' },
      groups: [
        { id: 'first', name: 'First provider', models: [
          { id: 'first', name: 'First model' },
          { id: 'second', name: 'Second model', reasoning: { efforts: [{ id: 'high', name: 'High' }] } },
        ] },
        { id: 'other', name: 'Other provider', models: [{ id: 'fast', name: 'Fast model' }] },
      ],
    },
  });
  ui.setServed(true);
  ui.render();
  await ui.refreshCatalog();
  assert.equal(ui.control('explorer', 'mode').props.value, 'follow');
  ui.mode('explorer', 'custom');
  assert.equal(ui.control('explorer', 'provider').props.value, 'first');
  assert.equal(ui.control('explorer', 'model').props.value, 'second');
  assert.equal(ui.control('explorer', 'reasoningEffort').props.value, 'high');
  assert.equal(ui.control('ops', 'provider').props.value, 'legacy');
  assert.equal(ui.control('ops', 'model', 'input').props.value, 'archived');
  assert.deepEqual(ui.calls, []);
  ui.control('explorer', 'provider').props.onChange({ target: { value: 'other' } });
  assert.equal(ui.control('explorer', 'model').props.value, 'fast');
  assert.equal(ui.control('explorer', 'reasoningEffort').props.value, '');
  await ui.apply();
  assert.deepEqual(ui.calls[0].ops, [{ op: 'set', path: ['routes', 'explorer'], value: { provider: 'other', model: 'fast' } }]);
  ui.setServed(false);
  assert.equal(ui.settings, undefined);
  assert.equal(ui.listeners.size, 0);
});

test('Apply submits new routes and a staged Clear in one mutation with the served revision', async () => {
  const inherited = { provider: 'inherited', model: 'group/default' };
  const ui = harness({ base: { explorer: inherited }, user: { explorer: { provider: 'override', model: 'group/old' } } });
  ui.setServed(true);
  ui.mode('explorer', 'follow');
  assert.match(text(ui.render()), /group\/default/);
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
  assert.equal(ui.snapshot().user.routes.explorer, undefined);
  assert.equal(ui.control('explorer', 'mode').props.value, 'follow');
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
  ui.mode('ops', 'follow');
  assert.equal(nodes(ui.render(), 'input').length, 0);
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
  assert.equal(ui.control('reviewer', 'mode').props.value, 'follow');
});


test('both settings entries show localized help and preserve provider effort labels', async () => {
  const route = { provider: 'p', model: 'm', reasoningEffort: 'high' };
  const ui = harness({ modelSelection: { next: route }, user: { explorer: route }, catalog: {
    groups: [{ id: 'p', name: 'Provider', models: [{ id: 'm', name: 'Model', reasoning: { efforts: [
      { id: 'high', name: 'High' }, { id: 'low', name: 'Provider economy' },
      { id: 'turbo', name: 'Turbo mode' },
    ] } }] }],
  } });
  ui.setServed(true);
  ui.render();
  await ui.refreshCatalog();
  for (const [lang, dict] of [['en', en], ['zh', zh]]) {
    const page = ui.render(lang);
    const details = select(page, 'details', () => true);
    assert.equal(text(nodes(details, 'summary')[0]), dict.helpTitle);
    assert.ok(text(details).includes(dict.helpText));
    const settings = ui.settings.renderer({ t: key => dict[key] });
    const component = nodes(settings, 'section')[0].children.find(child => typeof child?.type === 'function');
    const helpFromSettings = component.type(component.props);
    assert.ok(text(select(helpFromSettings, 'details', () => true)).includes(dict.helpText));
    const options = nodes(select(page, 'select', node => node.props.name === 'explorer.reasoningEffort'), 'option');
    assert.equal(text(options.find(option => option.props.value === 'high')), dict.effortHigh);
    assert.equal(text(options.find(option => option.props.value === 'low')), 'Provider economy');
    assert.equal(text(options.find(option => option.props.value === 'turbo')), 'Turbo mode');
    assert.ok(text(page).includes(`Provider · Model · ${dict.effortHigh}`));
  }
  ui.control('explorer', 'reasoningEffort').props.onChange({ target: { value: 'low' } });
  assert.ok(text(ui.render('zh')).includes('Provider · Model · Provider economy'));
  await ui.apply();
  assert.equal(ui.calls[0].ops[0].value.reasoningEffort, 'low');
});


test('preset display namespaces match the bilingual bundle locale data', () => {
  const ui = harness();
  const locales = Object.fromEntries(['en', 'zh'].map(lang => [lang,
    JSON.parse(readFileSync(new URL(`locale/${lang}.json`, assets), 'utf8')).presets]));
  assert.equal(Object.keys(ui.presetDictionaries).length, 6);
  for (const [id, preset] of Object.entries(locales.en)) {
    const actual = ui.presetDictionaries[`agentPreset.display.${id}`];
    assert.deepEqual(actual, Object.fromEntries(['en', 'zh'].map(lang => [lang, {
      'presetDisplay.name': locales[lang][id].name,
      'presetDisplay.description': locales[lang][id].description,
    }])));
  }
  ui.dispose();
  assert.equal(Object.keys(ui.presetDictionaries).length, 0);
});
