"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SchemasController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const swagger_2 = require("@nestjs/swagger");
const openapi_utils_1 = require("../openapi/openapi-utils");
const openapi_group_resolver_1 = require("../util/openapi-group-resolver");
const validation_bridge_1 = require("../validation/validation-bridge");
const schema_binding_1 = require("./schema-binding");
const ref_utils_1 = require("./ref-utils");
const hash_util_1 = require("../hash/hash-util");
const module_1 = require("../module");
const if_none_match_1 = require("../http/if-none-match");
let SchemasController = class SchemasController {
    constructor(tenantResolver) {
        this.tenantResolver = tenantResolver;
        this.documentCache = new Map();
        this.schemaHashCache = new Map();
    }
    async getFiltered(req, res, path, operation = 'get', includeInternalSchemas = 'false', schemaType = 'response', idField) {
        const app = req.app.locals.nestApp; // set by PraxisPresetModule during bootstrap
        if (!app) {
            return res.status(500).json({ error: 'Swagger app not attached' });
        }
        // Build or reuse cached full doc; then derive small per-group docs via resolver/caching
        let full = this.documentCache.get('full');
        if (!full) {
            const builder = new swagger_2.DocumentBuilder().setTitle('Praxis API').setVersion('1.0');
            const config = builder.build();
            // Add bound DTOs as extraModels so they appear under components.schemas
            const { allBindings } = await Promise.resolve().then(() => __importStar(require('./schema-binding')));
            const models = Array.from(new Set(allBindings().map((b) => b.dto))).filter(Boolean);
            full = swagger_2.SwaggerModule.createDocument(app, config, { extraModels: models });
            this.documentCache.set('full', full);
            // Auto-discover groups from the full document once per process
            (0, openapi_group_resolver_1.discoverAndRegisterGroupsFromDoc)(full);
        }
        // Resolve group from requested path (best-match) with sensible fallbacks
        const resolvedGroup = (0, openapi_group_resolver_1.resolveGroupFromPath)(path) || (0, openapi_group_resolver_1.deriveGroupNameFromPath)(path);
        // Build or reuse cached group document, pruned to only matching paths + referenced schemas
        let groupDoc = this.documentCache.get(resolvedGroup);
        if (!groupDoc) {
            groupDoc = (0, openapi_group_resolver_1.filterOpenApiByGroup)(full, resolvedGroup);
            this.documentCache.set(resolvedGroup, groupDoc);
        }
        // Normalize path when PRAXIS_API_PREFIX is configured (use normalized for doc lookups/bindings)
        const __apiPrefix = process.env.PRAXIS_API_PREFIX || '';
        const __normalizedPath = __apiPrefix && (path?.startsWith(__apiPrefix)) ? path.substring(__apiPrefix.length) || '/' : path;
        const filtered = (0, openapi_utils_1.filterOpenApiByPath)(groupDoc, __normalizedPath);
        const operationNode = filtered.paths?.[__normalizedPath]?.[operation];
        if (!operationNode)
            return res.status(400).json({ error: 'Path/operation not found' });
        // request or response schema
        let schemaName;
        let schemaNode;
        const schemas = filtered.components?.schemas || {};
        if (schemaType === 'request') {
            const reqBody = operationNode?.requestBody?.content?.['application/json']?.schema;
            if (reqBody?.$ref)
                schemaName = (0, openapi_utils_1.extractSchemaNameFromRef)(reqBody.$ref);
            else if (reqBody)
                schemaNode = reqBody;
        }
        else {
            // find response schema by $ref in 200/default
            const responses = operationNode.responses || {};
            const best = responses['200'] || responses['201'] || responses['default'];
            const ref = best?.content?.['application/json']?.schema?.$ref;
            if (ref)
                schemaName = (0, openapi_utils_1.extractSchemaNameFromRef)(ref);
        }
        if (!schemaName && !schemaNode) {
            // Fallback to binding DTO
            const binding = (0, schema_binding_1.findSchemaBinding)(__normalizedPath, operation, schemaType);
            if (binding?.dto) {
                schemaName = binding.dto.name;
            }
            else {
                return res.status(400).json({ error: 'Schema not found' });
            }
        }
        const rootSchema = schemaNode || schemas[schemaName];
        if (!rootSchema)
            return res.status(400).json({ error: 'Schema not defined in components' });
        let payload = JSON.parse(JSON.stringify(rootSchema));
        // Replace internal $ref if requested
        const includeInternals = String(includeInternalSchemas).toLowerCase() === 'true';
        if (includeInternals && filtered.components?.schemas) {
            payload = (0, ref_utils_1.resolveInternalRefs)(payload, filtered.components.schemas || {});
        }
        // Enrich x-ui.resource.idField
        payload['x-ui'] = payload['x-ui'] || {};
        payload['x-ui'].resource = payload['x-ui'].resource || {};
        const binding = (0, schema_binding_1.findSchemaBinding)(path, operation, schemaType);
        const resolvedIdField = idField || binding?.idField;
        if (resolvedIdField) {
            payload['x-ui'].resource.idField = resolvedIdField;
            const valid = !!payload.properties?.[resolvedIdField];
            payload['x-ui'].resource.idFieldValid = valid;
        }
        // Enrich x-ui.validation from DTO binding (when available), fallback to schema heuristics
        let xuiValidation;
        if (binding?.dto) {
            const meta = (0, validation_bridge_1.getValidationMeta)(binding.dto);
            xuiValidation = (0, validation_bridge_1.toXUiValidation)(meta);
        }
        if (!xuiValidation) {
            const validation = {};
            for (const [prop, v] of Object.entries(payload.properties || {})) {
                const rules = {};
                if (v.maxLength)
                    rules.maxLength = v.maxLength;
                if (v.minLength)
                    rules.minLength = v.minLength;
                if (v.format === 'email')
                    rules.format = 'email';
                validation[prop] = rules;
            }
            xuiValidation = validation;
        }
        payload['x-ui'].validation = xuiValidation;
        // Compute canonical hash with cache per schemaId (path|operation|schemaType|includeInternal|tenant|locale)
        const tenant = (this.tenantResolver && this.tenantResolver(req)) || req.header('x-tenant') || '';
        const acceptLanguage = req.header('accept-language') || '';
        const locale = parsePrimaryLanguage(acceptLanguage);
        // Normalize path for ETag/schema hash to keep parity between prefixed and non-prefixed URLs
        const schemaId = [__normalizedPath, operation, schemaType, includeInternals ? 'true' : 'false', tenant, locale].join('|');
        let hash = this.schemaHashCache.get(schemaId);
        if (!hash) {
            // Hash must vary by tenant/locale even when payload is equal across tenants
            const toHash = { schemaId, payload };
            hash = (0, hash_util_1.sha256HexOfCanonical)(toHash);
            this.schemaHashCache.set(schemaId, hash);
        }
        const etag = (0, hash_util_1.buildStrongEtagFromHash)(hash);
        const inm = req.header('if-none-match');
        if ((0, if_none_match_1.ifNoneMatchStrongEquals)(inm, etag)) {
            res.setHeader('ETag', etag);
            res.setHeader('X-Schema-Hash', hash);
            res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
            res.setHeader('Vary', 'Accept-Encoding');
            return res.status(304).end();
        }
        res.setHeader('ETag', etag);
        res.setHeader('X-Schema-Hash', hash);
        res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
        res.setHeader('Vary', 'Accept-Encoding');
        return res.json(payload);
    }
};
exports.SchemasController = SchemasController;
__decorate([
    (0, common_1.Get)(),
    (0, common_1.Header)('Cache-Control', 'public, max-age=0, must-revalidate'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __param(2, (0, common_1.Query)('path')),
    __param(3, (0, common_1.Query)('operation')),
    __param(4, (0, common_1.Query)('includeInternalSchemas')),
    __param(5, (0, common_1.Query)('schemaType')),
    __param(6, (0, common_1.Query)('idField')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, Object, Object, Object, String]),
    __metadata("design:returntype", Promise)
], SchemasController.prototype, "getFiltered", null);
exports.SchemasController = SchemasController = __decorate([
    (0, swagger_1.ApiExcludeController)(),
    (0, common_1.Controller)(process.env.PRAXIS_SCHEMAS_ROUTE || '/schemas/filtered'),
    __param(0, (0, common_1.Inject)(module_1.TENANT_RESOLVER)),
    __metadata("design:paramtypes", [Function])
], SchemasController);
function parsePrimaryLanguage(acceptLanguage) {
    if (!acceptLanguage)
        return '';
    const first = acceptLanguage.split(',')[0] || '';
    return first.trim();
}
//# sourceMappingURL=schemas.controller.js.map
