import { CrudFeatureOptions, OptionDTO } from './interfaces';
export declare const CRUD_FEATURE_TOKEN: unique symbol;
export declare class CrudController<E, D, ID> {
    private readonly options;
    constructor(options: CrudFeatureOptions<E, D, ID>);
    byIds(ids: string | string[]): Promise<D[]>;
    filter(body: any, page?: number, size?: number, sort?: string | string[]): Promise<{
        content: D[];
        page: number | undefined;
        size: number | undefined;
        totalElements: number;
    }>;
    optionsFilter(body: any, page?: number, size?: number, sort?: string | string[]): Promise<{
        content: OptionDTO<ID>[];
        page: number | undefined;
        size: number | undefined;
        totalElements: number;
    }>;
    optionsByIds(ids: string | string[]): Promise<OptionDTO<ID>[]>;
    locate(body: any, id: any, size?: number, sort?: string | string[]): Promise<{
        page: number;
        size: number;
    }>;
    filterCursor(body: any, size?: number, cursor?: string, sort?: string | string[]): Promise<{
        items: D[];
        nextCursor: string | undefined;
        size: number;
    }>;
    private toOption;
    private resolveId;
    private resolveLabel;
}
