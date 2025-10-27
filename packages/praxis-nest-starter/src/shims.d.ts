declare module '@praxis/nest-preset' {
  export const PraxisPresetModule: any;
  export function attachNestAppToExpress(...args: any[]): any;
  export function applyGlobalPrefix(...args: any[]): any;
  export function getFilterableMetadata(...args: any[]): any;
  export function registerSchemaBinding(...args: any[]): any;
}
declare module '@praxis/crud' {
  export const CrudModule: any;
}
declare module '@praxis/drizzle-adapter' {
  export class DrizzleCrudAdapter<E, D, ID> { constructor(...args: any[]); }
}
declare module '@nestjs/common' {
  export const DynamicModule: any;
  export const Module: any;
  export const Provider: any;
}
declare var process: any;

