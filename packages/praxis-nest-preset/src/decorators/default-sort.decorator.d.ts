import 'reflect-metadata';
export interface DefaultSortOptions {
    priority: number;
    ascending?: boolean;
}
export declare function DefaultSort(options: DefaultSortOptions): (target: any, propertyKey: string | symbol) => void;
export declare function getDefaultSortMetadata(target: any): {
    property: string;
    priority: number;
    ascending: boolean;
}[];
export declare const DEFAULT_SORT_META_KEY: symbol;
