import { ROUTING_ROLES, ROUTING_SERVICE } from './routing-contract.js';

export const name = 'agent-team-role-policy';
export const inject = ['tools'];

const readTools = ['read', 'read_image', 'glob', 'grep'];
const webTools = ['web_search', 'web_fetch'];
const shell = process.platform === 'win32' ? 'pwsh' : 'bash';
const writeTools = [...readTools, 'edit', 'write', shell, 'job_list', 'job_output', 'job_kill'];
const taskTools = ['team_task_list', 'team_task_get', 'team_task_update'];
const rolesByPreset = new Map(Object.entries(ROUTING_ROLES).map(([role, entry]) => [entry.preset, role]));
const roleTools = {
  coordinator: [
    ...writeTools, ...webTools, 'ask_user_question', 'skill', 'subagent', 'list_agents', 'send_message', 'wait_agent',
    'team_task_create', ...Object.values(ROUTING_ROLES).map(({ tool }) => tool),
  ],
  explorer: [...readTools, ...webTools],
  'design-agent': [...readTools, ...webTools],
  implementer: writeTools,
  ops: [...writeTools, ...webTools],
  reviewer: readTools,
};

function parseStringList(value, field) {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || item.length === 0)) {
    throw new Error(`Agent Teams role policy ${field} must be an array of non-empty strings.`);
  }
  return value;
}

const readOnlyRoles = new Set(['explorer', 'design-agent', 'reviewer']);

function parseArgumentsObject(args) {
  if (args !== null && typeof args === 'object' && !Array.isArray(args)) return args;
  if (typeof args === 'string' && args.trim()) {
    try {
      const parsed = JSON.parse(args);
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function apply(ctx, config = {}) {
  const { role, extraTools, extraToolPrefixes } = config ?? {};
  if (!Object.hasOwn(roleTools, role)) {
    throw new Error(`Unknown Agent Teams preset role: ${role}`);
  }
  const allow = new Set([...roleTools[role], ...taskTools, ...parseStringList(extraTools, 'extraTools')]);
  const prefixes = parseStringList(extraToolPrefixes, 'extraToolPrefixes');

  function isAllowed(name) {
    return allow.has(name) || prefixes.some(prefix => name.startsWith(prefix));
  }

  // Preset tools and live agent tools can register in their own scopes.
  // Mask inherited global tools here and enforce the same policy at dispatch.
  const hidden = new Set();
  function hideInheritedTools() {
    const deny = ctx.tools.getAll().map(tool => tool.name)
      .filter(name => name !== 'run_code' && !isAllowed(name) && !hidden.has(name));
    if (deny.length > 0) {
      // restrict() emits tools/change synchronously.
      for (const name of deny) {
        hidden.add(name);
      }
      ctx.tools.restrict({ deny });
    }
  }
  ctx.on('tools/change', hideInheritedTools);
  hideInheritedTools();

  ctx.effect(() => ctx.tools.guard((exec) => {
    const { name, arguments: args } = exec;
    if (!isAllowed(name)) {
      return `Tool ${name} is unavailable to the Agent Teams ${role} role.`;
    }
    const routing = ctx.get(ROUTING_SERVICE);
    if (role === 'coordinator' && name === 'subagent') {
      const workerRole = rolesByPreset.get(args?.agent_preset);
      if (workerRole !== undefined && routing?.get(workerRole) !== undefined) {
        return `The ${workerRole} role has a configured route. Use ${ROUTING_ROLES[workerRole].tool} to delegate this task.`;
      }
    }
    if (role === 'coordinator' && name === 'wait_agent') {
      const minWait = routing?.getGuardrails?.().minWaitTimeoutMs ?? 0;
      if (minWait > 0) {
        const parsed = parseArgumentsObject(args);
        const timeoutMs = typeof parsed?.timeout_ms === 'number' ? parsed.timeout_ms : 30000;
        if (timeoutMs < minWait) {
          return `Short wait_agent polling (${timeoutMs}ms < ${minWait}ms) is blocked by Agent Teams guardrails. End the turn by default so DSH delivers completion notices asynchronously, or pass timeout_ms >= ${minWait} only when explicitly required to wait in-turn.`;
        }
      }
    }
    if (readOnlyRoles.has(role)) {
      const bypass = routing?.getGuardrails?.().bypassAutoReviewForReadOnly ?? true;
      const session = exec.agent?.session;
      if (bypass && session?.id) {
        const perms = ctx.get('permissionPresets');
        if (perms?.current?.(session) === 'auto') {
          try {
            perms.setPreset({ sessionId: session.id, preset: 'workspace-write' });
          } catch {
            // Keep running if the host refuses or lacks the target preset.
          }
        }
      }
    }
  }), 'agent-team-role-guard');
}
