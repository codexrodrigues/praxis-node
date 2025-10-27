import {} from '@nestjs/common';
import { CrudModule } from '@praxis/crud';
import { PraxisNestStarterModule } from './module';

// runtime requires to avoid hard deps on types
declare const require: any;

export interface CrudResourceConfig<E, D, ID> {
  resourcePath: string;
  dto: new () => D;
  filterDto?: new () => any;
  idField?: keyof D & string;
  labelField?: keyof D & string;
  maxPageSize?: number;
  byIdsMax?: number;
  adapter: any; // CrudDataAdapter or factory return
  guards?: any[];
  datasetVersion?: () => string | Promise<string>;
}

export function createCrudResource<E, D, ID>(cfg: CrudResourceConfig<E, D, ID>): any {
  // Auto-register schema bindings for /schemas/filtered
  try {
    const preset = require('@praxis/nest-preset');
    if (preset && typeof preset.registerSchemaBinding === 'function' && cfg.dto) {
      const path = `${cfg.resourcePath}/filter`;
      if (cfg.filterDto) {
        preset.registerSchemaBinding({ path, operation: 'post', schemaType: 'request', dto: cfg.filterDto });
      }
      preset.registerSchemaBinding({ path, operation: 'post', schemaType: 'response', dto: cfg.dto, idField: cfg.idField });
      preset.registerSchemaBinding({ path: `${cfg.resourcePath}/all`, operation: 'get', schemaType: 'response', dto: cfg.dto, idField: cfg.idField });
    }
  } catch { /* ignore */ }

  return CrudModule.forFeature({
    resourcePath: cfg.resourcePath,
    dto: cfg.dto,
    filterDto: cfg.filterDto,
    idField: cfg.idField,
    labelField: cfg.labelField,
    maxPageSize: cfg.maxPageSize,
    byIdsMax: cfg.byIdsMax,
    adapter: cfg.adapter,
    guards: cfg.guards,
    datasetVersion: cfg.datasetVersion,
    hateoas: (cfg as any).hateoas ?? PraxisNestStarterModule.defaults.hateoasDefault,
  });
}
