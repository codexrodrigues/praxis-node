#!/usr/bin/env node
// Minimal DX CLI for scaffolding resources using @praxis/nest-starter
// Usage:
//   praxis-nest-starter gen:resource \
//     --cwd path/to/app \
//     --resource roles \
//     --class Role \
//     --resourcePath /roles \
//     --table cargos \
//     --idColumn id

const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.replace(/^--/, '').split('=');
      args[k] = v !== undefined ? v : argv[++i];
    } else {
      args._.push(a);
    }
  }
  return args;
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function writeFileIfAbsent(file, content) {
  if (fs.existsSync(file)) return false;
  fs.writeFileSync(file, content);
  return true;
}

function tplDto(cls) {
  return `import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';

export class ${cls}DTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  name!: string;
}
`;
}

function tplFilterDto(cls) {
  return `import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class ${cls}FilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'name' })
  name?: string;
}
`;
}

function tplModule(resource, cls, resourcePath, table, idCol) {
  return `import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { ${table} } from '../db/schema';
import { ${cls}DTO } from './${resource.slice(0, -1)}.dto';
import { ${cls}FilterDTO } from './${resource.slice(0, -1)}.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, ${cls}DTO, number>({
  db,
  table: ${table},
  idColumn: ${table}.${idCol},
  toDto: (row: any) => {
    const e = row?.${table} ?? row;
    return {
      id: e.${idCol},
      name: String(e.name ?? e.nome ?? e.descricao ?? e.titulo ?? e.label ?? e.code ?? e.codigo ?? e.id),
    } as ${cls}DTO;
  },
  columns: {
    id: ${table}.${idCol},
    name: (${table} as any).name ?? (${table} as any).nome ?? (${table} as any).descricao ?? (${table} as any).codigo,
  },
  filterMeta: getFilterableMetadata(${cls}FilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, ${cls}DTO, number>({
      resourcePath: '${resourcePath}',
      dto: ${cls}DTO,
      filterDto: ${cls}FilterDTO,
      idField: 'id',
      labelField: 'name',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class ${cls}sModule {}
`;
}

function run() {
  const args = parseArgs(process.argv);
  const cmd = args._[0];
  if (cmd === 'gen:resource') {
    const cwd = args.cwd || process.cwd();
    const resource = String(args.resource || '').trim();
    const cls = String(args.class || '').trim();
    const resourcePath = String(args.resourcePath || `/${resource}`).trim();
    const table = String(args.table || '').trim();
    const idCol = String(args.idColumn || 'id').trim();
    if (!resource || !cls || !resourcePath || !table) {
      console.error('Missing required args: --resource, --class, --resourcePath, --table');
      process.exit(2);
    }
    const dir = path.join(cwd, 'src', resource);
    ensureDir(dir);
    const dtoFile = path.join(dir, `${resource.slice(0, -1)}.dto.ts`);
    const filterFile = path.join(dir, `${resource.slice(0, -1)}.filter.dto.ts`);
    const moduleFile = path.join(dir, `${resource}.module.ts`);
    const created = [];
    if (writeFileIfAbsent(dtoFile, tplDto(cls))) created.push(path.relative(cwd, dtoFile));
    if (writeFileIfAbsent(filterFile, tplFilterDto(cls))) created.push(path.relative(cwd, filterFile));
    if (writeFileIfAbsent(moduleFile, tplModule(resource, cls, resourcePath, table, idCol))) created.push(path.relative(cwd, moduleFile));
    if (!created.length) console.log('No files created (already exist).');
    else console.log('Created files:', created.join(', '));
    return;
  }

  if (cmd === 'gen:endpoint-select') {
    // Inject or update @UiSchema({ endpoint }) for a field inside a DTO file.
    // Optional update on FilterDTO to add/update @Filterable({relation})
    const cwd = args.cwd || process.cwd();
    const dtoPath = path.isAbsolute(args.dto || '') ? args.dto : path.join(cwd, String(args.dto || ''));
    const field = String(args.field || '').trim();
    const endpoint = args.endpoint ? String(args.endpoint) : (args.resource ? `/${String(args.resource).replace(/^\//,'')}/options/filter` : '');
    if (!fs.existsSync(dtoPath) || !field || !endpoint) {
      console.error('Usage: praxis-nest-starter gen:endpoint-select --cwd <appDir> --dto src/...dto.ts --field <name> --endpoint </resource/options/filter>');
      console.error('  Or:   praxis-nest-starter gen:endpoint-select --cwd <appDir> --dto src/...dto.ts --field <name> --resource roles');
      process.exit(3);
    }
    let content = fs.readFileSync(dtoPath, 'utf-8');
    const uiSchemaRe = new RegExp(`@UiSchema\\((\\{[\\s\\S]*?\\})\\)[\\s\\r\\n]*[\\w\\W]*?${field}\\s*[:!]`);
    const hasUi = uiSchemaRe.exec(content);
    const setSelect = !!args.setSelect;
    if (hasUi) {
      const full = hasUi[0];
      const obj = hasUi[1];
      let newObj = obj;
      if (!/endpoint\s*:\s*['"]/m.test(newObj)) {
        newObj = newObj.replace(/\}\s*$/, `, endpoint: '${endpoint}' }`);
      }
      if (setSelect) {
        if (/controlType\s*:\s*['"]/m.test(newObj)) {
          newObj = newObj.replace(/controlType\s*:\s*['"][^'"]*['"]/m, `controlType: 'select'`);
        } else {
          newObj = newObj.replace(/\}\s*$/, `, controlType: 'select' }`);
        }
      }
      const patched = full.replace(obj, newObj);
      content = content.replace(full, patched);
    } else {
      // Insert a new UiSchema decorator above the field
      const fieldRe = new RegExp(`\n(\t|\s*)(?:@[\u0000-\uFFFF]*?\n)*\s*${field}\\s*[:!].*?;`);
      const m = fieldRe.exec(content);
      if (!m) {
        console.error(`Field '${field}' not found in DTO: ${dtoPath}`);
        process.exit(4);
      }
      const indent = m[1] || '  ';
      const inject = `\n${indent}@UiSchema({ endpoint: '${endpoint}'${setSelect ? ", controlType: 'select'" : ''} })`;
      const idx = m.index + 1; // after leading newline
      content = content.slice(0, idx) + inject + content.slice(idx);
    }
    fs.writeFileSync(dtoPath, content);
    console.log('Updated DTO endpoint:', path.relative(cwd, dtoPath), field, '→', endpoint);

    // Optionally update FilterDTO: --filterDto src/...filter.dto.ts --filterField <name> --relation <path>
    if (args.filterDto && args.filterField && args.relation) {
      const fPath = path.isAbsolute(args.filterDto) ? args.filterDto : path.join(cwd, String(args.filterDto));
      if (!fs.existsSync(fPath)) {
        console.error('FilterDTO path does not exist:', fPath);
        process.exit(5);
      }
      let f = fs.readFileSync(fPath, 'utf-8');
      const fName = String(args.filterField);
      const rel = String(args.relation);
      const filtRe = new RegExp(`@Filterable\\((\\{[\\s\\S]*?\\})\\)[\\s\\r\\n]*[\\w\\W]*?${fName}\\s*[:!]`);
      const hasFilt = filtRe.exec(f);
      if (hasFilt) {
        const full = hasFilt[0];
        let obj = hasFilt[1];
        if (/relation\s*:\s*['"]/m.test(obj)) {
          obj = obj.replace(/relation\s*:\s*['"][^'"]*['"]/m, `relation: '${rel}'`);
        } else {
          obj = obj.replace(/\}\s*$/, `, relation: '${rel}' }`);
        }
        const patched = full.replace(hasFilt[1], obj);
        f = f.replace(full, patched);
      } else {
        // Insert new Filterable decorator above the field
        const fieldRe2 = new RegExp(`\n(\t|\s*)(?:@[\u0000-\uFFFF]*?\n)*\s*${fName}\\s*[:!].*?;`);
        const m2 = fieldRe2.exec(f);
        if (!m2) {
          console.error(`Filter field '${fName}' not found in FilterDTO: ${fPath}`);
          process.exit(6);
        }
        const indent = m2[1] || '  ';
        const inject = `\n${indent}@Filterable({ operation: 'EQUAL', relation: '${rel}' })`;
        const idx2 = m2.index + 1;
        f = f.slice(0, idx2) + inject + f.slice(idx2);
      }
      fs.writeFileSync(fPath, f);
      console.log('Updated FilterDTO relation:', path.relative(cwd, fPath), fName, '→', rel);
    }
    return;
  }

  if (cmd === 'verify') {
    // Generate a simple E2E verify script that boots the app and exercises schemas/filtered + filter
    const cwd = args.cwd || process.cwd();
    const resource = String(args.resource || '/employees');
    const outPath = path.join(cwd, 'tests-e2e', 'verify-starter.ts');
    ensureDir(path.dirname(outPath));
    const script = `import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0);
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = \`http://127.0.0.1:\${port}\`;
  const headers = { 'x-tenant': 'demo', 'content-type': 'application/json' } as any;

  // schemas/filtered (request)
  const sUrl = \`${'${'}base}${'${'}process.env.PRAXIS_SCHEMAS_ROUTE || '/schemas/filtered'}?path=\${encodeURIComponent('${resource}/filter')}&operation=post&schemaType=request\`;
  const rs = await fetch(sUrl);
  assert.strictEqual(rs.status, 200, 'schemas/filtered should be 200');
  const js: any = await rs.json();
  assert.ok(js && js.properties, 'schemas/filtered has properties');

  // filter (page=0,size=1)
  const fUrl = \`${'${'}base}${resource}/filter?page=0&size=1\`;
  const rf = await fetch(fUrl, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(rf.status, 200, 'filter should be 200');
  const jf: any = await rf.json();
  assert.ok(jf && jf.data && Array.isArray(jf.data.content), 'filter returns { data: { content } }');

  await app.close();
  console.log('verify-starter OK for', '${resource}');
}

if (require.main === module) run();
`;
    writeFileIfAbsent(outPath, script);
    console.log('Created verify script:', path.relative(cwd, outPath));
    console.log('Run with: npx ts-node', path.relative(cwd, outPath));
    return;
  }

  console.error('Unknown command. Supported: gen:resource, gen:endpoint-select');
  process.exit(1);
}

run();
