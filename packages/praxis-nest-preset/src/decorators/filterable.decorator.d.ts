import 'reflect-metadata';
export type FilterOperation = 'EQUAL' | 'LIKE' | 'BETWEEN' | 'GREATER_THAN' | 'LESS_THAN' | 'IN';
export interface FilterableOptions {
    operation: FilterOperation;
    relation?: string;
}
export declare function Filterable(options: FilterableOptions): (target: any, propertyKey: string | symbol) => void;
export declare function getFilterableMetadata(target: any): any;
export declare const FILTERABLE_META_KEY: symbol;
