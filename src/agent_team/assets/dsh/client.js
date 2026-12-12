window.__ModuleLoader__.load({
  id: '@local/agent-team-dsh-presets',
  factory(require) {
    const { createElement: h, useRef, useState, useSyncExternalStore } = require('react');
    const namespace = 'agent-team-routing';
    const slot = 'plugins.row.config';
    const roles = ['explorer', 'design-agent', 'implementer', 'ops', 'reviewer'];
    const fields = ['provider', 'model', 'reasoningEffort'];

    // The lazy-CJS loader cannot import locale JSON. Keep its embedded copy
    // in sync with locale/*.json via routing-web.test.mjs.
    const dictionaries = {
      en: {
        summary: 'Choose a provider and model for each delegation role.',
        help: 'Enter provider and model IDs. Leave reasoning effort blank to use the model default. Clear stages a return to the inherited route. Apply saves all staged changes.',
        explorer: 'Explorer',
        'design-agent': 'Design agent',
        implementer: 'Implementer',
        ops: 'Operations',
        reviewer: 'Reviewer',
        provider: 'Provider ID',
        model: 'Model ID',
        reasoningEffort: 'Reasoning effort ID (optional)',
        inherited: 'Inherited route',
        defaultRoute: 'DSH default route',
        current: 'Currently saved',
        clear: 'Clear',
        clearPending: 'Clear on apply',
        apply: 'Apply',
        applying: 'Applying…',
        saved: 'Routes saved.',
        discard: 'Discard edits',
        review: 'Keep edits for the latest revision',
        conflict: 'Routes changed while you were editing. Compare your draft with the currently saved routes before applying again.',
        failed: 'Could not save routes. Your edits are still available.',
        invalid: 'Enter both a provider ID and a model ID, or use Clear.',
        loading: 'Loading routes…',
        unavailable: 'Role routing settings are unavailable.',
        readOnly: 'Role routing settings are read-only.',
      },
      zh: {
        summary: '为每个派发角色选择提供方和模型。',
        help: '输入提供方和模型 ID。推理强度留空时使用模型默认值。「清除」会暂存恢复继承路由的操作，「应用」会保存所有暂存更改。',
        explorer: '探索员',
        'design-agent': '设计师',
        implementer: '实现者',
        ops: '运维',
        reviewer: '审阅者',
        provider: '提供方 ID',
        model: '模型 ID',
        reasoningEffort: '推理强度 ID（可选）',
        inherited: '继承的路由',
        defaultRoute: 'DSH 默认路由',
        current: '当前已保存',
        clear: '清除',
        clearPending: '应用时清除',
        apply: '应用',
        applying: '应用中…',
        saved: '路由已保存。',
        discard: '放弃编辑',
        review: '保留编辑并采用最新修订版',
        conflict: '编辑期间路由已更改。再次应用前，请比较草稿与当前已保存的路由。',
        failed: '无法保存路由，已保留你的编辑。',
        invalid: '请同时输入提供方和模型 ID，或选择「清除」。',
        loading: '正在加载路由…',
        unavailable: '角色路由设置暂不可用。',
        readOnly: '角色路由设置为只读。',
      },
    };

    const inputStyle = {
      width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '6px 10px',
      border: '1px solid var(--dsw-alias-border-l4)', borderRadius: 6,
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
    };
    const controlsStyle = { display: 'flex', flexWrap: 'wrap', gap: 8 };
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

    function RoutingForm({ form, t }) {
      const snapshot = useSyncExternalStore(
        listener => form.subscribe(listener),
        () => form.getSnapshot(),
      );
      const [draft, setDraft] = useState(null);
      const [notice, setNotice] = useState(null);
      const [saving, setSaving] = useState(false);
      const submitting = useRef(false);
      const current = snapshot.value?.routes ?? {};
      const base = snapshot.base?.routes ?? {};
      const overrides = snapshot.user?.routes ?? {};
      const canWrite = snapshot.status === 'ready' && snapshot.writable && snapshot.revision !== undefined;

      function hasOverride(role) {
        return Object.hasOwn(overrides, role)
          && fields.some(field => current[role]?.[field] !== base[role]?.[field]);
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
        if (fields.some(field => value[field] !== current[role]?.[field])) {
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

      if (snapshot.status !== 'ready') {
        return h('p', { role: 'status' }, t(snapshot.status === 'loading' ? 'loading' : 'unavailable'));
      }

      return h('form', { onSubmit: apply, 'aria-busy': saving, style: { display: 'grid', gap: 12 } },
        h('p', { style: noteStyle }, t('help')),
        !canWrite && h('p', { role: 'status' }, t('readOnly')),
        ...roles.map(role => {
          const edited = Object.hasOwn(draft?.edits ?? {}, role);
          const edit = draft?.edits[role];
          const values = readFields(edited ? (edit ?? base[role]) : current[role]);
          const overridden = hasOverride(role);
          return h('fieldset', {
            key: role, disabled: !canWrite || saving,
            style: { minWidth: 0, margin: 0, padding: '8px 12px 12px', border: '1px solid var(--dsw-alias-border-l4)', borderRadius: 8 },
          },
          h('legend', null, t(role)),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 8 } },
            ...fields.map(field => h('label', { key: field, style: { display: 'grid', gap: 4 } },
              t(field),
              h('input', {
                type: 'text', name: `${role}.${field}`, value: values[field], style: inputStyle,
                autoComplete: 'off', spellCheck: false, dir: 'ltr',
                'aria-invalid': field !== 'reasoningEffort' && invalid.has(role) && !values[field].trim(),
                onChange: event => stage(role, { ...values, [field]: event.target.value }),
              }),
            )),
          ),
          h('p', { style: noteStyle }, `${t('inherited')} · ${describeRoute(base[role], t)}`),
          notice === 'conflict' && edited && h('p', { style: noteStyle }, `${t('current')} · ${describeRoute(current[role], t)}`),
          invalid.has(role) && h('p', { role: 'status' }, t('invalid')),
          h('button', {
            type: 'button', style: buttonStyle,
            disabled: edit === null || (!overridden && !edited),
            onClick: () => clear(role),
          }, t(edit === null ? 'clearPending' : 'clear')),
          );
        }),
        notice && h('p', { role: notice === 'saved' ? 'status' : 'alert' }, t(notice)),
        h('div', { style: controlsStyle },
          h('button', {
            type: 'submit', style: buttonStyle,
            disabled: !canWrite || saving || !operations.length || invalid.size > 0 || notice === 'conflict',
          }, t(saving ? 'applying' : 'apply')),
          draft && h('button', { type: 'button', style: buttonStyle, disabled: saving, onClick: discard }, t('discard')),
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
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        const form = ctx.configForms.get(namespace);
        ctx.effect(() => ctx.locale.register(namespace, dictionaries), 'Agent Teams routing locale');
        ctx.effect(() => ctx.configForms.whileServed([namespace], () =>
          ctx.slots.inject(slot, () => ctx.slots.register({
            name: slot,
            key: `@local/agent-team-dsh-presets#${namespace}`,
            locale: namespace,
          }, ({ t, view }) => view === 'summary' ? t('summary') : h(RoutingForm, { form, t })),
          ),
        ), 'Agent Teams routing form');
      },
    };
  },
});
