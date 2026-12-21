import { ROUTING_ROLES, ROUTING_SERVICE } from './routing-contract.js';

export const name = 'agent-team-routing-tools';
export const inject = ['tools', 'subagents'];

const parameters = {
  type: 'object',
  additionalProperties: false,
  required: ['description', 'prompt'],
  properties: {
    description: { type: 'string', description: 'A short, 3–5 word task label in the user’s language.' },
    prompt: { type: 'string', description: 'The complete task. The child does not see this conversation.' },
    name: { type: 'string', description: 'A unique sibling name of up to 32 lowercase letters, digits, or hyphens, starting with a letter. Omit for an automatic name.' },
  },
};

const output = {
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['kind', 'name'],
    properties: {
      kind: { type: 'string', const: 'activation' },
      name: { type: 'string' },
    },
  },
  render: (_args, value) => [{ type: 'text', text: `started subagent ${value.name}` }],
  presentationMeta: (_args, value) => ({ kind: value.kind, name: value.name }),
};

export function apply(ctx) {
  for (const [role, { preset, tool }] of Object.entries(ROUTING_ROLES)) {
    ctx.effect(() => ctx.tools.register({
      name: tool,
      description: `Start an Agent Teams ${role} on a self-contained task. Returns its name for follow-up with send_message. DSH delivers the completion notice asynchronously; end the turn by default instead of polling wait_agent unless explicitly required to wait.`,
      parameters,
      output,
      host: 'independent',
      isConcurrencySafe: () => true,
      finalizeContent(_exec, result) {
        const info = result.isError ? result.error.info : undefined;
        if (info?.name === 'LlmError') {
          return [...result.content, {
            type: 'text',
            text: `The ${role} route failed (${info.code}). Check Agent Teams role routing in Web Plugins or TUI /settings.`,
          }];
        }
      },
      async execute(args, exec) {
        if (!exec.agent) {
          throw new Error(`${tool} requires a calling agent.`);
        }
        if (args === null || typeof args !== 'object' || Array.isArray(args)
          || typeof args.description !== 'string' || !args.description.trim()
          || typeof args.prompt !== 'string'
          || (args.name !== undefined && typeof args.name !== 'string')
          || Object.keys(args).some(key => !Object.hasOwn(parameters.properties, key))) {
          throw new TypeError(`${tool} requires a non-empty description, a string prompt, and only an optional string name.`);
        }
        exec.signal.throwIfAborted();
        const pinned = ctx.get(ROUTING_SERVICE)?.get(role);
        const route = pinned ?? ctx.get('subagentModelSelection')?.defaultRoute();
        // An own undefined effort lets the adapter choose its default even on the parent’s route.
        const agentOptions = route === undefined ? undefined : {
          provider: route.provider,
          model: route.model,
          reasoningEffort: pinned?.reasoningEffort,
        };
        const maxDepth = ctx.subagents.resolveMaxDepth();
        const started = await ctx.subagents.startActivation({
          provider: 'spawn',
          agentPreset: preset,
          label: args.description,
          prompt: [{ type: 'text', text: args.prompt }],
          parent: exec.agent,
          signal: exec.signal,
          delivery: 'parent',
          ...(args.name === undefined ? {} : { name: args.name }),
          ...(agentOptions === undefined ? {} : { agentOptions }),
          ...(maxDepth === undefined ? {} : { maxDepth }),
        });
        return { kind: 'activation', name: started.name };
      },
    }));
  }
}
