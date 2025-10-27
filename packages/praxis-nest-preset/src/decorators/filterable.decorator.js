"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FILTERABLE_META_KEY = void 0;
exports.Filterable = Filterable;
exports.getFilterableMetadata = getFilterableMetadata;
require("reflect-metadata");
const FILTERABLE_KEY = Symbol('praxis:filterable');
function Filterable(options) {
    return (target, propertyKey) => {
        const existing = Reflect.getMetadata(FILTERABLE_KEY, target.constructor) || {};
        existing[propertyKey] = options;
        Reflect.defineMetadata(FILTERABLE_KEY, existing, target.constructor);
    };
}
function getFilterableMetadata(target) {
    return Reflect.getMetadata(FILTERABLE_KEY, target) || {};
}
exports.FILTERABLE_META_KEY = FILTERABLE_KEY;
//# sourceMappingURL=filterable.decorator.js.map