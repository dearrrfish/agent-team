// Keep the native preset behavior while applying live Agent Teams guardrails
// and letting each bundle entry expose its own display metadata.
import AgentPreset from '@deepseek-ai/dsh-agent-preset';
import { DEFAULT_GUARDRAILS, ROUTING_SERVICE } from './routing-contract.js';

const groupSymbol = Reflect.ownKeys(AgentPreset).find(key => typeof key === 'symbol' && key.description === 'cordis.group');
const initSymbol = Reflect.ownKeys(AgentPreset.prototype).find(key => typeof key === 'symbol' && key.description === 'cordis.init');

export function applyGuardrailsToPresetConfig(baseConfig, rawGuardrails) {
  const g = { ...DEFAULT_GUARDRAILS, ...(rawGuardrails ?? {}) };
  const isCoordinator = baseConfig.id === 'agent-team-coordinator';
  const thresholdRatio = isCoordinator ? g.coordinatorThresholdRatio : g.workerThresholdRatio;
  const plugins = [];

  for (const row of baseConfig.plugins ?? []) {
    if (row?.id === 'preset-spill-policy') continue;
    if (row?.id === 'role-policy' && g.spillMaxInlineTokens > 0) {
      plugins.push({
        id: 'preset-spill-policy',
        name: '@deepseek-ai/dsh-spill-policy',
        config: { maxInlineTokens: g.spillMaxInlineTokens },
      });
    }
    if (row?.id === 'compaction' && Array.isArray(row.config)) {
      const nextCompaction = row.config.map(child => {
        if (child?.id === 'compaction-basic') {
          return {
            ...child,
            config: {
              ...(child.config ?? {}),
              thresholdRatio,
              retainRatio: g.retainRatio,
              headroomTokens: g.headroomTokens,
              maxTokens: g.maxTokens,
            },
          };
        }
        if (child?.id === 'tool-result-pruner') {
          return {
            ...child,
            config: {
              ...(child.config ?? {}),
              thresholdChars: g.prunerThresholdChars,
              headChars: g.prunerHeadChars,
              tailChars: g.prunerTailChars,
            },
          };
        }
        return child;
      });
      plugins.push({ ...row, config: nextCompaction });
      continue;
    }
    plugins.push(row);
  }

  return { ...baseConfig, plugins };
}

class GuardrailedAgentPreset {
  static inject = AgentPreset.inject;
  static Config = AgentPreset.Config;

  constructor(ctx, config) {
    this.ctx = ctx;
    this.config = config;
  }

  async *[initSymbol]() {
    const readGuardrails = () => this.ctx.get(ROUTING_SERVICE)?.getGuardrails?.() ?? DEFAULT_GUARDRAILS;
    let lastSnapshot = JSON.stringify(readGuardrails());
    let currentDispose = await this.ctx.agentPresets.register(
      applyGuardrailsToPresetConfig(this.config, readGuardrails()),
    );
    let stopped = false;
    let queue = Promise.resolve();

    const sync = () => {
      queue = queue.then(async () => {
        if (stopped) return;
        const nextGuardrails = readGuardrails();
        const nextSnapshot = JSON.stringify(nextGuardrails);
        if (nextSnapshot === lastSnapshot) return;
        lastSnapshot = nextSnapshot;
        const previous = currentDispose;
        currentDispose = undefined;
        await previous?.();
        if (stopped) return;
        currentDispose = await this.ctx.agentPresets.register(
          applyGuardrailsToPresetConfig(this.config, nextGuardrails),
        );
      }).catch(error => {
        this.ctx.logger?.warn?.(`Could not refresh ${this.config.id} guardrails: ${error?.message ?? error}`);
      });
    };

    const detachRouting = [];
    this.ctx.inject?.([ROUTING_SERVICE], owner => {
      const service = owner[ROUTING_SERVICE];
      const off = service?.subscribe?.(sync);
      if (off) {
        owner.effect?.(() => off);
        detachRouting.push(off);
      }
      sync();
    });

    yield async () => {
      stopped = true;
      for (const off of detachRouting) off();
      await queue;
      await currentDispose?.();
    };
  }
}

if (groupSymbol !== undefined) {
  GuardrailedAgentPreset[groupSymbol] = AgentPreset[groupSymbol];
}

export default GuardrailedAgentPreset;
