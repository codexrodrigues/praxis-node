import { DynamicModule } from '@nestjs/common';
import { CrudFeatureOptions } from './interfaces';
export declare class CrudModule {
    static forFeature<E, D, ID>(options: CrudFeatureOptions<E, D, ID>): DynamicModule;
}
