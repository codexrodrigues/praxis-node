import { OpenAPIObject } from '@nestjs/swagger';
export interface OpenApiGroupDef {
    name: string;
    patterns: string[];
}
export declare function registerOpenApiGroup(name: string, patterns: string[] | string): void;
export declare function getRegisteredOpenApiGroups(): OpenApiGroupDef[];
export declare function clearRegisteredOpenApiGroups(): void;
export declare function resolveGroupFromPath(requestPath: string | undefined | null): string | undefined;
export declare function deriveGroupNameFromPath(path: string | undefined | null): string;
export declare function registerGroupForBasePath(basePath: string, customName?: string): void;
export declare function discoverAndRegisterGroupsFromDoc(doc: OpenAPIObject): void;
export declare function filterOpenApiByGroup(doc: OpenAPIObject, groupName: string): OpenAPIObject;
