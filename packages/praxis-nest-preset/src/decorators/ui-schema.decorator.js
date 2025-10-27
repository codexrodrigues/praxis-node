"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UI_SCHEMA_META_KEY = void 0;
exports.UiSchema = UiSchema;
exports.getUiSchemaMetadata = getUiSchemaMetadata;
require("reflect-metadata");
const UI_SCHEMA_KEY = Symbol('praxis:ui-schema');
function UiSchema(options = {}) {
    return (target, propertyKey) => {
        const existing = Reflect.getMetadata(UI_SCHEMA_KEY, target.constructor) || {};
        if (propertyKey) {
            existing.properties = existing.properties || {};
            existing.properties[propertyKey] = {
                ...(existing.properties[propertyKey] || {}),
                ...options,
            };
        }
        else {
            existing.class = { ...(existing.class || {}), ...options };
        }
        Reflect.defineMetadata(UI_SCHEMA_KEY, existing, target.constructor);
    };
}
function getUiSchemaMetadata(target) {
    return Reflect.getMetadata(UI_SCHEMA_KEY, target) || {};
}
exports.UI_SCHEMA_META_KEY = UI_SCHEMA_KEY;
//# sourceMappingURL=ui-schema.decorator.js.map