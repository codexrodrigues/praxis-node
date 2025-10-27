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

  const params = 'path=/employees/filter&operation=post&schemaType=response&includeInternalSchemas=true';
  const url = `${base}${process.env.PRAXIS_SCHEMAS_ROUTE || '/schemas/filtered'}?${params}`;
  const resp = await fetch(url);
  const json: any = await resp.json();
  const props = (json as any).properties || {};

  const out: any = {
    resource: json['x-ui']?.resource,
    fields: {
      id: props.id?.['x-ui'],
      fullName: props.fullName?.['x-ui'],
      email: props.email?.['x-ui'],
      hiredAt: props.hiredAt?.['x-ui'],
      departmentId: props.departmentId?.['x-ui'],
    },
  };

  console.log(JSON.stringify(out, null, 2));
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
