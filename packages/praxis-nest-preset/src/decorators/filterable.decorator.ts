import 'reflect-metadata';

export type FilterOperation = 'EQUAL' | 'LIKE' | 'BETWEEN' | 'GREATER_THAN' | 'LESS_THAN' | 'IN';

export interface FilterableOptions {
  operation: FilterOperation;
  relation?: string; // e.g., "department.name"
}

const FILTERABLE_KEY = Symbol('praxis:filterable');

export function Filterable(options: FilterableOptions) {
  return (target: any, propertyKey: string | symbol) => {
    const existing = (Reflect as any).getMetadata(FILTERABLE_KEY, target.constructor) || {};
    existing[propertyKey as string] = options;
    (Reflect as any).defineMetadata(FILTERABLE_KEY, existing, target.constructor);
  };
}

export function getFilterableMetadata(target: any) {
  return (Reflect as any).getMetadata(FILTERABLE_KEY, target) || {};
}

export const FILTERABLE_META_KEY = FILTERABLE_KEY;
