export const name = 'agent-team-role-policy';
export const inject = ['tools'];

const readTools = ['read', 'read_image', 'glob', 'grep'];
const webTools = ['web_search', 'web_fetch'];
const shell = process.platform === 'win32' ? 'pwsh' : 'bash';
const writeTools = [...readTools, 'edit', 'write', shell, 'job_list', 'job_output', 'job_kill'];
const taskTools = ['team_task_list', 'team_task_get', 'team_task_update'];
const roleTools = {
  coordinator: [
    ...writeTools, ...webTools, 'ask_user_question', 'skill', 'subagent', 'list_agents', 'send_message', 'wait_agent',
    'team_task_create',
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

  ctx.effect(() => ctx.tools.guard(({ name }) => {
    if (!isAllowed(name)) {
      return `Tool ${name} is unavailable to the Agent Teams ${role} role.`;
    }
  }), 'agent-team-role-guard');
}
