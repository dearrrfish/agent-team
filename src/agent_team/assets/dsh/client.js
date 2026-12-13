window.__ModuleLoader__.load({
  id: '@local/agent-team-dsh-presets',
  factory(require) {
    const { createElement: h, useEffect, useId, useRef, useState, useSyncExternalStore } = require('react');
    const absent = { subscribe: () => () => {}, getSnapshot: () => undefined };
    const namespace = 'agent-team-routing';
    const slot = 'plugins.row.config';
    const roles = ['explorer', 'design-agent', 'implementer', 'ops', 'reviewer'];
    const fields = ['provider', 'model', 'reasoningEffort'];

    // The lazy-CJS loader cannot import locale JSON. Keep its embedded copy
    // in sync with locale/*.json via routing-web.test.mjs.
    const dictionaries = {
      en: {
        title: 'Agent Teams Role Presets',
        summary: 'Choose a provider and model for each delegation role.',
        explorer: 'Explorer',
        'design-agent': 'Design agent',
        implementer: 'Implementer',
        ops: 'Operations',
        reviewer: 'Reviewer',
        provider: 'Provider',
        model: 'Model',
        reasoningEffort: 'Reasoning effort',
        defaultRoute: 'DSH default route',
        current: 'Currently saved',
        clearPending: 'Clear on apply',
        apply: 'Apply',
        applying: 'Applying…',
        saved: 'Routes saved.',
        discard: 'Discard edits',
        review: 'Keep edits for the latest revision',
        conflict: 'Routes changed while you were editing. Compare your draft with the currently saved routes before applying again.',
        failed: 'Could not save routes. Your edits are still available.',
        invalid: 'Choose both a provider and a model, or clear the route.',
        loading: 'Loading routes…',
        unavailable: 'Role routing settings are unavailable.',
        readOnly: 'Role routing settings are read-only.',
        sessionRoute: 'Current session',
        modelDefault: 'Model default',
        selectOption: 'Select an option',
        routeMode: 'Model route',
        follow: 'Follow default route',
        custom: 'Custom route',
        unsaved: 'Unsaved changes',
      },
      zh: {
        title: 'Agent Teams 角色预设',
        summary: '为每个派发角色选择提供方和模型。',
        explorer: '探索员',
        'design-agent': '设计师',
        implementer: '实现者',
        ops: '运维',
        reviewer: '审阅者',
        provider: '提供方',
        model: '模型',
        reasoningEffort: '推理强度',
        defaultRoute: 'DSH 默认路由',
        current: '当前已保存',
        clearPending: '应用时清除',
        apply: '应用',
        applying: '应用中…',
        saved: '路由已保存。',
        discard: '放弃编辑',
        review: '保留编辑并采用最新修订版',
        conflict: '编辑期间路由已更改。再次应用前，请比较草稿与当前已保存的路由。',
        failed: '无法保存路由，已保留你的编辑。',
        invalid: '请选择提供方和模型，或清除路由。',
        loading: '正在加载路由…',
        unavailable: '角色路由设置暂不可用。',
        readOnly: '角色路由设置为只读。',
        sessionRoute: '当前会话',
        modelDefault: '模型默认',
        selectOption: '请选择',
        routeMode: '模型路由',
        follow: '跟随默认路由',
        custom: '自定义路由',
        unsaved: '有未保存的更改',
      },
    };

    const inputStyle = {
      width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '6px 10px',
      border: '1px solid var(--dsw-alias-border-l4)', borderRadius: 6,
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
    };
    const cardGridStyle = {
      display: 'grid', alignItems: 'start', gap: 12,
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, max(235px, calc((100% - 12px) / 2))), 1fr))',
    };
    const cardHighlight = 'color-mix(in srgb, var(--dsw-alias-bg-layer-2) 91%, var(--dsw-static-amber-500, #f59e0b))';
    const controlsStyle = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 };
    const noteStyle = { color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' };
    const buttonStyle = {
      border: '1px solid var(--dsw-alias-border-l3)', borderRadius: 6,
      background: 'var(--dsw-alias-bg-layer-1)', color: 'inherit', padding: '4px 10px', font: 'inherit',
    };

    function readFields(route) {
      return {
        provider: route?.provider ?? '',
        model: route?.model ?? '',
        reasoningEffort: route?.reasoningEffort ?? '',
      };
    }

    function describeRoute(route, t) {
      return route ? fields.map(field => route[field]).filter(Boolean).join(' · ') : t('defaultRoute');
    }

    function useCatalog(ctx) {
      const [catalog, setCatalog] = useState(null);
      useEffect(() => {
        let generation = 0;
        async function refresh() {
          const request = ++generation;
          try {
            const result = await ctx.remote.models.catalog();
            if (request === generation && result.ok) setCatalog(result.value);
          } catch {
            // Keep the last usable catalog and allow manual entry when none is available.
          }
        }
        const events = ['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated',
          'credentials/record-updated', 'credentials/reference-updated'];
        const disposers = events.map(event => ctx.remote.$on(event, refresh));
        disposers.push(ctx.on('connection/reset', () => { setCatalog(null); void refresh(); }));
        void refresh();
        return () => {
          generation++;
          disposers.forEach(off => off());
        };
      }, [ctx]);
      return catalog;
    }

    function useObservable(source) {
      return useSyncExternalStore(source.subscribe, source.getSnapshot);
    }

    function RoutingForm({ form, t, ctx }) {
      const catalog = useCatalog(ctx);
      const session = useObservable(ctx.uiSession.adapter.current);
      const selection = useObservable(session?.keyedHooks.projection?.('modelSelection') ?? absent);
      const defaultRoute = selection?.next ?? selection?.lastUsed ?? catalog?.default;
      const groups = catalog?.groups ?? [];
      const snapshot = useSyncExternalStore(
        listener => form.subscribe(listener),
        () => form.getSnapshot(),
      );
      const [draft, setDraft] = useState(null);
      const [notice, setNotice] = useState(null);
      const [saving, setSaving] = useState(false);
      const [openRole, setOpenRole] = useState(roles[0]);
      const formId = useId();
      const submitting = useRef(false);
      const current = snapshot.value?.routes ?? {};
      const base = snapshot.base?.routes ?? {};
      const overrides = snapshot.user?.routes ?? {};
      const canWrite = snapshot.status === 'ready' && snapshot.writable && snapshot.revision !== undefined;

      function hasOverride(role) {
        return Object.hasOwn(overrides, role);
      }

      const operations = [];
      const invalid = new Set();
      for (const [role, edit] of Object.entries(draft?.edits ?? {})) {
        const path = ['routes', role];
        if (edit === null) {
          operations.push({ op: 'unset', path });
          continue;
        }
        const provider = edit.provider.trim();
        const model = edit.model.trim();
        const reasoningEffort = edit.reasoningEffort.trim();
        if (!provider || !model) {
          invalid.add(role);
          continue;
        }
        const value = { provider, model };
        if (reasoningEffort) value.reasoningEffort = reasoningEffort;
        if (!hasOverride(role) || fields.some(field => value[field] !== current[role]?.[field])) {
          operations.push({ op: 'set', path, value });
        }
      }

      function stage(role, edit) {
        setDraft(previous => ({
          revision: previous?.revision ?? snapshot.revision,
          edits: { ...previous?.edits, [role]: edit },
        }));
        if (notice !== 'conflict') setNotice(null);
      }

      function discard() {
        setDraft(null);
        setNotice(null);
      }

      function clear(role) {
        if (hasOverride(role)) {
          stage(role, null);
        } else {
          const edits = { ...draft.edits };
          delete edits[role];
          if (Object.keys(edits).length) setDraft({ ...draft, edits });
          else discard();
        }
      }

      async function apply(event) {
        event.preventDefault();
        if (submitting.current || !canWrite || !operations.length || invalid.size || notice === 'conflict') return;
        submitting.current = true;
        setSaving(true);
        setNotice(null);
        try {
          // DSH folds accepted values into the form and rereads after a Host
          // refusal. Its public binding exposes acceptance as a boolean.
          if (await form.mutate(operations, draft.revision)) {
            setDraft(null);
            setNotice('saved');
          } else {
            setNotice(form.getSnapshot().revision !== draft.revision ? 'conflict' : 'failed');
          }
        } catch {
          setNotice('failed');
        } finally {
          submitting.current = false;
          setSaving(false);
        }
      }

      function routeControl(role, field, values, choices, showChoices = choices.length > 0) {
        const value = values[field];
        const props = {
          name: `${role}.${field}`, value, style: inputStyle, dir: 'ltr',
          'aria-invalid': field !== 'reasoningEffort' && invalid.has(role) && !value.trim(),
          onChange: event => {
            const next = event.target.value;
            const edit = { ...values, [field]: next };
            if (field === 'provider') {
              const models = groups.find(group => group.id === next)?.models ?? [];
              edit.model = models.find(model => model.id === values.model)?.id ?? models[0]?.id ?? '';
            }
            if (field !== 'reasoningEffort') edit.reasoningEffort = '';
            stage(role, edit);
          },
        };
        if (!showChoices) return h('input', { ...props, type: 'text', autoComplete: 'off', spellCheck: false });
        return h('select', props,
          h('option', { value: '', disabled: field !== 'reasoningEffort' },
            t(field === 'reasoningEffort' ? 'modelDefault' : 'selectOption')),
          value && !choices.some(choice => choice.id === value) && h('option', { value }, value),
          ...choices.map(({ id, name }) => h('option', { key: id, value: id }, name)),
        );
      }

      if (snapshot.status !== 'ready') {
        return h('p', { role: 'status' }, t(snapshot.status === 'loading' ? 'loading' : 'unavailable'));
      }

      return h('form', { onSubmit: apply, 'aria-busy': saving, style: { display: 'grid', gap: 16 } },
        h('p', { style: { ...noteStyle, margin: 0 } }, t('summary')),
        defaultRoute && h('div', { style: {
          ...controlsStyle, padding: '10px 14px', borderRadius: 10,
          background: cardHighlight,
        } },
          h('strong', null, t(selection?.next || selection?.lastUsed ? 'sessionRoute' : 'defaultRoute')),
          h('span', { style: noteStyle }, describeRoute(defaultRoute, t)),
        ),
        !canWrite && h('p', { role: 'status' }, t('readOnly')),
        h('div', { style: cardGridStyle }, ...roles.map(role => {
          const edited = Object.hasOwn(draft?.edits ?? {}, role);
          const edit = draft?.edits[role];
          const custom = edited ? edit !== null : hasOverride(role);
          const route = edited ? (edit ?? base[role]) : current[role];
          const values = readFields(route ?? defaultRoute);
          const expanded = openRole === role;
          const headerId = `${formId}-${role}-header`;
          const panelId = `${formId}-${role}-panel`;
          const models = groups.find(group => group.id === values.provider)?.models ?? [];
          const model = models.find(model => model.id === values.model);
          const choices = { provider: groups, model: models, reasoningEffort: model?.reasoning?.efforts ?? [] };
          const routeText = custom || route ? describeRoute(route, t) : t('follow');
          return h('section', { key: role, style: {
            minWidth: 0, borderRadius: 12, background: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2))',
            border: `1px solid var(${expanded ? '--dsw-alias-border-l3' : '--dsw-alias-border-l4'})`,
          } },
          h('h3', { style: { font: 'inherit', margin: 0 } },
            h('button', {
              id: headerId, type: 'button', 'aria-expanded': expanded, 'aria-controls': panelId,
              onClick: () => setOpenRole(expanded ? null : role),
              style: {
                ...buttonStyle, display: 'flex', width: '100%', justifyContent: 'space-between',
                gap: 12, textAlign: 'start', padding: '12px 14px', border: 0, borderRadius: 11,
                background: expanded ? cardHighlight : 'transparent', cursor: 'pointer',
              },
            },
            h('span', { style: { display: 'grid', gap: 3, minWidth: 0 } },
              h('strong', null, t(role)),
              h('span', { style: noteStyle }, invalid.has(role) ? t('invalid') : routeText),
              notice === 'conflict' && edited && h('span', { style: noteStyle },
                `${t('current')} · ${describeRoute(current[role], t)}`),
            ),
            h('span', { 'aria-hidden': true, style: { flexShrink: 0 } }, expanded ? '⌃' : '⌄'),
            ),
          ),
          h('div', { id: panelId, hidden: !expanded, 'aria-labelledby': headerId }, expanded &&
            h('fieldset', { disabled: !canWrite || saving, style: { minWidth: 0, border: 0, margin: 0, padding: 14 } },
              h('div', { style: { display: 'grid', gap: 10 } },
                h('label', { style: { display: 'grid', gap: 4 } }, t('routeMode'),
                  h('select', {
                    name: `${role}.mode`, style: inputStyle, value: custom ? 'custom' : 'follow',
                    onChange: event => event.target.value === 'follow' ? clear(role) : stage(role, values),
                  },
                  h('option', { value: 'follow' }, t('follow')),
                  h('option', { value: 'custom' }, t('custom')),
                  ),
                ),
                ...fields.map(field => h('label', { key: field, style: { display: 'grid', gap: 4 } },
                  t(field),
                  custom ? routeControl(role, field, values, choices[field], field === 'reasoningEffort'
                    ? Boolean(model) : choices[field].length > 0)
                    : h('span', { style: noteStyle }, values[field] || (field === 'reasoningEffort' ? t('modelDefault') : '—')),
                )),
                edit === null && h('span', { style: noteStyle }, t('clearPending')),
              ),
            ),
          ),
          );
        })),
        h('div', { style: { ...controlsStyle, justifyContent: 'flex-end', paddingTop: 12,
          borderTop: '1px solid var(--dsw-alias-border-l4)' } },
          h('span', { role: notice && notice !== 'saved' ? 'alert' : 'status', style: { ...noteStyle, marginInlineEnd: 'auto' } },
            notice ? t(notice) : (operations.length > 0 || invalid.size > 0) && t('unsaved')),
          draft && h('button', { type: 'button', style: buttonStyle, disabled: saving, onClick: discard }, t('discard')),
          h('button', {
            type: 'submit', style: { ...buttonStyle, background: '#79531d', color: '#fff', borderColor: '#79531d' },
            disabled: !canWrite || saving || !operations.length || invalid.size > 0 || notice === 'conflict',
          }, t(saving ? 'applying' : 'apply')),
          notice === 'conflict' && h('button', {
            type: 'button', style: buttonStyle, disabled: !canWrite || saving,
            onClick: () => {
              setDraft({ ...draft, revision: snapshot.revision });
              setNotice(null);
            },
          }, t('review')),
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'uiSession', 'remote', 'remote.models'],
      apply(ctx) {
        const form = ctx.configForms.get(namespace);
        ctx.effect(() => ctx.locale.register(namespace, dictionaries), 'Agent Teams routing locale');
        const t = ctx.locale.bind(namespace);
        ctx.effect(() => ctx.configForms.whileServed([namespace], () => {
          const dispose = [
            ctx.slots.inject(slot, () => ctx.slots.register({
              name: slot,
              key: `@local/agent-team-dsh-presets#${namespace}`,
              locale: namespace,
            }, ({ t, view }) => view === 'summary' ? t('summary') : h(RoutingForm, { form, t, ctx }))),
            ctx.slots.inject('settings.section', () => ctx.slots.register({
              name: 'settings.section',
              id: namespace,
              order: 35,
              label: () => t('title'),
              locale: namespace,
            }, ({ t }) => h('section', { style: { padding: '24px', maxWidth: 880 } },
              h('h2', { style: { marginTop: 0 } }, t('title')),
              h(RoutingForm, { form, t, ctx }),
            ))),
          ];
          return () => dispose.forEach(off => off());
        }), 'Agent Teams routing settings');
      },
    };
  },
});
