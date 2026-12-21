import z from '@deepseek-ai/schemastery';
import { ROUTING_NAMESPACE, ROUTING_SERVICE, createRoutingConfig, createRoutingService } from './routing-contract.js';
import { registerTuiRouting } from './routing-tui.js';

export const name = ROUTING_NAMESPACE;
export const Config = createRoutingConfig(z);

export function apply(ctx, config) {
  const listeners = new Set();
  const subscribe = listener => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };
  ctx.on('loader/volatile-update', () => {
    for (const listener of [...listeners]) {
      listener();
    }
  });
  ctx.provide(ROUTING_SERVICE, createRoutingService(config.routes, config.guardrails, subscribe));
  registerTuiRouting(ctx);
}
