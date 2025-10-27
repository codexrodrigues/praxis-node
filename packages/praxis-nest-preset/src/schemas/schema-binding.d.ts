export interface SchemaBinding {
    path: string;
    operation?: 'get' | 'post' | 'put' | 'delete';
    schemaType?: 'request' | 'response';
    dto: any;
    idField?: string;
}
export declare function registerSchemaBinding(binding: SchemaBinding): void;
export declare function findSchemaBinding(path: string, operation: string, schemaType: string): SchemaBinding | undefined;
export declare function allBindings(): SchemaBinding[];
