/**
 * Recursively resolves internal $ref to #/components/schemas/* inside a schema node.
 * Mutates a cloned copy of the input schema; does not modify the original map.
 */
export declare function resolveInternalRefs(rootSchema: any, allSchemas: Record<string, any>): any;
