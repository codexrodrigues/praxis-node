import { DynamicModule, INestApplication, OnModuleInit } from '@nestjs/common';
import type { Request } from 'express';
export type TenantResolver = (req: Request) => string;
export declare const TENANT_RESOLVER: unique symbol;
export interface PraxisPresetOptions {
    strongEtag?: boolean;
    schemasRoute?: string;
    tenantResolver?: TenantResolver;
    globalGuards?: any[];
}
export declare class PraxisPresetModule implements OnModuleInit {
    static forRoot(opts?: PraxisPresetOptions): DynamicModule;
    onModuleInit(): void;
}
export declare function attachNestAppToExpress(app: INestApplication): Promise<void>;
