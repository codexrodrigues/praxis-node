import { DynamicModule, Module, Provider, UseGuards, applyDecorators } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { CrudController } from './crud.controller';
import { CrudFeatureOptions } from './interfaces';
import { CRUD_FEATURE_TOKEN } from './crud.controller';
import { ApiBody, ApiOkResponse, ApiExtraModels } from '@nestjs/swagger';
// Allow runtime require without Node types in this package
declare const require: any;

@Module({})
export class CrudModule {
  static forFeature<E, D, ID>(options: CrudFeatureOptions<E, D, ID>): DynamicModule {
    const prov: Provider = { provide: CRUD_FEATURE_TOKEN, useValue: options };
    // Dynamically create a controller with route prefix
    class DynamicCrudController extends CrudController<E, D, ID> {}
    // Attach guards if provided
    try {
      if (options.guards && options.guards.length) {
        const dec = (UseGuards as any)(...options.guards);
        dec(DynamicCrudController);
      }
    } catch {}
    // Set controller path metadata
    Reflect.defineMetadata(PATH_METADATA, options.resourcePath, DynamicCrudController);

    // Attach basic Swagger metadata so /schemas/filtered can reference DTOs
    try {
      // Request body for /filter
      if (options.filterDto) {
        const proto = DynamicCrudController.prototype as any;
        ApiBody({ type: options.filterDto })(proto, 'filter', Object.getOwnPropertyDescriptor(proto, 'filter')!);
      }
      // Response model reference (page content of dto). We register extra models to ensure components emit DTOs
      if (options.dto) {
        ApiExtraModels(options.dto)(DynamicCrudController);
      }
    } catch {
      // ignore decorator failures in environments without swagger
    }

    // Auto-register schema bindings so /schemas/filtered can resolve request/response schemas without manual calls
    try {
      const preset = require('@praxis/nest-preset');
      if (preset && typeof preset.registerSchemaBinding === 'function' && options.dto) {
        const path = `${options.resourcePath}/filter`;
        if (options.filterDto) {
          preset.registerSchemaBinding({ path, operation: 'post', schemaType: 'request', dto: options.filterDto });
        }
        preset.registerSchemaBinding({ path, operation: 'post', schemaType: 'response', dto: options.dto, idField: options.idField });
        preset.registerSchemaBinding({ path: `${options.resourcePath}/all`, operation: 'get', schemaType: 'response', dto: options.dto, idField: options.idField });
      }
    } catch { /* ignore when preset package not available */ }
    return {
      module: CrudModule,
      controllers: [DynamicCrudController],
      providers: [prov],
      exports: [],
    };
  }
}
