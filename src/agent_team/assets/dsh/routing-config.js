import z from '@deepseek-ai/schemastery';
import { ROUTING_NAMESPACE, ROUTING_SERVICE, createRoutingConfig, createRoutingService } from './routing-contract.js';
import { registerTuiRouting } from './routing-tui.js';

export const name = ROUTING_NAMESPACE;
export const Config = createRoutingConfig(z);

export function apply(ctx, config) {
  ctx.provide(ROUTING_SERVICE, createRoutingService(config.routes));
  registerTuiRouting(ctx);
}
