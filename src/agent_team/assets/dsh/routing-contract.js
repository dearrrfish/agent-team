export const ROUTING_NAMESPACE = 'agent-team-routing';
export const ROUTING_SERVICE = 'agentTeamRouting';

export const ROUTING_ROLES = Object.freeze(Object.fromEntries(
  ['explorer', 'design-agent', 'implementer', 'ops', 'reviewer'].map(role => [role, Object.freeze({
    preset: `agent-team-${role}`,
    tool: `subagent_${role.replaceAll('-', '_')}`,
  })]),
));

export function createRoutingConfig(z) {
  const id = z.string().pattern(/\S/);
  const route = z.object({
    provider: id.required(),
    model: id.required(),
    reasoningEffort: id,
  }).default(undefined);
  const routes = z.object(Object.fromEntries(Object.keys(ROUTING_ROLES).map(role => [role, route])));
  const config = z.object({ routes: routes.default({}).volatile() });
  const standard = config['~standard'];

  // Cordis calls Standard Schema. Keep Schemastery's object shape for Settings
  // projection, and check the input before Schemastery can discard unknown keys.
  Object.defineProperty(config, '~standard', {
    value: {
      ...standard,
      validate(raw) {
        const issues = [];
        const input = normalize(raw === undefined ? {} : raw, config, [], issues);
        return issues.length ? { issues } : standard.validate(input);
      },
    },
  });
  return config;
}

function normalize(value, schema, path, issues) {
  if (schema.type === 'string') {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed) return trimmed;
    issues.push({ path, message: 'Expected a non-empty string.' });
    return;
  }

  if (value === null || typeof value !== 'object' || (
    Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null
  )) {
    issues.push({ path, message: 'Expected a plain object.' });
    return;
  }

  const result = {};
  for (const [key, child] of Object.entries(value)) {
    const childPath = [...path, key];
    if (Object.hasOwn(schema.dict, key)) {
      result[key] = normalize(child, schema.dict[key], childPath, issues);
    } else {
      issues.push({ path: childPath, message: 'Unknown routing configuration field.' });
    }
  }
  return result;
}

export function createRoutingService(routes) {
  return Object.freeze({
    get(role) {
      if (!Object.hasOwn(ROUTING_ROLES, role)) return undefined;
      const route = routes.get()[role];
      return route === undefined ? undefined : { ...route };
    },
  });
}
