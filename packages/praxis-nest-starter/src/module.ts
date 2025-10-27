import { Module } from '@nestjs/common';
import { PraxisPresetModule } from '@praxis/nest-preset';

export interface StarterOptions {
  schemasRoute?: string; // default '/schemas/filtered'
  apiPrefix?: string; // optional
  strongEtag?: boolean; // default true
  openApiGroups?: Array<{ name: string; patterns: string[] }>;
  etagNormalizePath?: boolean; // default true
  hateoasDefault?: 'off' | 'paged' | 'full'; // default 'paged'
}

@Module({})
export class PraxisNestStarterModule {
  static defaults: { hateoasDefault: 'off' | 'paged' | 'full' } = { hateoasDefault: 'paged' };
  static forRoot(opts: StarterOptions = {}): any {
    const { schemasRoute, apiPrefix, strongEtag = true } = opts;
    if (opts.etagNormalizePath !== false) {
      process.env.PRAXIS_ETAG_NORMALIZE_PATH = 'true';
    }
    PraxisNestStarterModule.defaults.hateoasDefault = (opts.hateoasDefault ?? 'paged');
    const preset = PraxisPresetModule.forRoot({ strongEtag, schemasRoute, apiPrefix, openApiGroups: opts.openApiGroups });
    const prov: any[] = [];
    return {
      module: PraxisNestStarterModule,
      imports: [preset],
      providers: prov,
      exports: [preset],
    };
  }
}
