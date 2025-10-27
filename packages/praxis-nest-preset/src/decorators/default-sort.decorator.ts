import 'reflect-metadata';

export interface DefaultSortOptions {
  priority: number;
  ascending?: boolean;
}

const DEFAULT_SORT_KEY = Symbol('praxis:default-sort');

export function DefaultSort(options: DefaultSortOptions) {
  return (target: any, propertyKey: string | symbol) => {
    const existing: Array<{ property: string; priority: number; ascending: boolean }> =
      (Reflect as any).getMetadata(DEFAULT_SORT_KEY, target.constructor) || [];
    existing.push({ property: propertyKey as string, priority: options.priority, ascending: options.ascending !== false });
    (Reflect as any).defineMetadata(DEFAULT_SORT_KEY, existing, target.constructor);
  };
}

export function getDefaultSortMetadata(target: any) {
  const list: Array<{ property: string; priority: number; ascending: boolean }> =
    (Reflect as any).getMetadata(DEFAULT_SORT_KEY, target) || [];
  return list.sort((a, b) => a.priority - b.priority);
}

export const DEFAULT_SORT_META_KEY = DEFAULT_SORT_KEY;
