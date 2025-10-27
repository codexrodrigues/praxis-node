import { and, or, asc, desc, eq, ilike, SQL, sql, gt, lt, gte, lte, inArray } from 'drizzle-orm';
import { CrudDataAdapter, Pageable, Sort } from '@praxis/crud';

export type FilterOperation = 'EQUAL' | 'LIKE' | 'BETWEEN' | 'GREATER_THAN' | 'LESS_THAN' | 'IN';

export interface FilterMetaEntry {
  operation: FilterOperation;
  relation?: string; // e.g., 'department.name'
}

export interface DrizzleAdapterOptions<E, D, ID> {
  db: any; // drizzle db instance
  table: any; // drizzle table object for E
  toDto: (entity: any) => D;
  idColumn: any; // column reference (e.g., table.id)
  filterBuilder?: (filter: any) => SQL | undefined;
  optionMapper?: (row: any) => { id: ID; label: string };
  // Optional: mapping from property or dotted path to a drizzle column/expression
  columns?: Record<string, any>;
  // Optional: joins required to reference related columns in filters/sorts
  // Note: accept any here to avoid type conflicts when different copies of drizzle-orm are present
  // at workspace level during TS builds (private property mismatch).
  joins?: Array<{ table: any; on: any }>;
  // Optional: metadata describing supported filters and their operations
  filterMeta?: Record<string, FilterMetaEntry>;
  // Prototype: autoconfigure from hints/heuristics to reduce boilerplate
  relationHints?: Record<string, { table: any; on: any }>; // e.g., { department: { table: departamentos, on: eq(func.departamentoId, departamentos.id) } }
  auto?: {
    addJoinsFromRelationHints?: boolean; // default true
    addBaseColumnsFromTable?: boolean; // default false (only map keys that exist on base table)
  };
}

export class DrizzleCrudAdapter<E, D, ID> implements CrudDataAdapter<E, D, ID> {
  constructor(private readonly opts: DrizzleAdapterOptions<E, D, ID>) {
    this.ensureAutoConfiguration();
  }

  async findByIds(ids: ID[]): Promise<D[]> {
    if (!ids?.length) return [];
    const qb = this.baseQueryBuilder();
    const normIds = (ids as any[]).map(coerceValue) as any;
    const rows = await qb.where(inArray(this.opts.idColumn as any, normIds as any));
    return rows.map(this.opts.toDto);
  }

  async filter(filter: any, pageable: Pageable): Promise<{ items: D[]; total: number }> {
    const where = this.buildWhere(filter);
    const sorts = (pageable.sort || []).map((s: Sort) => this.sortToSql(s)).filter(Boolean) as SQL[];
    const limit = Math.min(pageable.size || 20, 200);
    const offset = (pageable.page || 0) * limit;
    const items = await this.baseQueryBuilder().where(where).orderBy(...sorts).limit(limit).offset(offset);
    const [{ count }] = await this.baseCountQueryBuilder().where(where);
    return { items: items.map(this.opts.toDto), total: Number(count) };
  }

  async optionsFilter(filter: any, pageable: Pageable): Promise<{ items: { id: ID; label: string }[]; total: number }> {
    const page = await this.filter(filter, pageable);
    const items = page.items.map((dto) => this.toOption(dto));
    return { items, total: page.total };
  }

  async optionsByIds(ids: ID[]): Promise<{ id: ID; label: string }[]> {
    const dtos = await this.findByIds(ids as any);
    const map = new Map<any, D>();
    const idKey = this.findIdKeyOnDto(dtos[0]);
    for (const d of dtos) {
      const key = idKey ? (d as any)[idKey] : undefined;
      map.set(key, d);
    }
    const sampleKey = dtos.length ? (idKey ? (dtos[0] as any)[idKey] : undefined) : undefined;
    const norm = (v: any) => (typeof sampleKey === 'number' ? Number(v) : typeof sampleKey === 'string' ? String(v) : v);
    return (ids as any[])
      .map((id) => map.get(norm(id)))
      .filter(Boolean)
      .map((d) => this.toOption(d as D));
  }

  async filterByCursor(
    filter: any,
    sort: Sort[],
    cursor: string | undefined,
    size: number,
  ): Promise<{ items: D[]; nextCursor?: string }> {
    const where = this.buildWhere(filter);
    const sortsSql = (sort && sort.length ? sort : this.defaultSort()).map((s) => this.sortToSql(s)).filter(Boolean) as SQL[];
    const limit = Math.min(size || 20, 200);

    let cursorWhere: SQL | undefined = undefined as any;
    let sortSpec: Sort[] = sort && sort.length ? sort : this.defaultSort();
    if (cursor) {
      try {
        const lastValues = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8')) as Record<string, any>;
        cursorWhere = this.buildLexicoAfter(sortSpec, lastValues);
      } catch {
        // ignore invalid cursor
      }
    }
    const combinedWhere = where && cursorWhere ? and(where, cursorWhere) : (cursorWhere || where);

    const rows = await this.baseQueryBuilder().where(combinedWhere).orderBy(...sortsSql).limit(limit + 1);
    const dtos = rows.map(this.opts.toDto);
    let nextCursor: string | undefined;
    if (dtos.length > limit) {
      const last = rows[limit - 1];
      const values: Record<string, any> = {};
      for (const s of sortSpec) {
        const colPath = this.propertyPathForSort(s);
        values[s.property] = this.extractValue(last, colPath);
      }
      nextCursor = Buffer.from(JSON.stringify(values), 'utf-8').toString('base64');
      dtos.length = limit;
    }
    return { items: dtos, nextCursor };
  }

  async locate(id: ID, filter: any, sort: Sort[]): Promise<{ position: number; page?: number; size?: number } | null> {
    const idCol = this.opts.idColumn;
    // Fetch target row to extract values for sort keys
    const targetRows = await this.baseQueryBuilder().where(eq(idCol, id as any)).limit(1);
    if (!targetRows?.length) return null;
    const target = targetRows[0];
    const where = this.buildWhere(filter);
    const sortSpec = sort && sort.length ? sort : this.defaultSort();
    const lessWhere = this.buildLexicoLess(sortSpec, target);
    const combinedWhere = where ? and(where, lessWhere) : lessWhere;
    const [{ count }] = await this.baseCountQueryBuilder().where(combinedWhere);
    const position = Number(count) || 0; // zero-based position
    // We don't know requested size here; controller computes correct page
    const page = Math.floor(position / Math.max(1, 20));
    return { position, page } as any;
  }

  // ---- Helpers ----
  private baseQueryBuilder() {
    let q = this.opts.db.select().from(this.opts.table);
    for (const j of this.opts.joins || []) {
      q = q.leftJoin(j.table, j.on);
    }
    return q;
  }

  private baseCountQueryBuilder() {
    let q = this.opts.db
      .select({ count: sql<number>`count(distinct ${this.opts.idColumn})` })
      .from(this.opts.table);
    for (const j of this.opts.joins || []) {
      q = q.leftJoin(j.table, j.on);
    }
    return q;
  }

  // ---- Auto configuration (prototype) ----
  private ensureAutoConfiguration() {
    const auto = this.opts.auto || {};
    if (auto.addBaseColumnsFromTable) {
      this.opts.columns = this.opts.columns || {};
      const base = this.opts.table as any;
      // Map any key in base table that isn't already mapped
      for (const key of Object.keys(base || {})) {
        if (this.opts.columns[key] === undefined && base[key]) {
          this.opts.columns[key] = base[key];
        }
      }
    }
    if (auto.addJoinsFromRelationHints !== false && this.opts.filterMeta && this.opts.relationHints) {
      this.opts.joins = this.opts.joins || [];
      const existing = new Set<any>(this.opts.joins.map((j) => j.table));
      for (const info of Object.values(this.opts.filterMeta)) {
        const rel = info.relation || '';
        if (rel && rel.includes('.')) {
          const prefix = rel.split('.')[0];
          const hint = this.opts.relationHints[prefix];
          if (hint && !existing.has(hint.table)) {
            this.opts.joins.push({ table: hint.table, on: hint.on });
            existing.add(hint.table);
          }
        }
      }
    }
  }

  private resolveColumn(path: string): any {
    // Try explicit columns mapping first
    if (this.opts.columns?.[path]) return this.opts.columns[path];
    // Dotted path can be mapped explicitly in columns; if not, use last segment as column on base table
    const last = path.includes('.') ? path.split('.').pop()! : path;
    const base = (this.opts.table as any)[last];
    return base ?? (this.opts.columns?.[last] ?? base);
  }

  private buildWhere(filter: any): SQL | undefined {
    if (this.opts.filterBuilder) return this.opts.filterBuilder(filter);
    const meta = this.opts.filterMeta || {};
    const parts: SQL[] = [] as any;
    for (const [prop, info] of Object.entries(meta)) {
      const value = (filter ?? {})[prop];
      if (value === undefined || value === null || value === '') continue;
      const colPath = info.relation || prop;
      const col = this.resolveColumn(colPath);
      if (!col) continue;
      switch (info.operation) {
        case 'EQUAL':
          parts.push(eq(col, coerceValue(value)) as any);
          break;
        case 'LIKE':
          parts.push(ilike(col, `%${String(value)}%`) as any);
          break;
        case 'GREATER_THAN':
          parts.push(gt(col, coerceValue(value)) as any);
          break;
        case 'LESS_THAN':
          parts.push(lt(col, coerceValue(value)) as any);
          break;
        case 'IN':
          if (Array.isArray(value)) parts.push(inArray(col, value.map(coerceValue)) as any);
          else parts.push(eq(col, coerceValue(value)) as any);
          break;
        case 'BETWEEN':
          const [min, max] = extractRange(value);
          if (min !== undefined) parts.push(gte(col, coerceValue(min)) as any);
          if (max !== undefined) parts.push(lte(col, coerceValue(max)) as any);
          break;
        default:
          // fallback to equality
          parts.push(eq(col, coerceValue(value)) as any);
      }
    }
    if (!parts.length) return undefined as any;
    return and(...parts) as any;
  }

  private sortToSql(s: Sort): SQL | undefined {
    const meta = this.opts.filterMeta || {};
    const rel = (meta as any)[s.property]?.relation as string | undefined;
    const path = rel || s.property;
    const col = this.resolveColumn(path);
    if (!col) return undefined as any;
    return s.direction === 'desc' ? (desc(col) as any) : (asc(col) as any);
  }

  private defaultSort(): Sort[] {
    const idKey = this.findIdColumnKeyOnTable() || 'id';
    return [{ property: idKey, direction: 'asc' }];
  }

  private findIdColumnKeyOnTable(): string | undefined {
    const table = this.opts.table as any;
    for (const k of Object.keys(table)) if (table[k] === this.opts.idColumn) return k;
    return undefined;
  }

  private propertyPathForSort(s: Sort): string {
    const meta = this.opts.filterMeta || {};
    return (meta as any)[s.property]?.relation || s.property;
  }

  private extractValue(row: any, path: string): any {
    if (!path.includes('.')) return row[path];
    let cur: any = row;
    for (const seg of path.split('.')) {
      if (cur == null) return undefined;
      cur = cur[seg];
    }
    return cur;
  }

  private buildLexicoAfter(sort: Sort[], last: Record<string, any>): SQL {
    const table = this.opts.table as any;
    const spec = sort && sort.length ? sort : this.defaultSort();
    const clauses: SQL[] = [] as any;
    for (let i = 0; i < spec.length; i++) {
      const prefixEq: SQL[] = [] as any;
      for (let j = 0; j < i; j++) {
        const sj = spec[j];
        const pj = this.propertyPathForSort(sj);
        prefixEq.push(eq(this.resolveColumn(pj), last[sj.property] as any) as any);
      }
      const si = spec[i];
      const pi = this.propertyPathForSort(si);
      const col = this.resolveColumn(pi);
      const cmp = si.direction === 'desc' ? (lt(col, last[si.property] as any) as any) : (gt(col, last[si.property] as any) as any);
      clauses.push(prefixEq.length ? (and(...prefixEq, cmp) as any) : cmp);
    }
    return or(...clauses) as any;
  }

  private buildLexicoLess(sort: Sort[], targetRow: any): SQL {
    const spec = sort && sort.length ? sort : this.defaultSort();
    const clauses: SQL[] = [] as any;
    for (let i = 0; i < spec.length; i++) {
      const prefixEq: SQL[] = [] as any;
      for (let j = 0; j < i; j++) {
        const sj = spec[j];
        const pj = this.propertyPathForSort(sj);
        const vj = this.extractValue(targetRow, pj);
        prefixEq.push(eq(this.resolveColumn(pj), vj as any) as any);
      }
      const si = spec[i];
      const pi = this.propertyPathForSort(si);
      const vi = this.extractValue(targetRow, pi);
      const col = this.resolveColumn(pi);
      const cmp = si.direction === 'desc' ? (gt(col, vi as any) as any) : (lt(col, vi as any) as any);
      clauses.push(prefixEq.length ? (and(...prefixEq, cmp) as any) : cmp);
    }
    return or(...clauses) as any;
  }

  private toOption(dto: D): { id: ID; label: string } {
    if (this.opts.optionMapper) return this.opts.optionMapper(dto);
    const anyDto: any = dto as any;
    const id = (anyDto?.id ?? anyDto?.uuid ?? anyDto?.code ?? anyDto?.key) as ID;
    const label = String(anyDto?.label ?? anyDto?.name ?? anyDto?.fullName ?? anyDto?.description ?? anyDto?.title ?? anyDto?.email ?? id);
    return { id, label };
  }

  private findIdKeyOnDto(sample?: D): string | undefined {
    if (!sample) return 'id';
    const anyDto: any = sample as any;
    if ('id' in anyDto) return 'id';
    if ('uuid' in anyDto) return 'uuid';
    if ('code' in anyDto) return 'code';
    if ('key' in anyDto) return 'key';
    return undefined;
  }
}

function extractRange(value: any): [any | undefined, any | undefined] {
  if (Array.isArray(value)) {
    return [value[0], value[1]];
  }
  if (value && typeof value === 'object') {
    const min = (value.min ?? value.from ?? value.start) as any;
    const max = (value.max ?? value.to ?? value.end) as any;
    return [min, max];
  }
  return [undefined, undefined];
}

function coerceValue(v: any): any {
  // Best-effort: try to convert numeric strings to numbers; leave others as-is
  if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) return Number(v);
  return v;
}
