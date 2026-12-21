window.__ModuleLoader__.load({
  id: '@local/agent-team-dsh-presets',
  factory(require) {
    const { createElement: h, useEffect, useId, useRef, useState, useSyncExternalStore } = require('react');
    const absent = { subscribe: () => () => {}, getSnapshot: () => undefined };
    const namespace = 'agent-team-routing';
    const slot = 'plugins.row.config';
    const roles = ['explorer', 'design-agent', 'implementer', 'ops', 'reviewer'];
    const fields = ['provider', 'model', 'reasoningEffort'];
    const pruneMarkerLength = 38;
    const defaultGuardrails = {
      coordinatorThresholdRatio: 0.35,
      workerThresholdRatio: 0.6,
      retainRatio: 0.12,
      headroomTokens: 8192,
      maxTokens: 8192,
      prunerThresholdChars: 8192,
      prunerHeadChars: 4096,
      prunerTailChars: 1024,
      spillMaxInlineTokens: 4000,
      minWaitTimeoutMs: 120000,
      bypassAutoReviewForReadOnly: true,
    };
    const guardrailSpecs = [
      { key: 'coordinatorThresholdRatio', type: 'number', min: 0.05, max: 0.95, step: 0.01, integer: false },
      { key: 'workerThresholdRatio', type: 'number', min: 0.05, max: 0.95, step: 0.01, integer: false },
      { key: 'retainRatio', type: 'number', min: 0.01, max: 0.5, step: 0.01, integer: false },
      { key: 'headroomTokens', type: 'number', min: 512, step: 1, integer: true },
      { key: 'maxTokens', type: 'number', min: 512, step: 1, integer: true },
      { key: 'prunerThresholdChars', type: 'number', min: 256, step: 1, integer: true },
      { key: 'prunerHeadChars', type: 'number', min: 0, step: 1, integer: true },
      { key: 'prunerTailChars', type: 'number', min: 0, step: 1, integer: true },
      { key: 'spillMaxInlineTokens', type: 'number', min: 0, step: 1, integer: true },
      { key: 'minWaitTimeoutMs', type: 'number', min: 0, max: 3600000, step: 1000, integer: true },
      { key: 'bypassAutoReviewForReadOnly', type: 'boolean' },
    ];
    const hostExtensionSpecs = [
      {
        ns: 'spill-policy',
        titleKey: 'hostSpillTitle',
        fields: [{ key: 'maxInlineTokens', labelKey: 'maxInlineTokens', type: 'number', min: 0, step: 1 }],
      },
      {
        ns: 'session-title-llm',
        titleKey: 'hostTitleRouteTitle',
        fields: [
          { key: 'provider', labelKey: 'provider', type: 'text' },
          { key: 'model', labelKey: 'model', type: 'text' },
        ],
      },
      {
        ns: 'auto-review',
        titleKey: 'hostAutoReviewTitle',
        fields: [
          { key: 'bypassReadOnlyTools', labelKey: 'bypassReadOnlyTools', type: 'boolean' },
          { key: 'provider', labelKey: 'provider', type: 'text' },
          { key: 'model', labelKey: 'model', type: 'text' },
        ],
      },
    ];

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
        helpTitle: "How to use role routing",
        helpText: "Choose the coordinator preset and enable Team mode in the root session. Set a custom route for each worker role, then apply your changes. Follow default route removes the role override. Changes affect subsequent delegations; existing workers keep their routes.",
        effortNone: "None",
        effortMinimal: "Minimal",
        effortLow: "Low",
        effortMedium: "Medium",
        effortHigh: "High",
        effortXhigh: "Extra high",
        effortMax: "Maximum",
        guardrailsTitle: "Context & Guardrails",
        guardrailsSummary: "Tune compaction thresholds, pruning, preset spill truncation, wait_agent guard, and read-only auto-review bypass.",
        guardrailsInvalid: "Check guardrail bounds: retain ratio must be below both compaction ratios, and pruner head + marker (38) + tail must be <= threshold.",
        coordinatorThresholdRatio: "Coordinator compaction ratio",
        workerThresholdRatio: "Worker compaction ratio",
        retainRatio: "Compaction retain ratio",
        headroomTokens: "Compaction headroom tokens",
        maxTokens: "Compaction summary maxTokens",
        prunerThresholdChars: "Pruner threshold chars",
        prunerHeadChars: "Pruner head chars",
        prunerTailChars: "Pruner tail chars",
        spillMaxInlineTokens: "Preset spill maxInlineTokens (0 disables)",
        minWaitTimeoutMs: "Min wait_agent timeout ms (0 disables)",
        bypassAutoReviewForReadOnly: "Bypass auto-review for read-only roles",
        resetDefaults: "Reset guardrails",
        hostTitle: "Host Extensions",
        hostNone: "No patched host volatile settings detected (preset-level guardrails remain active).",
        hostSaved: "Host setting saved.",
        hostFailed: "Could not save host setting.",
        hostSpillTitle: "Host Spill Policy",
        hostTitleRouteTitle: "Session Title Route",
        hostAutoReviewTitle: "Auto Review Guardrails",
        maxInlineTokens: "Max inline tokens",
        bypassReadOnlyTools: "Bypass read-only tools",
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
        helpTitle: "如何使用角色路由",
        helpText: "在主会话选择协调员预设并启用团队模式。为各个工作角色设置自定义路由后应用更改。选择跟随默认路由会移除该角色的覆盖设置。更改对后续派发生效，已有工作成员保留原路由。",
        effortNone: "无",
        effortMinimal: "最低",
        effortLow: "低",
        effortMedium: "中",
        effortHigh: "高",
        effortXhigh: "超高",
        effortMax: "最高",
        guardrailsTitle: "上下文与护栏",
        guardrailsSummary: "调整压缩阈值、工具结果剪枝、预设级写入截断、wait_agent 最小超时及只读角色免审兼容开关。",
        guardrailsInvalid: "请检查护栏范围：保留比例须低于两类压缩阈值，剪枝头部 + 标记(38) + 尾部须 <= 剪枝阈值。",
        coordinatorThresholdRatio: "协调员压缩阈值比例",
        workerThresholdRatio: "工作角色压缩阈值比例",
        retainRatio: "压缩尾部保留比例",
        headroomTokens: "压缩预留 tokens",
        maxTokens: "压缩摘要最大 tokens",
        prunerThresholdChars: "剪枝阈值字符数",
        prunerHeadChars: "剪枝保留头部字符数",
        prunerTailChars: "剪枝保留尾部字符数",
        spillMaxInlineTokens: "预设写入截断上限 tokens（0 关闭）",
        minWaitTimeoutMs: "wait_agent 最小超时 ms（0 关闭）",
        bypassAutoReviewForReadOnly: "只读角色跳过 auto-review 审查",
        resetDefaults: "恢复护栏默认",
        hostTitle: "宿主扩展设置",
        hostNone: "未检测到已打补丁的宿主 volatile 设置（预设级护栏仍正常生效）。",
        hostSaved: "宿主设置已保存。",
        hostFailed: "无法保存宿主设置。",
        hostSpillTitle: "宿主写入截断",
        hostTitleRouteTitle: "会话标题模型路由",
        hostAutoReviewTitle: "Auto Review 审查护栏",
        maxInlineTokens: "内联上限 tokens",
        bypassReadOnlyTools: "跳过只读工具审查",
      },
    };

    // Kept in sync with locale/*.json by routing-web.test.mjs.
    const presetDisplays = {
      "en": {
        "agent-team-coordinator": {
          "name": "Coordinator",
          "description": "Aligns scope, delegates bounded work, and integrates verified results."
        },
        "agent-team-explorer": {
          "name": "Explorer",
          "description": "Investigates repository behavior and factual questions with read-only tools."
        },
        "agent-team-design-agent": {
          "name": "Design agent",
          "description": "Proposes architecture or independently audits requirements and design."
        },
        "agent-team-implementer": {
          "name": "Implementer",
          "description": "Implements and verifies an assigned change within its approved scope."
        },
        "agent-team-ops": {
          "name": "Operations",
          "description": "Handles scoped packaging, CI, and infrastructure changes."
        },
        "agent-team-reviewer": {
          "name": "Reviewer",
          "description": "Reviews a supplied change using read-only tools."
        }
      },
      "zh": {
        "agent-team-coordinator": {
          "name": "协调员",
          "description": "对齐目标与验收标准，委派任务并整合验证结果。"
        },
        "agent-team-explorer": {
          "name": "探索员",
          "description": "通过只读工具调查仓库行为和事实。"
        },
        "agent-team-design-agent": {
          "name": "设计师",
          "description": "提出架构方案，或独立审查需求与设计。"
        },
        "agent-team-implementer": {
          "name": "实现者",
          "description": "在指定范围内实现并验证改动。"
        },
        "agent-team-ops": {
          "name": "运维",
          "description": "处理指定范围内的打包、CI 和基础设施改动。"
        },
        "agent-team-reviewer": {
          "name": "审阅者",
          "description": "通过只读工具独立审阅指定的改动。"
        }
      }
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

    const effortKeys = { none: 'effortNone', minimal: 'effortMinimal', low: 'effortLow',
      medium: 'effortMedium', high: 'effortHigh', xhigh: 'effortXhigh', max: 'effortMax' };

    function effortLabel(id, name, t) {
      const key = Object.hasOwn(effortKeys, id) ? effortKeys[id] : undefined;
      // Translate only generic labels; provider-specific wording belongs to the provider.
      const labels = id === 'xhigh' ? ['xhigh', 'extra high', 'extra-high']
        : id === 'max' ? ['max', 'maximum'] : [id];
      return key && labels.includes((name ?? id).trim().toLowerCase()) ? t(key) : (name ?? id);
    }

    function describeRoute(route, t, groups) {
      if (!route) return t('defaultRoute');
      const provider = groups.find(group => group.id === route.provider);
      const model = provider?.models.find(item => item.id === route.model);
      const effort = model?.reasoning?.efforts.find(item => item.id === route.reasoningEffort);
      return [provider?.name ?? route.provider, model?.name ?? route.model, route.reasoningEffort &&
        effortLabel(route.reasoningEffort, effort?.name, t)].filter(Boolean).join(' · ');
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
      const [guardrailsOpen, setGuardrailsOpen] = useState(false);
      const formId = useId();
      const submitting = useRef(false);
      const current = snapshot.value?.routes ?? {};
      const base = snapshot.base?.routes ?? {};
      const overrides = snapshot.user?.routes ?? {};
      const currentGuardrails = { ...defaultGuardrails, ...(snapshot.value?.guardrails ?? {}) };
      const canWrite = snapshot.status === 'ready' && snapshot.writable && snapshot.revision !== undefined;

      function hasOverride(role) {
        return Object.hasOwn(overrides, role);
      }

      const operations = [];
      const invalid = new Set();
      let guardrailsInvalid = false;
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

      const guardrailEdits = draft?.guardrails ?? {};
      const effectiveGuardrails = { ...currentGuardrails };
      for (const spec of guardrailSpecs) {
        if (!Object.hasOwn(guardrailEdits, spec.key)) continue;
        const raw = guardrailEdits[spec.key];
        if (spec.type === 'boolean') {
          if (typeof raw !== 'boolean') { guardrailsInvalid = true; continue; }
          effectiveGuardrails[spec.key] = raw;
          if (raw !== currentGuardrails[spec.key]) {
            operations.push({ op: 'set', path: ['guardrails', spec.key], value: raw });
          }
          continue;
        }
        const num = typeof raw === 'number' ? raw : Number(raw);
        if (!Number.isFinite(num) || (spec.integer && !Number.isInteger(num))
          || (spec.min !== undefined && num < spec.min)
          || (spec.max !== undefined && num > spec.max)) {
          guardrailsInvalid = true;
          continue;
        }
        effectiveGuardrails[spec.key] = num;
        if (num !== currentGuardrails[spec.key]) {
          operations.push({ op: 'set', path: ['guardrails', spec.key], value: num });
        }
      }
      if (!guardrailsInvalid && (
        effectiveGuardrails.retainRatio >= effectiveGuardrails.coordinatorThresholdRatio
        || effectiveGuardrails.retainRatio >= effectiveGuardrails.workerThresholdRatio
        || (effectiveGuardrails.prunerHeadChars + pruneMarkerLength + effectiveGuardrails.prunerTailChars) > effectiveGuardrails.prunerThresholdChars
      )) {
        guardrailsInvalid = true;
      }

      function stage(role, edit) {
        setDraft(previous => ({
          revision: previous?.revision ?? snapshot.revision,
          edits: { ...previous?.edits, [role]: edit },
          ...(previous?.guardrails ? { guardrails: previous.guardrails } : {}),
        }));
        if (notice !== 'conflict') setNotice(null);
      }

      function stageGuardrail(key, value) {
        setDraft(previous => ({
          revision: previous?.revision ?? snapshot.revision,
          edits: previous?.edits ?? {},
          guardrails: { ...previous?.guardrails, [key]: value },
        }));
        if (notice !== 'conflict') setNotice(null);
      }

      function resetGuardrailsDraft() {
        setDraft(previous => ({
          revision: previous?.revision ?? snapshot.revision,
          edits: previous?.edits ?? {},
          guardrails: { ...defaultGuardrails },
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
          if (Object.keys(edits).length || Object.keys(draft.guardrails ?? {}).length) {
            setDraft({ ...draft, edits });
          } else {
            discard();
          }
        }
      }

      async function apply(event) {
        event.preventDefault();
        if (submitting.current || !canWrite || !operations.length || invalid.size || guardrailsInvalid || notice === 'conflict') return;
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
          ...choices.map(({ id, name }) => h('option', { key: id, value: id },
            field === 'reasoningEffort' ? effortLabel(id, name, t) : name)),
        );
      }

      if (snapshot.status !== 'ready') {
        return h('p', { role: 'status' }, t(snapshot.status === 'loading' ? 'loading' : 'unavailable'));
      }

      return h('form', { onSubmit: apply, 'aria-busy': saving, style: { display: 'grid', gap: 16 } },
        h('p', { style: { ...noteStyle, margin: 0 } }, t('summary')),
        h('details', null, h('summary', null, t('helpTitle')),
          h('p', { style: noteStyle }, t('helpText'))),
        defaultRoute && h('div', { style: {
          ...controlsStyle, padding: '10px 14px', borderRadius: 10,
          background: cardHighlight,
        } },
          h('strong', null, t(selection?.next || selection?.lastUsed ? 'sessionRoute' : 'defaultRoute')),
          h('span', { style: noteStyle }, describeRoute(defaultRoute, t, groups)),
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
          const routeText = custom || route ? describeRoute(route, t, groups) : t('follow');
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
                `${t('current')} · ${describeRoute(current[role], t, groups)}`),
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
                ...fields.map(field => {
                  const value = values[field];
                  const name = choices[field].find(item => item.id === value)?.name;
                  const label = field === 'reasoningEffort'
                    ? value ? effortLabel(value, name, t) : t('modelDefault')
                    : name ?? (value || '—');
                  return h('label', { key: field, style: { display: 'grid', gap: 4 } },
                    t(field),
                    custom ? routeControl(role, field, values, choices[field], field === 'reasoningEffort'
                      ? Boolean(model) : choices[field].length > 0)
                      : h('span', { style: noteStyle }, label),
                  );
                }),
                edit === null && h('span', { style: noteStyle }, t('clearPending')),
              ),
            ),
          ),
          );
        })),
        h('section', { style: {
          minWidth: 0, borderRadius: 12, background: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2))',
          border: `1px solid var(${guardrailsOpen ? '--dsw-alias-border-l3' : '--dsw-alias-border-l4'})`,
        } },
          h('h4', { style: { font: 'inherit', margin: 0 } },
            h('button', {
              id: `${formId}-guardrails-header`, type: 'button', 'aria-expanded': guardrailsOpen,
              'aria-controls': `${formId}-guardrails-panel`,
              onClick: () => setGuardrailsOpen(!guardrailsOpen),
              style: {
                ...buttonStyle, display: 'flex', width: '100%', justifyContent: 'space-between',
                gap: 12, textAlign: 'start', padding: '12px 14px', border: 0, borderRadius: 11,
                background: guardrailsOpen ? cardHighlight : 'transparent', cursor: 'pointer',
              },
            },
            h('span', { style: { display: 'grid', gap: 3, minWidth: 0 } },
              h('strong', null, t('guardrailsTitle')),
              h('span', { style: noteStyle }, guardrailsInvalid ? t('guardrailsInvalid') : t('guardrailsSummary')),
            ),
            h('span', { 'aria-hidden': true, style: { flexShrink: 0 } }, guardrailsOpen ? '⌃' : '⌄'),
            ),
          ),
          h('div', { id: `${formId}-guardrails-panel`, hidden: !guardrailsOpen, 'aria-labelledby': `${formId}-guardrails-header` },
            guardrailsOpen && h('fieldset', { disabled: !canWrite || saving, style: { minWidth: 0, border: 0, margin: 0, padding: 14 } },
              h('div', { style: cardGridStyle }, ...guardrailSpecs.map(spec => {
                const value = Object.hasOwn(guardrailEdits, spec.key)
                  ? guardrailEdits[spec.key] : currentGuardrails[spec.key];
                if (spec.type === 'boolean') {
                  return h('label', { key: spec.key, style: { display: 'flex', alignItems: 'center', gap: 8 } },
                    h('input', {
                      type: 'checkbox', name: `guardrails.${spec.key}`, checked: Boolean(value),
                      onChange: event => stageGuardrail(spec.key, Boolean(event.target.checked)),
                    }),
                    t(spec.key),
                  );
                }
                return h('label', { key: spec.key, style: { display: 'grid', gap: 4 } },
                  t(spec.key),
                  h('input', {
                    type: 'number', name: `guardrails.${spec.key}`, value: String(value), style: inputStyle,
                    min: spec.min, max: spec.max, step: spec.step,
                    onChange: event => stageGuardrail(spec.key, event.target.value),
                  }),
                );
              })),
              h('div', { style: { ...controlsStyle, marginTop: 12 } },
                h('button', { type: 'button', style: buttonStyle, onClick: resetGuardrailsDraft }, t('resetDefaults')),
              ),
            ),
          ),
        ),
        h('div', { style: { ...controlsStyle, justifyContent: 'flex-end', paddingTop: 12,
          borderTop: '1px solid var(--dsw-alias-border-l4)' } },
          h('span', { role: notice && notice !== 'saved' ? 'alert' : 'status', style: { ...noteStyle, marginInlineEnd: 'auto' } },
            notice ? t(notice) : (operations.length > 0 || invalid.size > 0 || guardrailsInvalid)
              ? (guardrailsInvalid ? t('guardrailsInvalid') : t('unsaved')) : false),
          draft && h('button', { type: 'button', style: buttonStyle, disabled: saving, onClick: discard }, t('discard')),
          h('button', {
            type: 'submit', style: { ...buttonStyle, background: '#79531d', color: '#fff', borderColor: '#79531d' },
            disabled: !canWrite || saving || !operations.length || invalid.size > 0 || guardrailsInvalid || notice === 'conflict',
          }, t(saving ? 'applying' : 'apply')),
          notice === 'conflict' && h('button', {
            type: 'button', style: buttonStyle, disabled: !canWrite || saving,
            onClick: () => {
              setDraft({ ...draft, revision: snapshot.revision });
              setNotice(null);
            },
          }, t('review')),
        ),
        h(HostExtensionsPanel, { ctx, t }),
      );
    }

    function HostExtensionCard({ spec, form, t }) {
      const snapshot = useSyncExternalStore(
        listener => form.subscribe(listener),
        () => form.getSnapshot(),
      );
      const [edits, setEdits] = useState({});
      const [status, setStatus] = useState(null);
      const [saving, setSaving] = useState(false);
      if (snapshot?.status !== 'ready' || !snapshot.writable) return null;
      const current = snapshot.value ?? {};
      const ops = [];
      for (const field of spec.fields) {
        if (!Object.hasOwn(edits, field.key)) continue;
        const raw = edits[field.key];
        const value = field.type === 'number' ? Number(raw) : raw;
        if (field.type === 'number' && (!Number.isFinite(value) || value < (field.min ?? 0))) continue;
        if (value !== current[field.key]) ops.push({ op: 'set', path: [field.key], value });
      }
      async function save() {
        if (saving || !ops.length || snapshot.revision === undefined) return;
        setSaving(true);
        setStatus(null);
        try {
          if (await form.mutate(ops, snapshot.revision)) {
            setEdits({});
            setStatus('hostSaved');
          } else {
            setStatus('hostFailed');
          }
        } catch {
          setStatus('hostFailed');
        } finally {
          setSaving(false);
        }
      }
      return h('div', { style: {
        display: 'grid', gap: 10, padding: 14, borderRadius: 12,
        background: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2))',
        border: '1px solid var(--dsw-alias-border-l4)',
      } },
        h('strong', null, t(spec.titleKey)),
        ...spec.fields.map(field => {
          const val = Object.hasOwn(edits, field.key) ? edits[field.key] : (current[field.key] ?? (field.type === 'boolean' ? false : ''));
          if (field.type === 'boolean') {
            return h('label', { key: field.key, style: { display: 'flex', alignItems: 'center', gap: 8 } },
              h('input', {
                type: 'checkbox', name: `${spec.ns}.${field.key}`, checked: Boolean(val),
                onChange: e => setEdits(prev => ({ ...prev, [field.key]: Boolean(e.target.checked) })),
              }),
              t(field.labelKey),
            );
          }
          return h('label', { key: field.key, style: { display: 'grid', gap: 4 } },
            t(field.labelKey),
            h('input', {
              type: field.type, name: `${spec.ns}.${field.key}`, value: String(val), style: inputStyle,
              min: field.min, step: field.step,
              onChange: e => setEdits(prev => ({ ...prev, [field.key]: e.target.value })),
            }),
          );
        }),
        h('div', { style: controlsStyle },
          status && h('span', { role: 'status', style: noteStyle }, t(status)),
          h('button', { type: 'button', style: buttonStyle, disabled: saving || !ops.length, onClick: save }, t(saving ? 'applying' : 'apply')),
        ),
      );
    }

    function HostExtensionsPanel({ ctx, t }) {
      const items = hostExtensionSpecs.map(spec => {
        try {
          const form = ctx.configForms.get(spec.ns);
          const snap = form?.getSnapshot?.();
          if (snap?.status === 'ready' && snap.writable) return { spec, form };
        } catch {
          // Optional host namespaces are absent when unpatched.
        }
        return null;
      }).filter(Boolean);

      return h('section', { style: { display: 'grid', gap: 10, marginTop: 16 } },
        h('h3', { style: { font: 'inherit', margin: 0, fontWeight: 600 } }, t('hostTitle')),
        items.length === 0
          ? h('p', { style: { ...noteStyle, margin: 0 } }, t('hostNone'))
          : h('div', { style: cardGridStyle }, ...items.map(({ spec, form }) =>
            h(HostExtensionCard, { key: spec.ns, spec, form, t }),
          )),
      );
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'uiSession', 'remote', 'remote.models'],
      apply(ctx) {
        const form = ctx.configForms.get(namespace);
        ctx.effect(() => ctx.locale.register(namespace, dictionaries), 'Agent Teams routing locale');
        for (const id of Object.keys(presetDisplays.en)) {
          const translations = Object.fromEntries(Object.entries(presetDisplays).map(([lang, presets]) => [lang, {
            'presetDisplay.name': presets[id].name, 'presetDisplay.description': presets[id].description,
          }]));
          ctx.effect(() => ctx.locale.register(`agentPreset.display.${id}`, translations), `Agent Teams ${id} locale`);
        }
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
