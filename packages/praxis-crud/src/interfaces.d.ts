export type Sort = {
    property: string;
    direction: 'asc' | 'desc';
};
export interface Pageable {
    page?: number;
    size?: number;
    sort?: Sort[];
}
export interface FilterDTO {
    [key: string]: any;
}
export interface OptionDTO<ID = string | number> {
    id: ID;
    label: string;
}
export interface CrudDataAdapter<E, D, ID> {
    findByIds(ids: ID[]): Promise<D[]>;
    filter(filter: any, pageable: Pageable): Promise<{
        items: D[];
        total: number;
    }>;
    locate?(id: ID, filter: any, sort: Sort[]): Promise<{
        page: number;
        size?: number;
    } | null>;
    optionsFilter?(filter: any, pageable: Pageable): Promise<{
        items: OptionDTO<ID>[];
        total: number;
    }>;
    optionsByIds?(ids: ID[]): Promise<OptionDTO<ID>[]>;
    filterByCursor?(filter: any, sort: Sort[], cursor: string | undefined, size: number): Promise<{
        items: D[];
        nextCursor?: string;
    }>;
}
export interface CrudFeatureOptions<E, D, ID> {
    resourcePath: string;
    dto: new () => D;
    filterDto?: new () => any;
    idField?: keyof D & string;
    labelField?: keyof D & string;
    idMapper?: (dto: D) => ID;
    labelMapper?: (dto: D) => string;
    maxPageSize?: number;
    byIdsMax?: number;
    adapter: CrudDataAdapter<E, D, ID>;
    guards?: any[];
}
