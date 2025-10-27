"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var CrudModule_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CrudModule = void 0;
const common_1 = require("@nestjs/common");
const constants_1 = require("@nestjs/common/constants");
const crud_controller_1 = require("./crud.controller");
const crud_controller_2 = require("./crud.controller");
const swagger_1 = require("@nestjs/swagger");
let CrudModule = CrudModule_1 = class CrudModule {
    static forFeature(options) {
        const prov = { provide: crud_controller_2.CRUD_FEATURE_TOKEN, useValue: options };
        // Dynamically create a controller with route prefix
        class DynamicCrudController extends crud_controller_1.CrudController {
        }
        // Attach guards if provided
        try {
            if (options.guards && options.guards.length) {
                const dec = common_1.UseGuards(...options.guards);
                dec(DynamicCrudController);
            }
        }
        catch { }
        // Set controller path metadata
        Reflect.defineMetadata(constants_1.PATH_METADATA, options.resourcePath, DynamicCrudController);
        // Attach basic Swagger metadata so /schemas/filtered can reference DTOs
        try {
            // Request body for /filter
            if (options.filterDto) {
                const proto = DynamicCrudController.prototype;
                (0, swagger_1.ApiBody)({ type: options.filterDto })(proto, 'filter', Object.getOwnPropertyDescriptor(proto, 'filter'));
            }
            // Response model reference (page content of dto). We register extra models to ensure components emit DTOs
            if (options.dto) {
                (0, swagger_1.ApiExtraModels)(options.dto)(DynamicCrudController);
            }
        }
        catch {
            // ignore decorator failures in environments without swagger
        }
        return {
            module: CrudModule_1,
            controllers: [DynamicCrudController],
            providers: [prov],
            exports: [],
        };
    }
};
exports.CrudModule = CrudModule;
exports.CrudModule = CrudModule = CrudModule_1 = __decorate([
    (0, common_1.Module)({})
], CrudModule);
//# sourceMappingURL=module.js.map