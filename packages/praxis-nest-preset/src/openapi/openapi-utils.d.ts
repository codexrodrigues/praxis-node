import { OpenAPIObject } from '@nestjs/swagger';
export declare function filterOpenApiByPath(doc: OpenAPIObject, path: string): OpenAPIObject;
export declare function extractSchemaNameFromRef(ref: string): string | undefined;
