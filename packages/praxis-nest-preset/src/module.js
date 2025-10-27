"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var PraxisPresetModule_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PraxisPresetModule = exports.TENANT_RESOLVER = void 0;
exports.attachNestAppToExpress = attachNestAppToExpress;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const etag_interceptor_1 = require("./interceptors/etag.interceptor");
const schemas_controller_1 = require("./schemas/schemas.controller");
exports.TENANT_RESOLVER = Symbol('praxis:tenant-resolver');
let PraxisPresetModule = PraxisPresetModule_1 = class PraxisPresetModule {
    static forRoot(opts = {}) {
        process.env.PRAXIS_STRONG_ETAG = opts.strongEtag === false ? 'false' : 'true';
        if (opts.schemasRoute)
            process.env.PRAXIS_SCHEMAS_ROUTE = opts.schemasRoute;
        if (opts.apiPrefix)
            process.env.PRAXIS_API_PREFIX = normalizePrefix(opts.apiPrefix);
        const providers = [];
        // Tenant resolver provider (default: header x-tenant)
        const defaultResolver = (req) => String(req?.headers?.['x-tenant'] || '');
        providers.push({ provide: exports.TENANT_RESOLVER, useValue: opts.tenantResolver || defaultResolver });
        // Optional global guards
        if (Array.isArray(opts.globalGuards)) {
            for (const g of opts.globalGuards) {
                providers.push({ provide: core_1.APP_GUARD, useClass: g });
            }
        }
        return {
            module: PraxisPresetModule_1,
            global: true,
            providers,
            controllers: [schemas_controller_1.SchemasController],
            exports: [],
        };
    }
    onModuleInit() {
        // nothing by default
    }
};
exports.PraxisPresetModule = PraxisPresetModule;
exports.PraxisPresetModule = PraxisPresetModule = PraxisPresetModule_1 = __decorate([
    (0, common_1.Module)({
        controllers: [schemas_controller_1.SchemasController],
        providers: [
            { provide: core_1.APP_INTERCEPTOR, useClass: etag_interceptor_1.ETagInterceptor },
        ],
    })
], PraxisPresetModule);
async function attachNestAppToExpress(app) {
    const httpAdapter = app.getHttpAdapter();
    const instance = httpAdapter.getInstance(); // express
    instance.locals.nestApp = app;
}
function applyGlobalPrefix(app, prefix) {
    const p = normalizePrefix(prefix);
    if (!p)
        return;
    app.setGlobalPrefix(p.replace(/^\/+/, ''));
    process.env.PRAXIS_API_PREFIX = p;
}
exports.applyGlobalPrefix = applyGlobalPrefix;
function normalizePrefix(prefix) {
    if (!prefix)
        return undefined;
    let p = String(prefix).trim();
    if (!p)
        return undefined;
    if (!p.startsWith('/'))
        p = '/' + p;
    p = p.replace(/\/$/, '');
    return p;
}
//# sourceMappingURL=module.js.map
