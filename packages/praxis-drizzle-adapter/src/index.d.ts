import { SQL } from 'drizzle-orm';
import { CrudDataAdapter, Pageable, Sort } from '@praxis/crud';
export type FilterOperation = 'EQUAL' | 'LIKE' | 'BETWEEN' | 'GREATER_THAN' | 'LESS_THAN' | 'IN';
export interface FilterMetaEntry {
    operation: FilterOperation;
    relation?: string;
}
export interface DrizzleAdapterOptions<E, D, ID> {
    db: any;
    table: any;
    toDto: (entity: any) => D;
    idColumn: any;
    filterBuilder?: (filter: any) => SQL | undefined;
    optionMapper?: (row: any) => {
        id: ID;
        label: string;
    };
    columns?: Record<string, any>;
    joins?: Array<{
        table: any;
        on: SQL<any>;
    }>;
    filterMeta?: Record<string, FilterMetaEntry>;
}
export declare class DrizzleCrudAdapter<E, D, ID> implements CrudDataAdapter<E, D, ID> {
    private readonly opts;
    constructor(opts: DrizzleAdapterOptions<E, D, ID>);
    findByIds(ids: ID[]): Promise<D[]>;
    filter(filter: any, pageable: Pageable): Promise<{
        items: D[];
        total: number;
    }>;
    optionsFilter(filter: any, pageable: Pageable): Promise<{
        items: {
            id: ID;
            label: string;
        }[];
        total: number;
    }>;
    optionsByIds(ids: ID[]): Promise<{
        id: ID;
        label: string;
    }[]>;
    filterByCursor(filter: any, sort: Sort[], cursor: string | undefined, size: number): Promise<{
        items: D[];
        nextCursor?: string;
    }>;
    locate(id: ID, filter: any, sort: Sort[]): Promise<{
        page: number;
        size?: number;
    } | null>;
    private baseQueryBuilder;
    private baseCountQueryBuilder;
    private resolveColumn;
    private buildWhere;
    private sortToSql;
    private defaultSort;
    private findIdColumnKeyOnTable;
    private propertyPathForSort;
    private extractValue;
    private buildLexicoAfter;
    private buildLexicoLess;
    private toOption;
    private findIdKeyOnDto;
}
