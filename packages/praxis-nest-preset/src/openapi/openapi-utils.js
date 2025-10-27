"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.filterOpenApiByPath = filterOpenApiByPath;
exports.extractSchemaNameFromRef = extractSchemaNameFromRef;
function filterOpenApiByPath(doc, path) {
    const components = { ...(doc.components ?? {}), schemas: doc.components?.schemas ?? {} };
    const filtered = {
        openapi: doc.openapi,
        info: doc.info,
        servers: doc.servers,
        components,
        paths: {},
        tags: doc.tags,
        externalDocs: doc.externalDocs,
        security: doc.security,
    };
    const selectedPath = doc.paths?.[path];
    if (!selectedPath)
        return filtered;
    filtered.paths[path] = selectedPath;
    // components already set with schemas above
    return filtered;
}
function extractSchemaNameFromRef(ref) {
    if (!ref)
        return undefined;
    const idx = ref.lastIndexOf('/');
    return idx >= 0 ? ref.substring(idx + 1) : ref;
}
//# sourceMappingURL=openapi-utils.js.map