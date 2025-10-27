"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerSchemaBinding = registerSchemaBinding;
exports.findSchemaBinding = findSchemaBinding;
exports.allBindings = allBindings;
const REGISTRY = [];
function registerSchemaBinding(binding) {
    REGISTRY.push({ schemaType: 'response', operation: 'get', ...binding });
}
function findSchemaBinding(path, operation, schemaType) {
    const match = REGISTRY.find((b) => b.path === path && (b.operation || 'get') === operation && (b.schemaType || 'response') === schemaType);
    if (match)
        return match;
    const prefix = process.env.PRAXIS_API_PREFIX || '';
    if (prefix && (path?.startsWith(prefix))) {
        const normalized = path.substring(prefix.length) || '/';
        return REGISTRY.find((b) => b.path === normalized && (b.operation || 'get') === operation && (b.schemaType || 'response') === schemaType);
    }
    return undefined;
}
function allBindings() {
    return [...REGISTRY];
}
//# sourceMappingURL=schema-binding.js.map
