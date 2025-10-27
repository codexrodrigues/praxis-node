import 'reflect-metadata';

// Bridge that extracts validation rules primarily from class-validator metadata storage.
// Legacy wrappers (UiIs*) remain as a fallback to avoid breaking existing apps during migration.

const VALIDATION_KEY = Symbol('praxis:validation'); // legacy wrappers storage

export type ValidationRule =
  | { type: 'required' }
  | { type: 'maxLength'; value: number }
  | { type: 'minLength'; value: number }
  | { type: 'email' }
  | { type: 'pattern'; value: string }
  | { type: 'min'; value: number | string }
  | { type: 'max'; value: number | string }
  | { type: 'format'; value: 'date' | 'date-time' | 'email' | string };

// ---- Legacy wrapper support (soft-deprecated) ----
export function addValidationMeta(target: any, propertyKey: string, rule: ValidationRule) {
  const existing: Record<string, ValidationRule[]> = (Reflect as any).getMetadata(VALIDATION_KEY, target.constructor) || {};
  const list = existing[propertyKey] || [];
  list.push(rule);
  existing[propertyKey] = list;
  (Reflect as any).defineMetadata(VALIDATION_KEY, existing, target.constructor);
}

// Legacy wrappers (kept for backward compatibility; new code should not use them)
export function UiIsNotEmpty(): PropertyDecorator {
  return (target: any, propertyKey: string | symbol) => addValidationMeta(target, propertyKey as string, { type: 'required' });
}

export function UiMaxLength(len: number): PropertyDecorator {
  return (target: any, propertyKey: string | symbol) => addValidationMeta(target, propertyKey as string, { type: 'maxLength', value: len });
}

export function UiMinLength(len: number): PropertyDecorator {
  return (target: any, propertyKey: string | symbol) => addValidationMeta(target, propertyKey as string, { type: 'minLength', value: len });
}

export function UiIsEmail(): PropertyDecorator {
  return (target: any, propertyKey: string | symbol) => addValidationMeta(target, propertyKey as string, { type: 'email' });
}

// ---- class-validator extraction ----

function tryRequireClassValidator(): any | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('class-validator');
  } catch (_e) {
    return undefined;
  }
}

function toLowerId(val: any): string {
  return String(val || '').toLowerCase();
}

function extractFromClassValidator(target: any): Record<string, ValidationRule[]> | undefined {
  const cv = tryRequireClassValidator();
  if (!cv) return undefined;

  // Try both APIs for metadata storage depending on class-validator version
  const storage: any = cv.getMetadataStorage ? cv.getMetadataStorage() : (cv.getFromContainer ? cv.getFromContainer(cv.MetadataStorage) : undefined);
  if (!storage) return undefined;

  let metas: any[] = [];
  try {
    if (typeof storage.getTargetValidationMetadatas === 'function') {
      // v0.14 signature variants; attempt a permissive call
      metas = storage.getTargetValidationMetadatas(target, undefined, undefined) || [];
    } else if (Array.isArray(storage.validationMetadatas)) {
      metas = storage.validationMetadatas.filter((m: any) => m.target === target);
    }
  } catch (_e) {
    // fallback to raw list if available
    metas = Array.isArray((storage as any).validationMetadatas)
      ? (storage as any).validationMetadatas.filter((m: any) => m.target === target)
      : [];
  }

  if (!metas || metas.length === 0) return {};

  // Map class-validator metadata to our ValidationRule[] per property
  const rulesByProp: Record<string, ValidationRule[]> = {};
  const push = (prop: string, rule: ValidationRule) => {
    (rulesByProp[prop] = rulesByProp[prop] || []).push(rule);
  };

  // Detect optional markers to avoid flagging as required when @IsOptional is present
  const optionalSet = new Set<string>();

  const vt = (cv.ValidationTypes || {}) as Record<string, any>;
  const normalizeType = (t: any): string => {
    const s = String(t || '');
    // Handle both enum constants and string values
    const map: Record<string, string> = {
      // Common aliases
      [String(vt.IS_NOT_EMPTY)]: 'isNotEmpty',
      [String(vt.IS_DEFINED)]: 'isDefined',
      [String(vt.MIN_LENGTH)]: 'minLength',
      [String(vt.MAX_LENGTH)]: 'maxLength',
      [String(vt.IS_EMAIL)]: 'isEmail',
      [String(vt.MATCHES)]: 'matches',
      [String(vt.MIN)]: 'min',
      [String(vt.MAX)]: 'max',
      [String(vt.IS_DATE)]: 'isDate',
      [String(vt.IS_DATE_STRING)]: 'isDateString',
      [String(vt.IS_ISO8601)]: 'isISO8601',
      [String(vt.IS_OPTIONAL)]: 'isOptional',
    };
    const lowered = s.toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (k && lowered === String(k).toLowerCase()) return v;
    }
    // If it already looks like a name, pass through
    return lowered;
  };

  for (const m of metas) {
    const prop: string = m.propertyName || m.property || '';
    const t = normalizeType(m.name || m.type);
    const constraints: any[] = Array.isArray(m.constraints) ? m.constraints : [];
    if (!prop) continue;

    // Optional marker
    if (t === 'isoptional') {
      optionalSet.add(prop);
      continue;
    }

    // Required
    if (t === 'isnotempty' || t === 'isdefined') {
      push(prop, { type: 'required' });
      continue;
    }

    // Length bounds
    if (t === 'minlength' && typeof constraints[0] === 'number') {
      push(prop, { type: 'minLength', value: constraints[0] });
      continue;
    }
    if (t === 'maxlength' && typeof constraints[0] === 'number') {
      push(prop, { type: 'maxLength', value: constraints[0] });
      continue;
    }

    // Numeric bounds
    if (t === 'min' && typeof constraints[0] === 'number') {
      push(prop, { type: 'min', value: constraints[0] });
      continue;
    }
    if (t === 'max' && typeof constraints[0] === 'number') {
      push(prop, { type: 'max', value: constraints[0] });
      continue;
    }

    // Email
    if (t === 'isemail') {
      // Prefer generic format rule but keep legacy 'email' too for consumers relying on it
      push(prop, { type: 'format', value: 'email' });
      push(prop, { type: 'email' });
      continue;
    }

    // Date / Date-time formats
    if (t === 'isdatestring' || t === 'isiso8601') {
      // Default to date-time; specific DTOs can refine if needed
      push(prop, { type: 'format', value: 'date-time' });
      continue;
    }
    if (t === 'isdate') {
      push(prop, { type: 'format', value: 'date' });
      continue;
    }

    // MinDate/MaxDate (class-validator) → min/max (ISO string)
    if (t === 'mindate') {
      const d = constraints[0];
      const iso = d instanceof Date ? d.toISOString() : (typeof d === 'string' ? d : undefined);
      if (iso) push(prop, { type: 'min', value: iso as any });
      continue;
    }
    if (t === 'maxdate') {
      const d = constraints[0];
      const iso = d instanceof Date ? d.toISOString() : (typeof d === 'string' ? d : undefined);
      if (iso) push(prop, { type: 'max', value: iso as any });
      continue;
    }

    // Pattern (Matches)
    if (t === 'matches') {
      const pattern = constraints[0];
      if (pattern instanceof RegExp) {
        push(prop, { type: 'pattern', value: pattern.source });
      } else if (typeof pattern === 'string') {
        push(prop, { type: 'pattern', value: pattern });
      }
      continue;
    }
  }

  // Remove required if property is optional
  for (const [prop, list] of Object.entries(rulesByProp)) {
    if (optionalSet.has(prop)) {
      rulesByProp[prop] = list.filter((r) => r.type !== 'required');
    }
  }

  return rulesByProp;
}

export function getValidationMeta(target: any): Record<string, ValidationRule[]> {
  // Try class-validator first
  const fromCv = extractFromClassValidator(target);
  if (fromCv && Object.keys(fromCv).length > 0) return fromCv;

  // Fallback to legacy wrapper metadata to remain backward compatible
  const legacy: Record<string, ValidationRule[]> = (Reflect as any).getMetadata(VALIDATION_KEY, target) || {};
  return legacy;
}

export function toXUiValidation(meta: Record<string, ValidationRule[]>) {
  const out: Record<string, any> = {};
  for (const [prop, rules] of Object.entries(meta)) {
    const p: Record<string, any> = {};
    for (const r of rules) {
      if (r.type === 'required') p.required = true;
      if (r.type === 'maxLength') p.maxLength = r.value;
      if (r.type === 'minLength') p.minLength = r.value;
      if (r.type === 'email') p.format = 'email'; // legacy compatibility
      if (r.type === 'format') p.format = r.value;
      if (r.type === 'pattern') p.pattern = r.value;
      if (r.type === 'min') p.min = r.value;
      if (r.type === 'max') p.max = r.value;
    }
    out[prop] = p;
  }
  return out;
}
