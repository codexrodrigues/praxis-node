"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_SORT_META_KEY = void 0;
exports.DefaultSort = DefaultSort;
exports.getDefaultSortMetadata = getDefaultSortMetadata;
require("reflect-metadata");
const DEFAULT_SORT_KEY = Symbol('praxis:default-sort');
function DefaultSort(options) {
    return (target, propertyKey) => {
        const existing = Reflect.getMetadata(DEFAULT_SORT_KEY, target.constructor) || [];
        existing.push({ property: propertyKey, priority: options.priority, ascending: options.ascending !== false });
        Reflect.defineMetadata(DEFAULT_SORT_KEY, existing, target.constructor);
    };
}
function getDefaultSortMetadata(target) {
    const list = Reflect.getMetadata(DEFAULT_SORT_KEY, target) || [];
    return list.sort((a, b) => a.priority - b.priority);
}
exports.DEFAULT_SORT_META_KEY = DEFAULT_SORT_KEY;
//# sourceMappingURL=default-sort.decorator.js.map