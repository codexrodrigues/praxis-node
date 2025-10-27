import { Response, Request } from 'express';
import { TenantResolver } from '../module';
export declare class SchemasController {
    private readonly tenantResolver;
    private documentCache;
    private schemaHashCache;
    constructor(tenantResolver: TenantResolver);
    getFiltered(req: Request, res: Response, path: string, operation?: string, includeInternalSchemas?: string, schemaType?: string, idField?: string): Promise<Response<any, Record<string, any>>>;
}
