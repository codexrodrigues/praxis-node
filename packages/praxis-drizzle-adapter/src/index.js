"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DrizzleCrudAdapter = void 0;
const drizzle_orm_1 = require("drizzle-orm");
class DrizzleCrudAdapter {
    constructor(opts) {
        this.opts = opts;
    }
    async findByIds(ids) {
        if (!ids?.length)
            return [];
        const qb = this.baseQueryBuilder();
        const rows = await qb.where(this.opts.idColumn.in(ids));
        return rows.map(this.opts.toDto);
    }
    async filter(filter, pageable) {
        const where = this.buildWhere(filter);
        const sorts = (pageable.sort || []).map((s) => this.sortToSql(s)).filter(Boolean);
        const limit = Math.min(pageable.size || 20, 200);
        const offset = (pageable.page || 0) * limit;
        const items = await this.baseQueryBuilder().where(where).orderBy(...sorts).limit(limit).offset(offset);
        const [{ count }] = await this.baseCountQueryBuilder().where(where);
        return { items: items.map(this.opts.toDto), total: Number(count) };
    }
    async optionsFilter(filter, pageable) {
        const page = await this.filter(filter, pageable);
        const items = page.items.map((dto) => this.toOption(dto));
        return { items, total: page.total };
    }
    async optionsByIds(ids) {
        const dtos = await this.findByIds(ids);
        const map = new Map();
        const idKey = this.findIdKeyOnDto(dtos[0]);
        for (const d of dtos) {
            const key = idKey ? d[idKey] : undefined;
            map.set(key, d);
        }
        return ids.map((id) => map.get(id)).filter(Boolean).map((d) => this.toOption(d));
    }
    async filterByCursor(filter, sort, cursor, size) {
        const where = this.buildWhere(filter);
        const sortsSql = (sort && sort.length ? sort : this.defaultSort()).map((s) => this.sortToSql(s)).filter(Boolean);
        const limit = Math.min(size || 20, 200);
        let cursorWhere = undefined;
        let sortSpec = sort && sort.length ? sort : this.defaultSort();
        if (cursor) {
            try {
                const lastValues = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
                cursorWhere = this.buildLexicoAfter(sortSpec, lastValues);
            }
            catch {
                // ignore invalid cursor
            }
        }
        const combinedWhere = where && cursorWhere ? (0, drizzle_orm_1.and)(where, cursorWhere) : (cursorWhere || where);
        const rows = await this.baseQueryBuilder().where(combinedWhere).orderBy(...sortsSql).limit(limit + 1);
        const dtos = rows.map(this.opts.toDto);
        let nextCursor;
        if (dtos.length > limit) {
            const last = rows[limit - 1];
            const values = {};
            for (const s of sortSpec) {
                const colPath = this.propertyPathForSort(s);
                values[s.property] = this.extractValue(last, colPath);
            }
            nextCursor = Buffer.from(JSON.stringify(values), 'utf-8').toString('base64');
            dtos.length = limit;
        }
        return { items: dtos, nextCursor };
    }
    async locate(id, filter, sort) {
        const idCol = this.opts.idColumn;
        // Fetch target row to extract values for sort keys
        const targetRows = await this.baseQueryBuilder().where((0, drizzle_orm_1.eq)(idCol, id)).limit(1);
        if (!targetRows?.length)
            return null;
        const target = targetRows[0];
        const where = this.buildWhere(filter);
        const sortSpec = sort && sort.length ? sort : this.defaultSort();
        const lessWhere = this.buildLexicoLess(sortSpec, target);
        const combinedWhere = where ? (0, drizzle_orm_1.and)(where, lessWhere) : lessWhere;
        const [{ count }] = await this.baseCountQueryBuilder().where(combinedWhere);
        const pos = Number(count) || 0;
        const page = Math.floor(pos / Math.max(1, 20)); // controller injects size
        return { page };
    }
    // ---- Helpers ----
    baseQueryBuilder() {
        let q = this.opts.db.select().from(this.opts.table);
        for (const j of this.opts.joins || []) {
            q = q.leftJoin(j.table, j.on);
        }
        return q;
    }
    baseCountQueryBuilder() {
        let q = this.opts.db
            .select({ count: (0, drizzle_orm_1.sql) `count(distinct ${this.opts.idColumn})` })
            .from(this.opts.table);
        for (const j of this.opts.joins || []) {
            q = q.leftJoin(j.table, j.on);
        }
        return q;
    }
    resolveColumn(path) {
        // Try explicit columns mapping first
        if (this.opts.columns?.[path])
            return this.opts.columns[path];
        // Dotted path can be mapped explicitly in columns; if not, use last segment as column on base table
        const last = path.includes('.') ? path.split('.').pop() : path;
        const base = this.opts.table[last];
        return base ?? (this.opts.columns?.[last] ?? base);
    }
    buildWhere(filter) {
        if (this.opts.filterBuilder)
            return this.opts.filterBuilder(filter);
        const meta = this.opts.filterMeta || {};
        const parts = [];
        for (const [prop, info] of Object.entries(meta)) {
            const value = (filter ?? {})[prop];
            if (value === undefined || value === null || value === '')
                continue;
            const colPath = info.relation || prop;
            const col = this.resolveColumn(colPath);
            if (!col)
                continue;
            switch (info.operation) {
                case 'EQUAL':
                    parts.push((0, drizzle_orm_1.eq)(col, coerceValue(value)));
                    break;
                case 'LIKE':
                    parts.push((0, drizzle_orm_1.ilike)(col, `%${String(value)}%`));
                    break;
                case 'GREATER_THAN':
                    parts.push((0, drizzle_orm_1.gt)(col, coerceValue(value)));
                    break;
                case 'LESS_THAN':
                    parts.push((0, drizzle_orm_1.lt)(col, coerceValue(value)));
                    break;
                case 'IN':
                    if (Array.isArray(value))
                        parts.push((0, drizzle_orm_1.inArray)(col, value.map(coerceValue)));
                    else
                        parts.push((0, drizzle_orm_1.eq)(col, coerceValue(value)));
                    break;
                case 'BETWEEN':
                    const [min, max] = extractRange(value);
                    if (min !== undefined)
                        parts.push((0, drizzle_orm_1.gte)(col, coerceValue(min)));
                    if (max !== undefined)
                        parts.push((0, drizzle_orm_1.lte)(col, coerceValue(max)));
                    break;
                default:
                    // fallback to equality
                    parts.push((0, drizzle_orm_1.eq)(col, coerceValue(value)));
            }
        }
        if (!parts.length)
            return undefined;
        return (0, drizzle_orm_1.and)(...parts);
    }
    sortToSql(s) {
        const meta = this.opts.filterMeta || {};
        const rel = meta[s.property]?.relation;
        const path = rel || s.property;
        const col = this.resolveColumn(path);
        if (!col)
            return undefined;
        return s.direction === 'desc' ? (0, drizzle_orm_1.desc)(col) : (0, drizzle_orm_1.asc)(col);
    }
    defaultSort() {
        const idKey = this.findIdColumnKeyOnTable() || 'id';
        return [{ property: idKey, direction: 'asc' }];
    }
    findIdColumnKeyOnTable() {
        const table = this.opts.table;
        for (const k of Object.keys(table))
            if (table[k] === this.opts.idColumn)
                return k;
        return undefined;
    }
    propertyPathForSort(s) {
        const meta = this.opts.filterMeta || {};
        return meta[s.property]?.relation || s.property;
    }
    extractValue(row, path) {
        if (!path.includes('.'))
            return row[path];
        let cur = row;
        for (const seg of path.split('.')) {
            if (cur == null)
                return undefined;
            cur = cur[seg];
        }
        return cur;
    }
    buildLexicoAfter(sort, last) {
        const table = this.opts.table;
        const spec = sort && sort.length ? sort : this.defaultSort();
        const clauses = [];
        for (let i = 0; i < spec.length; i++) {
            const prefixEq = [];
            for (let j = 0; j < i; j++) {
                const sj = spec[j];
                const pj = this.propertyPathForSort(sj);
                prefixEq.push((0, drizzle_orm_1.eq)(this.resolveColumn(pj), last[sj.property]));
            }
            const si = spec[i];
            const pi = this.propertyPathForSort(si);
            const col = this.resolveColumn(pi);
            const cmp = si.direction === 'desc' ? (0, drizzle_orm_1.lt)(col, last[si.property]) : (0, drizzle_orm_1.gt)(col, last[si.property]);
            clauses.push(prefixEq.length ? (0, drizzle_orm_1.and)(...prefixEq, cmp) : cmp);
        }
        return (0, drizzle_orm_1.or)(...clauses);
    }
    buildLexicoLess(sort, targetRow) {
        const spec = sort && sort.length ? sort : this.defaultSort();
        const clauses = [];
        for (let i = 0; i < spec.length; i++) {
            const prefixEq = [];
            for (let j = 0; j < i; j++) {
                const sj = spec[j];
                const pj = this.propertyPathForSort(sj);
                const vj = this.extractValue(targetRow, pj);
                prefixEq.push((0, drizzle_orm_1.eq)(this.resolveColumn(pj), vj));
            }
            const si = spec[i];
            const pi = this.propertyPathForSort(si);
            const vi = this.extractValue(targetRow, pi);
            const col = this.resolveColumn(pi);
            const cmp = si.direction === 'desc' ? (0, drizzle_orm_1.gt)(col, vi) : (0, drizzle_orm_1.lt)(col, vi);
            clauses.push(prefixEq.length ? (0, drizzle_orm_1.and)(...prefixEq, cmp) : cmp);
        }
        return (0, drizzle_orm_1.or)(...clauses);
    }
    toOption(dto) {
        if (this.opts.optionMapper)
            return this.opts.optionMapper(dto);
        const anyDto = dto;
        const id = (anyDto?.id ?? anyDto?.uuid ?? anyDto?.code ?? anyDto?.key);
        const label = String(anyDto?.label ?? anyDto?.name ?? anyDto?.fullName ?? anyDto?.description ?? anyDto?.title ?? anyDto?.email ?? id);
        return { id, label };
    }
    findIdKeyOnDto(sample) {
        if (!sample)
            return 'id';
        const anyDto = sample;
        if ('id' in anyDto)
            return 'id';
        if ('uuid' in anyDto)
            return 'uuid';
        if ('code' in anyDto)
            return 'code';
        if ('key' in anyDto)
            return 'key';
        return undefined;
    }
}
exports.DrizzleCrudAdapter = DrizzleCrudAdapter;
function extractRange(value) {
    if (Array.isArray(value)) {
        return [value[0], value[1]];
    }
    if (value && typeof value === 'object') {
        const min = (value.min ?? value.from ?? value.start);
        const max = (value.max ?? value.to ?? value.end);
        return [min, max];
    }
    return [undefined, undefined];
}
function coerceValue(v) {
    // Best-effort: try to convert numeric strings to numbers; leave others as-is
    if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v)))
        return Number(v);
    return v;
}
//# sourceMappingURL=index.js.map