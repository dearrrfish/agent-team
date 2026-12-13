import { ROUTING_NAMESPACE, ROUTING_ROLES } from './routing-contract.js';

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
  fields: Object.keys(ROUTING_ROLES).map(role => {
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
};

export function registerTuiRouting(ctx) {
  // The routing row can start before the TUI begins tracking activations.
  // Activate a child of this row only while the TUI registry is available.
  ctx.inject([SERVICE], function routingTui(owner) {
    try {
      owner.effect(() => owner[SERVICE].register(section));
    } catch (error) {
      owner.logger.warn(`Could not register ${ROUTING_NAMESPACE} in TUI settings: ${error.message}`);
    }
  });
}
