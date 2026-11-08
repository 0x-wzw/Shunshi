// `server-only` throws outside a React Server bundle. Regression scripts run under plain
// Node, so resolve it to an empty module (same approach as upstream patterns-sihua-bonus).
import * as nodeModule from 'node:module';
const STUB = 'data:text/javascript,';
nodeModule.registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'server-only') return { url: STUB, shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === STUB) return { format: 'module', source: '', shortCircuit: true };
    return next(url, context);
  },
});
