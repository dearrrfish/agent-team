export const ROUTING_NAMESPACE = 'agent-team-routing';
export const ROUTING_SERVICE = 'agentTeamRouting';

export const ROUTING_ROLES = Object.freeze(Object.fromEntries(
  ['explorer', 'design-agent', 'implementer', 'ops', 'reviewer'].map(role => [role, Object.freeze({
    preset: `agent-team-${role}`,
    tool: `subagent_${role.replaceAll('-', '_')}`,
  })]),
));

// Matches '\n\n[... tool result middle pruned ...]\n\n' in @deepseek-ai/dsh-compaction-tool-result-pruner.
export const PRUNE_MARKER_LENGTH = 38;

export const DEFAULT_GUARDRAILS = Object.freeze({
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
});

const GUARDRAIL_SPECS = Object.freeze({
  coordinatorThresholdRatio: { type: 'number', min: 0.05, max: 0.95, integer: false },
  workerThresholdRatio: { type: 'number', min: 0.05, max: 0.95, integer: false },
  retainRatio: { type: 'number', min: 0.01, max: 0.5, integer: false },
  headroomTokens: { type: 'number', min: 512, integer: true },
  maxTokens: { type: 'number', min: 512, integer: true },
  prunerThresholdChars: { type: 'number', min: 256, integer: true },
  prunerHeadChars: { type: 'number', min: 0, integer: true },
  prunerTailChars: { type: 'number', min: 0, integer: true },
  spillMaxInlineTokens: { type: 'number', min: 0, integer: true },
  minWaitTimeoutMs: { type: 'number', min: 0, max: 3600000, integer: true },
  bypassAutoReviewForReadOnly: { type: 'boolean' },
});

function buildNumberSchema(z, spec, defaultValue) {
  let s = z.number();
  if (spec.integer && typeof s.step === 'function') s = s.step(1);
  if (spec.min !== undefined && typeof s.min === 'function') s = s.min(spec.min);
  if (spec.max !== undefined && typeof s.max === 'function') s = s.max(spec.max);
  return typeof s.default === 'function' ? s.default(defaultValue) : s;
}

function buildBooleanSchema(z, defaultValue) {
  const s = z.boolean();
  return typeof s.default === 'function' ? s.default(defaultValue) : s;
}

export function createRoutingConfig(z) {
  const id = z.string().pattern(/\S/);
  const route = z.object({
    provider: id.required(),
    model: id.required(),
    reasoningEffort: id,
  }).default(undefined);
  const routes = z.object(Object.fromEntries(Object.keys(ROUTING_ROLES).map(role => [role, route])));
  const guardrailsFields = {};
  for (const [key, spec] of Object.entries(GUARDRAIL_SPECS)) {
    guardrailsFields[key] = spec.type === 'boolean'
      ? buildBooleanSchema(z, DEFAULT_GUARDRAILS[key])
      : buildNumberSchema(z, spec, DEFAULT_GUARDRAILS[key]);
  }
  const guardrails = z.object(guardrailsFields);
  const config = z.object({
    routes: routes.default({}).volatile(),
    guardrails: guardrails.default({}).volatile(),
  });
  const standard = config['~standard'];

  // Cordis calls Standard Schema. Keep Schemastery's object shape for Settings
  // projection, and check the input before Schemastery can discard unknown keys.
  Object.defineProperty(config, '~standard', {
    value: {
      ...standard,
      validate(raw) {
        const issues = [];
        const input = normalizeRoot(raw === undefined ? {} : raw, config, issues);
        return issues.length ? { issues } : standard.validate(input);
      },
    },
  });
  return config;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && (
    Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null
  );
}

function normalizeRoot(value, configSchema, issues) {
  if (!isPlainObject(value)) {
    issues.push({ path: [], message: 'Expected a plain object.' });
    return;
  }
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === 'routes') {
      result.routes = normalize(child, configSchema.dict.routes, ['routes'], issues);
    } else if (key === 'guardrails') {
      result.guardrails = normalizeGuardrails(child, ['guardrails'], issues);
    } else {
      issues.push({ path: [key], message: 'Unknown routing configuration field.' });
    }
  }
  return result;
}

function normalizeGuardrails(value, path, issues) {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'Expected a plain object.' });
    return;
  }
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    const childPath = [...path, key];
    if (!Object.hasOwn(GUARDRAIL_SPECS, key)) {
      issues.push({ path: childPath, message: 'Unknown guardrails configuration field.' });
      continue;
    }
    const spec = GUARDRAIL_SPECS[key];
    if (spec.type === 'boolean') {
      if (typeof child !== 'boolean') {
        issues.push({ path: childPath, message: 'Expected a boolean.' });
        continue;
      }
      result[key] = child;
    } else {
      if (typeof child !== 'number' || !Number.isFinite(child)) {
        issues.push({ path: childPath, message: 'Expected a finite number.' });
        continue;
      }
      if (spec.integer && !Number.isInteger(child)) {
        issues.push({ path: childPath, message: 'Expected an integer.' });
        continue;
      }
      if (spec.min !== undefined && child < spec.min) {
        issues.push({ path: childPath, message: `Expected a value >= ${spec.min}.` });
        continue;
      }
      if (spec.max !== undefined && child > spec.max) {
        issues.push({ path: childPath, message: `Expected a value <= ${spec.max}.` });
        continue;
      }
      result[key] = child;
    }
  }
  if (issues.length === 0) {
    const effective = { ...DEFAULT_GUARDRAILS, ...result };
    if (effective.retainRatio >= effective.coordinatorThresholdRatio) {
      issues.push({
        path: [...path, 'retainRatio'],
        message: `retainRatio (${effective.retainRatio}) must be less than coordinatorThresholdRatio (${effective.coordinatorThresholdRatio}).`,
      });
    }
    if (effective.retainRatio >= effective.workerThresholdRatio) {
      issues.push({
        path: [...path, 'retainRatio'],
        message: `retainRatio (${effective.retainRatio}) must be less than workerThresholdRatio (${effective.workerThresholdRatio}).`,
      });
    }
    const emittedChars = effective.prunerHeadChars + PRUNE_MARKER_LENGTH + effective.prunerTailChars;
    if (emittedChars > effective.prunerThresholdChars) {
      issues.push({
        path: [...path, 'prunerThresholdChars'],
        message: `prunerHeadChars + marker (${PRUNE_MARKER_LENGTH}) + prunerTailChars (${emittedChars}) must be <= prunerThresholdChars (${effective.prunerThresholdChars}).`,
      });
    }
  }
  return result;
}

function normalize(value, schema, path, issues) {
  if (schema.type === 'string') {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed) return trimmed;
    issues.push({ path, message: 'Expected a non-empty string.' });
    return;
  }

  if (!isPlainObject(value)) {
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

export function createRoutingService(routes, guardrails, subscribe) {
  return Object.freeze({
    get(role) {
      if (!Object.hasOwn(ROUTING_ROLES, role)) return undefined;
      const route = routes.get()[role];
      return route === undefined ? undefined : { ...route };
    },
    getGuardrails() {
      const current = guardrails?.get?.();
      return Object.freeze({ ...DEFAULT_GUARDRAILS, ...(isPlainObject(current) ? current : {}) });
    },
    subscribe(listener) {
      if (typeof subscribe !== 'function' || typeof listener !== 'function') return () => {};
      return subscribe(listener);
    },
  });
}
