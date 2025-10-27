import { OpenAPIObject } from '@nestjs/swagger';

/**
 * Recursively resolves internal $ref to #/components/schemas/* inside a schema node.
 * Mutates a cloned copy of the input schema; does not modify the original map.
 */
export function resolveInternalRefs(rootSchema: any, allSchemas: Record<string, any>): any {
  const seen = new Set<string>();
  return resolveNode(clone(rootSchema), allSchemas, seen);
}

function resolveNode(node: any, allSchemas: Record<string, any>, seen: Set<string>): any {
  if (!node || typeof node !== 'object') return node;

  // If the node itself is a ref
  if (node.$ref && typeof node.$ref === 'string') {
    const name = extractInternalRefName(node.$ref);
    if (name && allSchemas[name]) {
      if (seen.has(name)) {
        // Break cycles by keeping the $ref as-is
        return node;
      }
      seen.add(name);
      const resolved = resolveNode(clone(allSchemas[name]), allSchemas, seen);
      seen.delete(name);
      return resolved;
    }
    return node;
  }

  // properties
  if (node.properties && typeof node.properties === 'object') {
    for (const key of Object.keys(node.properties)) {
      node.properties[key] = resolveNode(node.properties[key], allSchemas, seen);
    }
  }

  // items (array items)
  if (node.items) {
    node.items = resolveNode(node.items, allSchemas, seen);
  }

  // additionalProperties can be boolean or schema object
  if (node.additionalProperties && typeof node.additionalProperties === 'object') {
    node.additionalProperties = resolveNode(node.additionalProperties, allSchemas, seen);
  }

  // allOf/oneOf/anyOf
  for (const key of ['allOf', 'oneOf', 'anyOf']) {
    const arr = (node as any)[key];
    if (Array.isArray(arr)) {
      (node as any)[key] = arr.map((el) => resolveNode(el, allSchemas, seen));
    }
  }

  return node;
}

function extractInternalRefName(ref: string): string | undefined {
  if (!ref) return undefined;
  const prefix = '#/components/schemas/';
  if (ref.startsWith(prefix)) return ref.substring(prefix.length);
  return undefined;
}

function clone<T>(obj: T): T {
  return obj ? (JSON.parse(JSON.stringify(obj)) as T) : obj;
}

