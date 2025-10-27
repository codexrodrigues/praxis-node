import { Controller, Get, Header, Query, Req, Res, Inject } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SwaggerModule, DocumentBuilder, OpenAPIObject } from '@nestjs/swagger';
import { Response, Request } from 'express';
import { extractSchemaNameFromRef, filterOpenApiByPath, detectUiForSchemaProperty, mergeOperationLevelXuiIntoSchema, deepMerge, normalizeControlType, populateDefaultValidationMessages, formatFieldNameAsLabel, populateUiName, populateUiLabel, populateUiPlaceholder, populateUiHelpText, populateUiDefaultValue, populateUiReadOnly, populateUiOptionsFromEnum } from '../openapi/openapi-utils';
import {
  resolveGroupFromPath,
  deriveGroupNameFromPath,
  discoverAndRegisterGroupsFromDoc,
  filterOpenApiByGroup,
} from '../util/openapi-group-resolver';
import { getUiSchemaMetadata } from '../decorators/ui-schema.decorator';
import { getValidationMeta, toXUiValidation } from '../validation/validation-bridge';
import { findSchemaBinding } from './schema-binding';
import { resolveInternalRefs } from './ref-utils';
import { sha256HexOfCanonical, buildStrongEtagFromHash } from '../hash/hash-util';
import { resolveTenant } from '../module';
import { ifNoneMatchStrongEquals } from '../http/if-none-match';

type SchemaCacheKey = string; // path|operation|schemaType|tenant|locale|includeInternal

@ApiExcludeController()
@Controller(process.env.PRAXIS_SCHEMAS_ROUTE || '/schemas/filtered')
export class SchemasController {
  private documentCache = new Map<string, OpenAPIObject>();
  private schemaHashCache = new Map<SchemaCacheKey, string>();
  constructor() {}

  @Get()
  @Header('Cache-Control', 'public, max-age=0, must-revalidate')
  async getFiltered(
    @Req() req: Request,
    @Res() res: Response,
    @Query('path') path: string,
    @Query('operation') operation = 'get',
    @Query('includeInternalSchemas') includeInternalSchemas = 'false',
    @Query('schemaType') schemaType = 'response',
    @Query('idField') idField?: string,
  ) {
    const app = req.app.locals.nestApp; // set by PraxisPresetModule during bootstrap
    if (!app) {
      return res.status(500).json({ error: 'Swagger app not attached' });
    }

    // Build or reuse cached full doc; then derive small per-group docs via resolver/caching
    let full: OpenAPIObject | undefined = this.documentCache.get('full');
    if (!full) {
      const builder = new DocumentBuilder().setTitle('Praxis API').setVersion('1.0');
      const config = builder.build();
      // Add bound DTOs as extraModels so they appear under components.schemas
      const { allBindings } = await import('./schema-binding');
      const models = Array.from(new Set(allBindings().map((b) => b.dto))).filter(Boolean);
      full = SwaggerModule.createDocument(app, config, { extraModels: models as any });
      this.documentCache.set('full', full);
      // Auto-discover groups from the full document once per process
      discoverAndRegisterGroupsFromDoc(full);
    }

    // Resolve group from requested path (best-match) with sensible fallbacks
    const resolvedGroup = resolveGroupFromPath(path) || deriveGroupNameFromPath(path);

    // Build or reuse cached group document, pruned to only matching paths + referenced schemas
    let groupDoc: OpenAPIObject | undefined = this.documentCache.get(resolvedGroup);
    if (!groupDoc) {
      groupDoc = filterOpenApiByGroup(full!, resolvedGroup);
      this.documentCache.set(resolvedGroup, groupDoc);
    }

    // When apiPrefix is configured, normalize the requested path for doc lookup/binding
    const apiPrefix = process.env.PRAXIS_API_PREFIX || '';
    const normalizedPath = apiPrefix && path?.startsWith(apiPrefix) ? path.substring(apiPrefix.length) || '/' : path;

    const filtered = filterOpenApiByPath(groupDoc!, normalizedPath);
    const operationNode: any = (filtered.paths as any)?.[normalizedPath]?.[operation];
    if (!operationNode) return res.status(400).json({ error: 'Path/operation not found' });

    // request or response schema
    let schemaName: string | undefined;
    let schemaNode: any | undefined;
    const schemas = filtered.components?.schemas || {};
    let refResolutionSchemas: Record<string, any> | undefined = filtered.components?.schemas as any;

    if (schemaType === 'request') {
      const reqBody = operationNode?.requestBody?.content?.['application/json']?.schema;
      if (reqBody?.$ref) schemaName = extractSchemaNameFromRef(reqBody.$ref);
      else if (reqBody) schemaNode = reqBody;
    } else {
      // find response schema by $ref in 200/default
      const responses = operationNode.responses || {};
      const best = responses['200'] || responses['201'] || responses['default'];
      const ref = best?.content?.['application/json']?.schema?.$ref;
      if (ref) schemaName = extractSchemaNameFromRef(ref);
    }

    if (!schemaName && !schemaNode) {
      // Fallback to binding DTO
      const binding = findSchemaBinding(normalizedPath, operation, schemaType);
      if (binding?.dto) {
        schemaName = binding.dto.name;
      } else {
        return res.status(400).json({ error: 'Schema not found' });
      }
    }

    let rootSchema = schemaNode || (schemas as any)[schemaName!];
    if (!rootSchema && schemaName) {
      // Try from full document components when pruned group doc didn't keep the schema
      const fullDoc = this.documentCache.get('full');
      const fromFull = (fullDoc?.components?.schemas as any)?.[schemaName];
      if (fromFull) {
        rootSchema = fromFull;
        refResolutionSchemas = (fullDoc?.components?.schemas as any) || refResolutionSchemas;
      }
    }
    if (!rootSchema) return res.status(400).json({ error: 'Schema not defined in components' });

    let payload: any = JSON.parse(JSON.stringify(rootSchema));

    // Replace internal $ref if requested
    const includeInternals = String(includeInternalSchemas).toLowerCase() === 'true';
    if (includeInternals && refResolutionSchemas) {
      payload = resolveInternalRefs(payload, (refResolutionSchemas as any) || {});
    }

    // Enrich x-ui.resource.idField
    payload['x-ui'] = payload['x-ui'] || {};
    payload['x-ui'].resource = payload['x-ui'].resource || {};
    const binding = findSchemaBinding(path, operation, schemaType);
    const resolvedIdField = idField || binding?.idField;
    if (resolvedIdField) {
      payload['x-ui'].resource.idField = resolvedIdField;
      const valid = !!payload.properties?.[resolvedIdField];
      payload['x-ui'].resource.idFieldValid = valid;
      if (!valid) {
        payload['x-ui'].resource.idFieldMessage = `Property '${resolvedIdField}' not found in schema`;
      }
    }

    // Collect validation rules (prefer DTO/class-validator metadata; fallback to schema heuristics)
    let xuiValidation: Record<string, any> | undefined;
    if (binding?.dto) {
      const meta = getValidationMeta(binding.dto);
      xuiValidation = toXUiValidation(meta);
    }
    if (!xuiValidation) {
      const validation: Record<string, any> = {};
      const requiredList: string[] = Array.isArray(payload.required) ? payload.required : [];
      const requiredSet = new Set<string>(requiredList);
      for (const [prop, v] of Object.entries(payload.properties || {})) {
        const rules: Record<string, any> = {};
        if ((v as any).maxLength != null) rules.maxLength = (v as any).maxLength;
        if ((v as any).minLength != null) rules.minLength = (v as any).minLength;
        if ((v as any).pattern) rules.pattern = (v as any).pattern;
        // Note: do not inline generic 'format' as a validation key; detection sets control/type.
        if (requiredSet.has(prop)) rules.required = true;
        validation[prop] = rules;
      }
      xuiValidation = validation;
    }

    // Enrich field-level x-ui based on precedence:
    // defaults from @UiSchema (class) -> auto-detection -> explicit values from @UiSchema (property) -> extras
    try {
      const uiMeta = binding?.dto ? getUiSchemaMetadata(binding.dto) : undefined;
      const classDefaults: Record<string, any> = (uiMeta?.class || {}) as any;
      const requiredList: string[] = Array.isArray(payload.required) ? payload.required : [];
      const props = payload.properties || {};
      for (const [propName, propNode] of Object.entries(props)) {
        const propSchema: any = propNode;
        const detected = detectUiForSchemaProperty(propSchema);
        const explicit: Record<string, any> = (uiMeta?.properties?.[propName] || {}) as any;

        // Build x-ui honoring precedence
        let xui: Record<string, any> = {};
        // 1) Class-level defaults
        if (classDefaults && Object.keys(classDefaults).length > 0) {
          const { extraProperties: classExtras, ...rest } = classDefaults;
          xui = { ...xui, ...rest };
          if (classExtras && typeof classExtras === 'object') xui = { ...xui, ...classExtras };
        }
        // 2) Auto-detection
        xui = { ...xui, ...detected };
        // 3) Explicit @UiSchema at property level
        if (explicit && Object.keys(explicit).length > 0) {
          const { extraProperties: propExtras, ...rest } = explicit;
          xui = { ...xui, ...rest };
          if (propExtras && typeof propExtras === 'object') xui = { ...xui, ...propExtras };
        }
        // Normalize known aliases for controlType
        if (xui.controlType) xui.controlType = normalizeControlType(String(xui.controlType));
        // Numeric format (percent)
        const schemaType = String((propSchema as any)?.type || '').toLowerCase();
        const schemaFormat = String((propSchema as any)?.format || '').toLowerCase();
        if ((schemaType === 'number' || schemaType === 'integer') && schemaFormat === 'percent' && xui.numericFormat === undefined) {
          (xui as any).numericFormat = 'percent';
        }
        // mark required convenience flag (front-end also reads root.required)
        if (requiredList.includes(propName)) xui.required = xui.required ?? true;

        // Basic name/label inference (Java parity)
        populateUiName(xui, propName);
        const title = (propSchema as any)?.title;
        const description = (propSchema as any)?.description;
        const example = (propSchema as any)?.example;
        const readOnly = (propSchema as any)?.readOnly;
        populateUiLabel(xui, title, propName);
        populateUiPlaceholder(xui, title);
        populateUiHelpText(xui, description);
        populateUiDefaultValue(xui, example);
        populateUiReadOnly(xui, readOnly);

        // Options from enum (single-valued)
        if (Array.isArray((propSchema as any)?.enum) && (propSchema as any).enum.length > 0) {
          populateUiOptionsFromEnum(xui, (propSchema as any).enum);
        }
        // Options from array items enum (multi-select)
        const items = (propSchema as any)?.items;
        if (items && Array.isArray(items.enum) && items.enum.length > 0) {
          populateUiOptionsFromEnum(xui, items.enum);
        }

        // 4) Inline validation rules into field-level x-ui (Java parity)
        const rules = (xuiValidation || {})[propName] || {};
        if (rules && typeof rules === 'object') {
          // Only set when not explicitly defined by previous steps
          if (rules.required === true && xui.required === undefined) xui.required = true;
          if (rules.minLength != null && xui.minLength === undefined) xui.minLength = rules.minLength;
          if (rules.maxLength != null && xui.maxLength === undefined) xui.maxLength = rules.maxLength;
          if (rules.pattern != null && xui.pattern === undefined) xui.pattern = rules.pattern;
          if (rules.min != null && xui.min === undefined) xui.min = rules.min;
          if (rules.max != null && xui.max === undefined) xui.max = rules.max;
          // Deliberately ignore generic 'format' here to keep parity with Java (control/type handle it)
        }

        // Numeric UI bounds (numericMin/numericMax/numericMaxLength) when number/integer
        if ((schemaType === 'number' || schemaType === 'integer')) {
          if (xui.min != null && (xui as any).numericMin === undefined) (xui as any).numericMin = xui.min;
          if (xui.max != null && (xui as any).numericMax === undefined) (xui as any).numericMax = xui.max;
          if (xui.maxLength != null && (xui as any).numericMaxLength === undefined) (xui as any).numericMaxLength = xui.maxLength;
        }

        // 5) Default validation messages (Java parity)
        const labelForMessages = String(xui.label || formatFieldNameAsLabel(propName));
        populateDefaultValidationMessages(xui, labelForMessages);

        // 6) Autowire endpoint for select controls when not provided
        try {
          const ct = String(xui.controlType || '').toLowerCase();
          const hasEndpoint = xui.endpoint != null && String(xui.endpoint).length > 0;
          if (!hasEndpoint && (ct === 'select' || ct === 'multiselect')) {
            if (propName && propName.toLowerCase().endsWith('id')) {
              const base = propName.substring(0, propName.length - 2); // remove 'Id'
              const resource = pluralizeResource(base);
              const candidate = `/${resource}/options/filter`;
              // Check existence in group document
              const pathsObj: any = (groupDoc as any)?.paths || {};
              if (pathsObj[candidate]) {
                (xui as any).endpoint = candidate;
              }
            }
          }
        } catch {}

        // 7) Paridade de selects (Options) com Spring
        //    - Quando o endpoint termina com "/options/filter", forçar:
        //      controlType=async-select, valueField=id, displayField=label, resourcePath=<recurso base>
        //    - Para endpoints CRUD base (/filter, /all, /filter/cursor, /locate), definir resourcePath=<recurso base>
        try {
          const ep = String((xui as any).endpoint || '').trim();
          if (ep) {
            // Normalize to "/<resource>/options/filter"
            const m = ep.match(/^\/?([^\/]+)\/options\/filter(?:\b|\/|$)/);
            if (m && m[1]) {
              const resource = m[1];
              // Ensure canonical base endpoint for UI derivation (leading slash)
              // UI mapper prioritizes resourcePath; when it falls back to endpoint,
              // a base endpoint allows it to derive '/<resource>/options/filter' without duplication.
              (xui as any).endpoint = `/${resource}`;
              // Emit base resourcePath (UI mapper prioritiza resourcePath sobre endpoint)
              (xui as any).resourcePath = resource;
              // Default OptionDTO keys when not explicitly set
              if ((xui as any).valueField == null) (xui as any).valueField = 'id';
              if ((xui as any).displayField == null) (xui as any).displayField = 'label';
              // Prefer async-select for remotos (evita consultas ao /schemas/filtered no front)
              const ctt = String((xui as any).controlType || '').toLowerCase();
              if (ctt !== 'multiselect') {
                (xui as any).controlType = 'async-select';
              }
            } else {
              // CRUD base: derive base resourcePath from known routes
              const m2 = ep.match(/^\/?([^\/]+)\/(?:filter|all|filter\/cursor|locate)(?:\b|\/|$)/);
              if (m2 && m2[1]) {
                (xui as any).resourcePath = m2[1];
              }
            }
          }
        } catch {}
      
        // Assign property-level x-ui preserving existing keys when present
        propSchema['x-ui'] = deepMerge(propSchema['x-ui'] || {}, xui);
      }
    } catch (e) {
      // Non-fatal: continue without field-level x-ui if any error occurs
    }

    // Merge operation-level x-ui, allowing overrides on top of computed schema
    try {
      if (operationNode && (operationNode['x-ui'] || operationNode.responseSchema)) {
        payload = mergeOperationLevelXuiIntoSchema(payload, operationNode);
      }
    } catch (e) {
      // ignore merge failures
    }

    // Compute canonical hash with cache per schemaId (path|operation|schemaType|includeInternal|tenant|locale)
    const tenant = resolveTenant(req as any) || req.header('x-tenant') || '';
    const acceptLanguage = req.header('accept-language') || '';
    const locale = parsePrimaryLanguage(acceptLanguage);
    // Normalize path for ETag/schema hash only when explicitly enabled
    const etagNormalize = String(process.env.PRAXIS_ETAG_NORMALIZE_PATH || 'false').toLowerCase() === 'true';
    const etagPath = etagNormalize ? normalizedPath : path;
    const schemaId = [etagPath, operation, schemaType, includeInternals ? 'true' : 'false', tenant, locale].join('|');

    let hash = this.schemaHashCache.get(schemaId);
    if (!hash) {
      // Hash must vary by tenant/locale even when payload is equal across tenants
      const toHash = { schemaId, payload };
      hash = sha256HexOfCanonical(toHash as any);
      this.schemaHashCache.set(schemaId, hash);
    }
    const etag = buildStrongEtagFromHash(hash);
    const inm = req.header('if-none-match');
    if (ifNoneMatchStrongEquals(inm, etag)) {
      res.setHeader('ETag', etag);
      res.setHeader('X-Schema-Hash', hash);
      res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
      res.setHeader('Vary', 'Accept-Encoding');
      return res.status(304).end();
    }

    res.setHeader('ETag', etag);
    res.setHeader('X-Schema-Hash', hash);
    res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
    res.setHeader('Vary', 'Accept-Encoding');
    return res.json(payload);
  }
}

function parsePrimaryLanguage(acceptLanguage: string): string {
  if (!acceptLanguage) return '';
  const first = acceptLanguage.split(',')[0] || '';
  return first.trim();
}

function pluralizeResource(base: string): string {
  const b = (base || '').trim();
  if (!b) return b;
  const lower = b[0].toLowerCase() + b.slice(1);
  // simple heuristics
  if (lower.endsWith('y') && !/[aeiou]y$/.test(lower)) {
    return lower.slice(0, -1) + 'ies';
  }
  if (lower.endsWith('s')) return lower; // already plural-ish
  return lower + 's';
}
