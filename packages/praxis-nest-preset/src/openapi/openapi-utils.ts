import { OpenAPIObject } from '@nestjs/swagger';
import type { UiControlType, UiFieldType } from '../decorators/ui-schema.decorator';

export function filterOpenApiByPath(doc: OpenAPIObject, path: string) {
  const components: any = { ...(doc.components ?? {}), schemas: doc.components?.schemas ?? {} };
  const filtered: OpenAPIObject = {
    openapi: doc.openapi,
    info: doc.info,
    servers: doc.servers,
    components,
    paths: {},
    tags: doc.tags,
    externalDocs: doc.externalDocs,
    security: doc.security,
  } as any;

  const selectedPath = (doc.paths as any)?.[path];
  if (!selectedPath) return filtered;
  (filtered.paths as any)[path] = selectedPath;

  // components already set with schemas above
  return filtered;
}

export function extractSchemaNameFromRef(ref: string) {
  if (!ref) return undefined;
  const idx = ref.lastIndexOf('/')
  return idx >= 0 ? ref.substring(idx + 1) : ref;
}

// ---- x-ui detection helpers ----

export interface DetectedUi {
  type?: UiFieldType;
  controlType?: UiControlType | string;
}

function isObject(value: any): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function detectUiForSchemaProperty(propSchema: any): DetectedUi {
  const out: DetectedUi = {};
  if (!propSchema || typeof propSchema !== 'object') return out;

  const t = String(propSchema.type || '').toLowerCase();
  const fmt = String(propSchema.format || '').toLowerCase();

  // Arrays: multiSelect when enum on items
  if (t === 'array') {
    const items = propSchema.items || {};
    if (items && Array.isArray(items.enum) && items.enum.length > 0) {
      out.controlType = 'multiSelect';
    } else {
      // generic array falls back to textarea/json
      out.controlType = 'textarea' as UiControlType;
      out.type = 'json' as UiFieldType;
    }
    return out;
  }

  // Booleans → checkbox
  if (t === 'boolean') {
    out.type = 'boolean' as UiFieldType;
    out.controlType = 'checkbox';
    return out;
  }

  // Numbers → numeric-text-box
  if (t === 'number' || t === 'integer') {
    out.type = 'number' as UiFieldType;
    out.controlType = 'numericTextBox';
    return out;
  }

  // Strings: detect by format and constraints
  if (t === 'string' || !t) {
    // file upload (binary/byte)
    if (fmt === 'binary' || fmt === 'byte') {
      out.type = 'file' as UiFieldType;
      // controlType not explicitly available; most UIs map by type
      out.controlType = 'input';
      return out;
    }

    if (fmt === 'email') {
      out.type = 'email' as UiFieldType;
      out.controlType = 'input';
      return out;
    }
    if (fmt === 'password') {
      out.type = 'password' as UiFieldType;
      out.controlType = 'input';
      return out;
    }
    if (fmt === 'uri' || fmt === 'url') {
      out.type = 'url' as UiFieldType;
      out.controlType = 'input';
      return out;
    }

    if (fmt === 'date') {
      out.type = 'date' as UiFieldType;
      out.controlType = 'date';
      return out;
    }
    if (fmt === 'date-time') {
      out.type = 'date' as UiFieldType;
      out.controlType = 'date';
      return out;
    }
    if (fmt === 'time') {
      out.type = 'date' as UiFieldType;
      out.controlType = 'time';
      return out;
    }

    // enum → select
    if (Array.isArray(propSchema.enum) && propSchema.enum.length > 0) {
      out.type = 'text' as UiFieldType;
      out.controlType = 'select';
      return out;
    }

    // Long text → textarea
    const maxLength = Number(propSchema.maxLength || 0);
    if (maxLength && maxLength > 255) {
      out.type = 'text' as UiFieldType;
      out.controlType = 'textarea' as UiControlType;
      return out;
    }

    // json via explicit marker
    if (fmt === 'json') {
      out.type = 'json' as UiFieldType;
      out.controlType = 'textarea' as UiControlType;
      return out;
    }

    // default string → input
    out.type = 'text' as UiFieldType;
    out.controlType = 'input' as UiControlType;
    return out;
  }

  // Objects default to json/textarea unless x-ui provided elsewhere
  if (t === 'object') {
    out.type = 'json' as UiFieldType;
    out.controlType = 'textarea' as UiControlType;
    return out;
  }

  return out;
}

export function deepMerge<T extends Record<string, any>>(base: T, extra: Record<string, any>): T {
  const result: any = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    if (isObject(v) && isObject(result[k])) {
      result[k] = deepMerge(result[k], v);
    } else {
      result[k] = v;
    }
  }
  return result as T;
}

// Merge operation-level x-ui into a schema payload, honoring nested properties
export function mergeOperationLevelXuiIntoSchema(schema: any, operationXui: any) {
  if (!operationXui || !schema || typeof schema !== 'object') return schema;

  const clone = JSON.parse(JSON.stringify(schema));

  // Merge root x-ui
  if (operationXui['x-ui'] && isObject(operationXui['x-ui'])) {
    clone['x-ui'] = deepMerge(clone['x-ui'] || {}, operationXui['x-ui']);
  }

  // Allow shorthand: if operationXui.responseSchema exists, merge into schema directly
  if (operationXui.responseSchema && isObject(operationXui.responseSchema)) {
    const rs = operationXui.responseSchema;
    // Merge root x-ui from responseSchema
    if (rs['x-ui']) clone['x-ui'] = deepMerge(clone['x-ui'] || {}, rs['x-ui']);
    // Merge properties-level x-ui from responseSchema
    if (rs.properties && isObject(rs.properties) && isObject(clone.properties)) {
      for (const [p, node] of Object.entries(rs.properties)) {
        if (!isObject(node)) continue;
        const dest = (clone.properties as any)[p] || {};
        const nxui = (node as any)['x-ui'];
        if (nxui && isObject(nxui)) {
          (dest as any)['x-ui'] = deepMerge((dest as any)['x-ui'] || {}, nxui);
        }
        (clone.properties as any)[p] = dest;
      }
    }
  }

  return clone;
}

// Normalize common controlType aliases to the UI workspace vocabulary
export function normalizeControlType(ct: string | undefined): string | undefined {
  if (!ct) return ct;
  const v = String(ct).trim().toLowerCase();
  const map: Record<string, string> = {
    'text-area': 'textarea',
    'textarea': 'textarea',
    'numeric-text-box': 'numericTextBox',
    'numerictextbox': 'numericTextBox',
    'multi-select': 'multiSelect',
    'multiselect': 'multiSelect',
    'date-picker': 'date',
    'date-time-picker': 'date',
    'datetime-picker': 'date',
    'time-picker': 'time',
  };
  return map[v] || ct;
}

// -----------------------------------------------------------------------------------------
// Validation messages (paridade com Java)
// -----------------------------------------------------------------------------------------

export function formatFieldNameAsLabel(fieldName: string): string {
  if (!fieldName) return '';
  const s = fieldName.replace(/_/g, ' ');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (i > 0 && /[A-Z]/.test(c) && !/\s/.test(s[i - 1])) out += ' ';
    if (i === 0 || /\s/.test(s[i - 1])) out += c.toUpperCase();
    else out += c;
  }
  return out;
}

function formatFileSize(val: any): string {
  if (val == null) return '';
  const n = Number(val);
  if (!isFinite(n) || n <= 0) return String(val);
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = n;
  let i = 0;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size % 1 === 0 ? size : size.toFixed(1)} ${units[i]}`;
}

function formatAllowedTypes(types: string): string {
  const t = String(types || '').trim();
  if (!t || t === '*/*') return '';
  // accept comma or space separated
  const list = t.includes(',') ? t.split(',') : t.split(/\s+/);
  return list.map((x) => x.trim()).filter(Boolean).join(', ');
}

export function populateDefaultValidationMessages(xui: Record<string, any>, fieldLabel: string) {
  if (!xui || typeof xui !== 'object') return;
  const label = String(fieldLabel || '').trim() || 'Campo';

  // required
  if (xui.required === true && xui.requiredMessage === undefined) {
    xui.requiredMessage = `${label} é obrigatório`;
  }

  // minLength
  if (xui.minLength != null && xui.minLengthMessage === undefined) {
    xui.minLengthMessage = `${label} deve ter no mínimo ${xui.minLength} caracteres`;
  }

  // maxLength
  if (xui.maxLength != null && xui.maxLengthMessage === undefined) {
    xui.maxLengthMessage = `${label} deve ter no máximo ${xui.maxLength} caracteres`;
  }

  // range (min/max)
  if (xui.rangeMessage === undefined) {
    const hasMin = xui.min != null;
    const hasMax = xui.max != null;
    if (hasMin && hasMax) {
      xui.rangeMessage = `${label} deve estar entre ${xui.min} e ${xui.max}`;
    } else if (hasMin) {
      xui.rangeMessage = `${label} deve ser maior ou igual a ${xui.min}`;
    } else if (hasMax) {
      xui.rangeMessage = `${label} deve ser menor ou igual a ${xui.max}`;
    }
  }

  // pattern
  if (xui.pattern != null && xui.patternMessage === undefined) {
    xui.patternMessage = `Formato inválido para ${label}`;
  }

  // file constraints (keep Java parity)
  if (xui.maxFileSize != null && xui.maxLengthMessage === undefined) {
    xui.maxLengthMessage = `O tamanho máximo do arquivo para ${label} é ${formatFileSize(xui.maxFileSize)}`;
  }
  if (xui.allowedFileTypes && xui.fileTypeMessage === undefined) {
    const ft = formatAllowedTypes(String(xui.allowedFileTypes));
    if (ft) xui.fileTypeMessage = `Tipos de arquivo permitidos para ${label}: ${ft}`;
  }
}

// -----------------------------------------------------------------------------------------
// Basic x-ui name/label inference (paridade com Java)
// -----------------------------------------------------------------------------------------

export function populateUiName(xui: Record<string, any>, fieldName?: string) {
  if (!xui || typeof xui !== 'object') return;
  if (xui.name === undefined && fieldName) {
    xui.name = fieldName;
  }
}

export function populateUiLabel(
  xui: Record<string, any>,
  schemaTitle?: string,
  fieldName?: string,
) {
  if (!xui || typeof xui !== 'object') return;
  if (xui.label === undefined) {
    const label = (schemaTitle && String(schemaTitle).trim()) || formatFieldNameAsLabel(fieldName || '');
    if (label) xui.label = label;
  }
}

export function populateUiPlaceholder(xui: Record<string, any>, schemaTitle?: string) {
  if (!xui || typeof xui !== 'object') return;
  if (xui.placeholder === undefined && schemaTitle) {
    const t = String(schemaTitle).trim();
    if (t) xui.placeholder = t;
  }
}

export function populateUiHelpText(xui: Record<string, any>, schemaDescription?: string) {
  if (!xui || typeof xui !== 'object') return;
  if (xui.helpText === undefined && schemaDescription) {
    const d = String(schemaDescription).trim();
    if (d) xui.helpText = d;
  }
}

export function populateUiDefaultValue(xui: Record<string, any>, schemaExample?: any) {
  if (!xui || typeof xui !== 'object') return;
  if (xui.defaultValue === undefined && schemaExample !== undefined) {
    xui.defaultValue = schemaExample;
  }
}

export function populateUiReadOnly(xui: Record<string, any>, schemaReadOnly?: any) {
  if (!xui || typeof xui !== 'object') return;
  if (xui.readOnly === undefined && schemaReadOnly === true) {
    xui.readOnly = true;
  }
}

export function populateUiOptionsFromEnum(xui: Record<string, any>, enumeration?: any[]) {
  if (!xui || typeof xui !== 'object') return;
  if (!Array.isArray(enumeration) || enumeration.length === 0) return;
  if (xui.options !== undefined) return;
  xui.options = enumeration.map((val) => ({ label: String(val), value: val }));
}
