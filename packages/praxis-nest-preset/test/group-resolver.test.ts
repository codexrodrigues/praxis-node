import assert from 'assert';
import { OpenAPIObject } from '@nestjs/swagger';
import { registerOpenApiGroup, resolveGroupFromPath, filterOpenApiByGroup, clearRegisteredOpenApiGroups } from '../src/util/openapi-group-resolver';

export async function run() {
  clearRegisteredOpenApiGroups();
  registerOpenApiGroup('application', '/**');
  registerOpenApiGroup('hr-func', '/api/human-resources/funcionarios/**');
  registerOpenApiGroup('hr', '/api/human-resources/**');

  assert.strictEqual(resolveGroupFromPath('/api/human-resources/funcionarios/all'), 'hr-func');
  assert.strictEqual(resolveGroupFromPath('/api/human-resources/foo'), 'hr');
  assert.strictEqual(resolveGroupFromPath('/other'), 'application');

  const doc: OpenAPIObject = {
    openapi: '3.0.0', info: { title: 't', version: '1' }, paths: {
      '/api/human-resources/funcionarios/all': { get: { responses: { '200': { description: 'ok', content: { 'application/json': { schema: { $ref: '#/components/schemas/Foo' } } } } } } },
      '/api/other': { get: { responses: { '200': { description: 'ok', content: { 'application/json': { schema: { $ref: '#/components/schemas/Bar' } } } } } } },
    }, components: { schemas: { Foo: { type: 'object' }, Bar: { type: 'object' } } }
  } as any;

  const filtered = filterOpenApiByGroup(doc, 'hr-func');
  assert.ok(filtered.paths && filtered.paths['/api/human-resources/funcionarios/all']);
  assert.ok(!filtered.paths['/api/other']);
  const schemas = filtered.components?.schemas || {};
  assert.ok(schemas['Foo']);
  console.log('group-resolver: OK');
}

if (require.main === module) run();

