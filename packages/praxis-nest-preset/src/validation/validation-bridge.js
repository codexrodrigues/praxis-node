"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addValidationMeta = addValidationMeta;
exports.UiIsNotEmpty = UiIsNotEmpty;
exports.UiMaxLength = UiMaxLength;
exports.UiMinLength = UiMinLength;
exports.UiIsEmail = UiIsEmail;
exports.getValidationMeta = getValidationMeta;
exports.toXUiValidation = toXUiValidation;
require("reflect-metadata");
// Bridge that extracts validation rules primarily from class-validator metadata storage.
// Legacy wrappers (UiIs*) remain as a fallback to avoid breaking existing apps during migration.
const VALIDATION_KEY = Symbol('praxis:validation'); // legacy wrappers storage
// ---- Legacy wrapper support (soft-deprecated) ----
function addValidationMeta(target, propertyKey, rule) {
    const existing = Reflect.getMetadata(VALIDATION_KEY, target.constructor) || {};
    const list = existing[propertyKey] || [];
    list.push(rule);
    existing[propertyKey] = list;
    Reflect.defineMetadata(VALIDATION_KEY, existing, target.constructor);
}
// Legacy wrappers (kept for backward compatibility; new code should not use them)
function UiIsNotEmpty() {
    return (target, propertyKey) => addValidationMeta(target, propertyKey, { type: 'required' });
}
function UiMaxLength(len) {
    return (target, propertyKey) => addValidationMeta(target, propertyKey, { type: 'maxLength', value: len });
}
function UiMinLength(len) {
    return (target, propertyKey) => addValidationMeta(target, propertyKey, { type: 'minLength', value: len });
}
function UiIsEmail() {
    return (target, propertyKey) => addValidationMeta(target, propertyKey, { type: 'email' });
}
// ---- class-validator extraction ----
function tryRequireClassValidator() {
    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        return require('class-validator');
    }
    catch (_e) {
        return undefined;
    }
}
function toLowerId(val) {
    return String(val || '').toLowerCase();
}
function extractFromClassValidator(target) {
    const cv = tryRequireClassValidator();
    if (!cv)
        return undefined;
    // Try both APIs for metadata storage depending on class-validator version
    const storage = cv.getMetadataStorage ? cv.getMetadataStorage() : (cv.getFromContainer ? cv.getFromContainer(cv.MetadataStorage) : undefined);
    if (!storage)
        return undefined;
    let metas = [];
    try {
        if (typeof storage.getTargetValidationMetadatas === 'function') {
            // v0.14 signature variants; attempt a permissive call
            metas = storage.getTargetValidationMetadatas(target, undefined, undefined) || [];
        }
        else if (Array.isArray(storage.validationMetadatas)) {
            metas = storage.validationMetadatas.filter((m) => m.target === target);
        }
    }
    catch (_e) {
        // fallback to raw list if available
        metas = Array.isArray(storage.validationMetadatas)
            ? storage.validationMetadatas.filter((m) => m.target === target)
            : [];
    }
    if (!metas || metas.length === 0)
        return {};
    // Map class-validator metadata to our ValidationRule[] per property
    const rulesByProp = {};
    const push = (prop, rule) => {
        (rulesByProp[prop] = rulesByProp[prop] || []).push(rule);
    };
    // Detect optional markers to avoid flagging as required when @IsOptional is present
    const optionalSet = new Set();
    const vt = (cv.ValidationTypes || {});
    const normalizeType = (t) => {
        const s = String(t || '');
        // Handle both enum constants and string values
        const map = {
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
            if (k && lowered === String(k).toLowerCase())
                return v;
        }
        // If it already looks like a name, pass through
        return lowered;
    };
    for (const m of metas) {
        const prop = m.propertyName || m.property || '';
        const t = normalizeType(m.name || m.type);
        const constraints = Array.isArray(m.constraints) ? m.constraints : [];
        if (!prop)
            continue;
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
        // Pattern (Matches)
        if (t === 'matches') {
            const pattern = constraints[0];
            if (pattern instanceof RegExp) {
                push(prop, { type: 'pattern', value: pattern.source });
            }
            else if (typeof pattern === 'string') {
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
function getValidationMeta(target) {
    // Try class-validator first
    const fromCv = extractFromClassValidator(target);
    if (fromCv && Object.keys(fromCv).length > 0)
        return fromCv;
    // Fallback to legacy wrapper metadata to remain backward compatible
    const legacy = Reflect.getMetadata(VALIDATION_KEY, target) || {};
    return legacy;
}
function toXUiValidation(meta) {
    const out = {};
    for (const [prop, rules] of Object.entries(meta)) {
        const p = {};
        for (const r of rules) {
            if (r.type === 'required')
                p.required = true;
            if (r.type === 'maxLength')
                p.maxLength = r.value;
            if (r.type === 'minLength')
                p.minLength = r.value;
            if (r.type === 'email')
                p.format = 'email'; // legacy compatibility
            if (r.type === 'format')
                p.format = r.value;
            if (r.type === 'pattern')
                p.pattern = r.value;
            if (r.type === 'min')
                p.min = r.value;
            if (r.type === 'max')
                p.max = r.value;
        }
        out[prop] = p;
    }
    return out;
}
//# sourceMappingURL=validation-bridge.js.map