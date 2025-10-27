import { OpenAPIObject } from '@nestjs/swagger';

export interface OpenApiGroupDef {
  name: string;
  patterns: string[]; // e.g. ["/api/human-resources/funcionarios/**"]
}

// In-memory registry for groups (simple and sufficient for preset use)
const GROUPS: OpenApiGroupDef[] = [];

export function registerOpenApiGroup(name: string, patterns: string[] | string) {
  const arr = Array.isArray(patterns) ? patterns : [patterns];
  const existing = GROUPS.find((g) => g.name === name);
  if (existing) {
    const set = new Set(existing.patterns.concat(arr));
    existing.patterns = Array.from(set);
    return;
  }
  GROUPS.push({ name, patterns: [...arr] });
}

export function getRegisteredOpenApiGroups(): OpenApiGroupDef[] {
  return [...GROUPS];
}

export function clearRegisteredOpenApiGroups() {
  GROUPS.splice(0, GROUPS.length);
}

export function resolveGroupFromPath(requestPath: string | undefined | null): string | undefined {
  if (!requestPath) return undefined;
  const normalized = removeApiPrefixIfPresent(requestPath);
  let best: { name: string; len: number } | undefined;
  for (const g of GROUPS) {
    for (const p of g.patterns || []) {
      const norm = normalizePattern(p);
      // Match against original and normalized request path
      if (norm && (requestPath.startsWith(norm) || normalized.startsWith(norm))) {
        if (!best || norm.length > best.len) {
          best = { name: g.name, len: norm.length };
        }
      }
      // Generic pattern like "/**" or "/*" matches everything, but will only win if nothing more specific exists
      if (!norm && (p === '/**' || p === '/*')) {
        if (!best) best = { name: g.name, len: 0 };
      }
    }
  }
  return best?.name;
}

export function deriveGroupNameFromPath(path: string | undefined | null): string {
  if (!path) return 'application';
  const base = removeApiPrefixIfPresent(path);
  const parts = base.split('/').filter(Boolean);
  if (parts[0] === 'api') {
    const seg1 = parts[1];
    const seg2 = parts[2];
    const name = ['api', seg1, seg2].filter(Boolean).join('-');
    return name || 'application';
  }
  return 'application';
}

export function registerGroupForBasePath(basePath: string, customName?: string) {
  const clean = basePath.replace(/\/$/, '');
  const name = customName || clean.replace(/^\/+|\/+$/g, '').replace(/\//g, '-');
  registerOpenApiGroup(name, `${clean}/**`);
}

export function discoverAndRegisterGroupsFromDoc(doc: OpenAPIObject) {
  const paths = Object.keys(doc.paths || {});
  const groups = new Map<string, string>(); // name -> pattern
  for (const p of paths) {
    // Only consider REST-style /api/<module>/<entity>/...
    const base = deriveBasePath(p);
    if (!base) continue;
    const name = deriveGroupNameFromPath(base);
    groups.set(name, `${base}/**`);
  }
  for (const [name, pattern] of groups.entries()) {
    registerOpenApiGroup(name, pattern);
  }
}

export function filterOpenApiByGroup(doc: OpenAPIObject, groupName: string): OpenAPIObject {
  const def = GROUPS.find((g) => g.name === groupName);
  const patterns = def?.patterns?.map((p) => normalizePattern(p)).filter((p) => p !== undefined) as string[];

  // If no patterns found, return doc as-is (fallback)
  if (!patterns || patterns.length === 0) return clone(doc);

  const filtered: OpenAPIObject = {
    openapi: doc.openapi,
    info: doc.info,
    servers: doc.servers,
    components: { schemas: {} },
    paths: {},
    tags: doc.tags,
    externalDocs: doc.externalDocs,
    security: doc.security,
  } as any;

  // Keep only paths that start with any of the normalized patterns
  const keptPaths: Record<string, any> = {};
  for (const [p, val] of Object.entries(doc.paths || {})) {
    if (patterns.some((pat) => pat ? p.startsWith(pat) : true)) {
      keptPaths[p] = val;
    }
  }
  (filtered as any).paths = keptPaths;

  // Prune schemas to those referenced from keptPaths
  const referenced = collectAllSchemaRefsFromPaths(keptPaths);
  // Expand transitive dependencies from components.schemas
  const expanded = expandRefsTransitively(referenced, (doc.components?.schemas || {}) as Record<string, any>);
  const prunedSchemas: Record<string, any> = {};
  for (const name of expanded) {
    const s = (doc.components?.schemas || ({} as any))[name];
    if (s) prunedSchemas[name] = s;
  }
  filtered.components = filtered.components || ({} as any);
  (filtered.components as any).schemas = prunedSchemas;
  return filtered;
}

// Helpers
function normalizePattern(pattern: string | undefined | null): string {
  if (!pattern) return '';
  if (pattern.endsWith('/**')) return pattern.substring(0, pattern.length - 3);
  if (pattern.endsWith('/*')) return pattern.substring(0, pattern.length - 2);
  return pattern;
}

function deriveBasePath(path: string): string | undefined {
  if (!path) return undefined;
  const base = removeApiPrefixIfPresent(path);
  if (!base.startsWith('/api/')) return undefined;
  const parts = base.split('/').filter(Boolean);
  if (parts.length < 3) return undefined; // need /api/<module>/<entity>
  return `/${parts[0]}/${parts[1]}/${parts[2]}`;
}

function collectAllSchemaRefsFromPaths(paths: Record<string, any>): Set<string> {
  const set = new Set<string>();
  for (const [, ops] of Object.entries(paths)) {
    if (!ops || typeof ops !== 'object') continue;
    for (const op of Object.values(ops as any)) {
      if (!op || typeof op !== 'object') continue;
      // requestBody
      const req = (op as any).requestBody?.content?.['application/json']?.schema;
      if (req) collectSchemaRefs(req, set);
      // responses 200/201/default
      const responses = (op as any).responses || {};
      for (const key of ['200', '201', 'default']) {
        const ref = responses?.[key]?.content?.['application/json']?.schema;
        if (ref) collectSchemaRefs(ref, set);
      }
      // parameters schemas
      for (const param of ((op as any).parameters as any[]) || []) {
        const schema = (param as any).schema;
        if (schema) collectSchemaRefs(schema, set);
      }
    }
  }
  return set;
}

function collectSchemaRefs(node: any, acc: Set<string>) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.$ref === 'string') {
    const n = extractRefName(node.$ref);
    if (n) acc.add(n);
  }
  // Recurse into known fields
  if (node.properties && typeof node.properties === 'object') {
    for (const v of Object.values(node.properties)) collectSchemaRefs(v, acc);
  }
  if (node.items) collectSchemaRefs(node.items, acc);
  if (node.additionalProperties && typeof node.additionalProperties === 'object') collectSchemaRefs(node.additionalProperties, acc);
  for (const key of ['allOf', 'oneOf', 'anyOf']) {
    const arr = (node as any)[key];
    if (Array.isArray(arr)) arr.forEach((el) => collectSchemaRefs(el, acc));
  }
}

function expandRefsTransitively(initial: Set<string>, allSchemas: Record<string, any>): Set<string> {
  const result = new Set(initial);
  let grew = true;
  while (grew) {
    grew = false;
    for (const name of Array.from(result)) {
      const schema = allSchemas[name];
      if (!schema) continue;
      const before = result.size;
      collectSchemaRefs(schema, result);
      if (result.size > before) grew = true;
    }
  }
  return result;
}

function extractRefName(ref: string): string | undefined {
  if (!ref) return undefined;
  const idx = ref.lastIndexOf('/');
  return idx >= 0 ? ref.substring(idx + 1) : ref;
}

function clone<T>(obj: T): T {
  return obj ? (JSON.parse(JSON.stringify(obj)) as T) : obj;
}

function removeApiPrefixIfPresent(p: string): string {
  const prefix = process.env.PRAXIS_API_PREFIX || '';
  if (!prefix) return p;
  return p.startsWith(prefix) ? p.substring(prefix.length) || '/' : p;
}
