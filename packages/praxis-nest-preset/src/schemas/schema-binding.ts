export interface SchemaBinding {
  path: string;
  operation?: 'get' | 'post' | 'put' | 'delete';
  schemaType?: 'request' | 'response';
  dto: any;
  idField?: string;
}

const REGISTRY: SchemaBinding[] = [];

export function registerSchemaBinding(binding: SchemaBinding) {
  REGISTRY.push({ schemaType: 'response', operation: 'get', ...binding });
}

export function findSchemaBinding(path: string, operation: string, schemaType: string): SchemaBinding | undefined {
  const match = REGISTRY.find(
    (b) => b.path === path && (b.operation || 'get') === operation && (b.schemaType || 'response') === schemaType,
  );
  if (match) return match;
  const prefix = process.env.PRAXIS_API_PREFIX || '';
  if (prefix && path?.startsWith(prefix)) {
    const normalized = path.substring(prefix.length) || '/';
    return REGISTRY.find(
      (b) => b.path === normalized && (b.operation || 'get') === operation && (b.schemaType || 'response') === schemaType,
    );
  }
  return undefined;
}

export function allBindings(): SchemaBinding[] {
  return [...REGISTRY];
}
