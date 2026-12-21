import { DEFAULT_GUARDRAILS, ROUTING_NAMESPACE, ROUTING_ROLES } from './routing-contract.js';

const SERVICE = 'tuiSettingsSections';
const DELIMITER = '::';
const FORMAT = 'provider :: model [:: effort]';
const TITLES = {
  explorer: ['Explorer', '探索员'],
  'design-agent': ['Design agent', '设计师'],
  implementer: ['Implementer', '实现者'],
  ops: ['Operations', '运维'],
  reviewer: ['Reviewer', '审阅者'],
};

const GUARDRAIL_FIELDS = [
  {
    key: 'coordinatorThresholdRatio', kind: 'number', min: 0.05, max: 0.95, step: 0.01,
    label: 'Coordinator compaction ratio', zh: '协调员压缩阈值比例',
    hint: `0.05–0.95 (default ${DEFAULT_GUARDRAILS.coordinatorThresholdRatio}).`,
    zhHint: `0.05–0.95（默认 ${DEFAULT_GUARDRAILS.coordinatorThresholdRatio}）。`,
  },
  {
    key: 'workerThresholdRatio', kind: 'number', min: 0.05, max: 0.95, step: 0.01,
    label: 'Worker compaction ratio', zh: '工作角色压缩阈值比例',
    hint: `0.05–0.95 (default ${DEFAULT_GUARDRAILS.workerThresholdRatio}).`,
    zhHint: `0.05–0.95（默认 ${DEFAULT_GUARDRAILS.workerThresholdRatio}）。`,
  },
  {
    key: 'retainRatio', kind: 'number', min: 0.01, max: 0.5, step: 0.01,
    label: 'Compaction retain ratio', zh: '压缩尾部保留比例',
    hint: `0.01–0.5, below both thresholds (default ${DEFAULT_GUARDRAILS.retainRatio}).`,
    zhHint: `0.01–0.5，且须低于两类压缩阈值（默认 ${DEFAULT_GUARDRAILS.retainRatio}）。`,
  },
  {
    key: 'headroomTokens', kind: 'number', min: 512, step: 1,
    label: 'Compaction headroom tokens', zh: '压缩预留 tokens',
    hint: `Integer >= 512 (default ${DEFAULT_GUARDRAILS.headroomTokens}).`,
    zhHint: `整数 >= 512（默认 ${DEFAULT_GUARDRAILS.headroomTokens}）。`,
  },
  {
    key: 'maxTokens', kind: 'number', min: 512, step: 1,
    label: 'Compaction summary maxTokens', zh: '压缩摘要最大 tokens',
    hint: `Integer >= 512 (default ${DEFAULT_GUARDRAILS.maxTokens}).`,
    zhHint: `整数 >= 512（默认 ${DEFAULT_GUARDRAILS.maxTokens}）。`,
  },
  {
    key: 'prunerThresholdChars', kind: 'number', min: 256, step: 1,
    label: 'Pruner threshold chars', zh: '工具结果剪枝阈值字符数',
    hint: `Integer >= 256 (default ${DEFAULT_GUARDRAILS.prunerThresholdChars}).`,
    zhHint: `整数 >= 256（默认 ${DEFAULT_GUARDRAILS.prunerThresholdChars}）。`,
  },
  {
    key: 'prunerHeadChars', kind: 'number', min: 0, step: 1,
    label: 'Pruner head chars', zh: '工具结果剪枝保留头部字符数',
    hint: `Integer >= 0 (default ${DEFAULT_GUARDRAILS.prunerHeadChars}).`,
    zhHint: `整数 >= 0（默认 ${DEFAULT_GUARDRAILS.prunerHeadChars}）。`,
  },
  {
    key: 'prunerTailChars', kind: 'number', min: 0, step: 1,
    label: 'Pruner tail chars', zh: '工具结果剪枝保留尾部字符数',
    hint: `Integer >= 0 (default ${DEFAULT_GUARDRAILS.prunerTailChars}).`,
    zhHint: `整数 >= 0（默认 ${DEFAULT_GUARDRAILS.prunerTailChars}）。`,
  },
  {
    key: 'spillMaxInlineTokens', kind: 'number', min: 0, step: 1,
    label: 'Preset spill maxInlineTokens', zh: '预设写入截断上限 tokens',
    hint: `0 disables preset spill-policy (default ${DEFAULT_GUARDRAILS.spillMaxInlineTokens}).`,
    zhHint: `设为 0 关闭预设级截断（默认 ${DEFAULT_GUARDRAILS.spillMaxInlineTokens}）。`,
  },
  {
    key: 'minWaitTimeoutMs', kind: 'number', min: 0, max: 3600000, step: 1000,
    label: 'Min wait_agent timeout (ms)', zh: 'wait_agent 最小超时 (ms)',
    hint: `0 disables guard (default ${DEFAULT_GUARDRAILS.minWaitTimeoutMs}).`,
    zhHint: `设为 0 关闭拦截（默认 ${DEFAULT_GUARDRAILS.minWaitTimeoutMs}）。`,
  },
  {
    key: 'bypassAutoReviewForReadOnly', kind: 'boolean',
    label: 'Bypass auto-review for read-only roles', zh: '只读角色跳过 auto-review 审查',
    hint: 'Downgrades read-only children from auto to workspace-write.',
    zhHint: '启动只读子角色时将 auto 降为 workspace-write（仍禁止写和 Shell）。',
  },
];

const HOST_EXTENSION_SECTIONS = [
  {
    ns: 'spill-policy',
    title: 'Host Spill Policy',
    zh: '宿主写入截断',
    fields: [
      { kind: 'number', path: ['maxInlineTokens'], label: 'Max inline tokens', zh: '内联上限 tokens', min: 0, step: 1 },
    ],
  },
  {
    ns: 'session-title-llm',
    title: 'Session Title Route',
    zh: '会话标题模型路由',
    fields: [
      { kind: 'text', path: ['provider'], label: 'Provider', zh: '提供方' },
      { kind: 'text', path: ['model'], label: 'Model', zh: '模型' },
    ],
  },
  {
    ns: 'auto-review',
    title: 'Auto Review Guardrails',
    zh: 'Auto Review 审查护栏',
    fields: [
      { kind: 'boolean', path: ['bypassReadOnlyTools'], label: 'Bypass read-only tools', zh: '跳过只读工具审查' },
      { kind: 'text', path: ['provider'], label: 'Reviewer provider', zh: '审查提供方' },
      { kind: 'text', path: ['model'], label: 'Reviewer model', zh: '审查模型' },
    ],
  },
];

function formatRoute(value) {
  if (value === undefined || value === null) return '';
  const { provider, model, reasoningEffort } = value;
  const parts = [provider, model];
  if (reasoningEffort !== undefined) parts.push(reasoningEffort);
  // A route with a reserved delimiter can come from Web or YAML. Display any
  // unrepresentable route with a marker that prevents an accidental rewrite.
  if (parts.some(part => typeof part !== 'string' || !part.trim() || part.includes(DELIMITER))) {
    return `:: ${JSON.stringify(value)}`;
  }
  return parts.join(' :: ');
}

function parseRoute(text) {
  if (!text.trim()) return { kind: 'clear' };

  const parts = text.split(DELIMITER).map(part => part.trim());
  if (parts.length < 2 || parts.length > 3 || parts.some(part => !part)) return undefined;

  const [provider, model, reasoningEffort] = parts;
  const value = { provider, model };
  if (reasoningEffort !== undefined) value.reasoningEffort = reasoningEffort;
  return { kind: 'set', value };
}

const title = 'Agent Teams Role Presets';
const descriptions = { zh: 'Agent Teams 角色预设' };
const section = {
  ns: ROUTING_NAMESPACE,
  title,
  descriptions,
  page: { id: ROUTING_NAMESPACE, title, descriptions },
  fields: [
    ...Object.keys(ROUTING_ROLES).map(role => {
      const [label, zh] = TITLES[role];
      return {
        kind: 'text',
        path: ['routes', role],
        label,
        descriptions: { zh },
        hint: `${FORMAT}. Blank clears. Use Web or YAML for IDs with ::.`,
        hintDescriptions: { zh: `${FORMAT}（提供方、模型、可选强度）。留空清除。含 :: 的 ID 请用 Web 或 YAML 编辑。` },
        format: formatRoute,
        parse: parseRoute,
      };
    }),
    ...GUARDRAIL_FIELDS.map(field => ({
      kind: field.kind,
      path: ['guardrails', field.key],
      label: field.label,
      descriptions: { zh: field.zh },
      hint: field.hint,
      hintDescriptions: { zh: field.zhHint },
      ...(field.min === undefined ? {} : { min: field.min }),
      ...(field.max === undefined ? {} : { max: field.max }),
      ...(field.step === undefined ? {} : { step: field.step }),
    })),
  ],
};

function registerHostExtensionSections(owner) {
  const settings = owner.get?.('settings');
  const described = typeof settings?.describe === 'function' ? settings.describe() : undefined;
  const entries = Array.isArray(described)
    ? described
    : Array.isArray(described?.forms) ? described.forms : [];
  const served = new Set(
    entries
      .filter(entry => entry && entry.writable !== false && typeof entry.ns === 'string')
      .map(entry => entry.ns),
  );
  if (served.size === 0) return;

  for (const spec of HOST_EXTENSION_SECTIONS) {
    if (!served.has(spec.ns)) continue;
    try {
      owner.effect(() => owner[SERVICE].register({
        ns: spec.ns,
        title: spec.title,
        descriptions: { zh: spec.zh },
        page: { id: ROUTING_NAMESPACE, title, descriptions },
        fields: spec.fields.map(field => ({
          kind: field.kind,
          path: field.path,
          label: field.label,
          descriptions: { zh: field.zh },
          ...(field.min === undefined ? {} : { min: field.min }),
          ...(field.step === undefined ? {} : { step: field.step }),
        })),
      }));
    } catch (error) {
      owner.logger.warn(`Could not register ${spec.ns} in TUI settings: ${error.message}`);
    }
  }
}

export function registerTuiRouting(ctx) {
  // The routing row can start before the TUI begins tracking activations.
  // Activate a child of this row only while the TUI registry is available.
  ctx.inject([SERVICE], function routingTui(owner) {
    try {
      owner.effect(() => owner[SERVICE].register(section));
    } catch (error) {
      owner.logger.warn(`Could not register ${ROUTING_NAMESPACE} in TUI settings: ${error.message}`);
    }
    registerHostExtensionSections(owner);
  });
}
