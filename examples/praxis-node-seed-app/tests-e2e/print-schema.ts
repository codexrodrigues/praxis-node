import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

async function main() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0);
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;

  const params = 'path=/employees/filter&operation=post&schemaType=request';
  const url = `${base}${process.env.PRAXIS_SCHEMAS_ROUTE || '/schemas/filtered'}?${params}`;
  const resp = await fetch(url);
  const json: any = await resp.json();

  const props = (json as any).properties || {};
  const pick = (obj: any, keys: string[]) => {
    const out: any = {};
    for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
    return out;
  };
  const out: any = {
    resource: json['x-ui']?.resource,
    validation: json['x-ui']?.validation,
    fields: {
      fullName: pick(props.fullName?.['x-ui'] || {}, ['label', 'type', 'controlType', 'required']),
      email: pick(props.email?.['x-ui'] || {}, ['label', 'type', 'controlType', 'required']),
      departmentId: pick(props.departmentId?.['x-ui'] || {}, ['label', 'type', 'controlType', 'required']),
    },
  };

  console.log(JSON.stringify(out, null, 2));
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
