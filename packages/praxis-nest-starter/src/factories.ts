import { DrizzleCrudAdapter } from '@praxis/drizzle-adapter';

export function drizzleAdapter<E, D, ID>(opts: any) {
  return new DrizzleCrudAdapter(opts);
}
