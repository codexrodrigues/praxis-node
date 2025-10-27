import { Body, Controller, Get, Header, HttpCode, HttpException, HttpStatus, Inject, Post, Query, Res, Param } from '@nestjs/common';
import { CrudDataAdapter, CrudFeatureOptions, Pageable, Sort, OptionDTO } from './interfaces';
// Allow runtime require without Node types in this package
declare const require: any;

export const CRUD_FEATURE_TOKEN = Symbol('praxis:crud:feature');

@Controller()
export class CrudController<E, D, ID> {
  constructor(
    @Inject(CRUD_FEATURE_TOKEN) private readonly options: CrudFeatureOptions<E, D, ID>,
  ) {}

  private buildLinks(op: 'filter' | 'optionsFilter' | 'filterCursor', params: Record<string, any>) {
    const rp = this.options.resourcePath;
    const qs = (obj: Record<string, any>) => {
      const parts: string[] = [];
      for (const [k, v] of Object.entries(obj || {})) {
        if (v == null || v === '') continue;
        if (Array.isArray(v)) {
          for (const one of v) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(one))}`);
        } else {
          parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
        }
      }
      return parts.length ? `?${parts.join('&')}` : '';
    };
    const normSort = (params.sort as Sort[] | undefined)?.map((s) => `${s.property},${s.direction}`);
    const common = {
      all: `${rp}/all${qs({ sort: normSort })}`,
      filter: `${rp}/filter${qs({ page: params.page, size: params.size, sort: normSort, includeIds: params.includeIds })}`,
      filterCursor: `${rp}/filter/cursor${qs({ size: params.size, sort: normSort, cursor: params.cursor })}`,
      byIds: `${rp}/by-ids`,
      optionsFilter: `${rp}/options/filter${qs({ page: params.page, size: params.size, sort: normSort })}`,
      optionsByIds: `${rp}/options/by-ids`,
      locate: `${rp}/locate${qs({ id: params.id, size: params.size, sort: normSort })}`,
    } as Record<string, string>;
    if (op === 'filter') {
      return { self: common.filter, ...common };
    }
    if (op === 'optionsFilter') {
      return { self: common.optionsFilter, ...common };
    }
    if (op === 'filterCursor') {
      return { self: common.filterCursor, ...common };
    }
    return common;
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async getById(
    @Param('id') idRaw: string,
    @Res({ passthrough: true }) res?: any,
  ) {
    if (res) await this.applyDatasetVersion(res);
    // Try numeric when applicable, otherwise use string
    const maybe = Number(idRaw);
    const ids = Number.isFinite(maybe) && String(maybe) === idRaw.trim() ? [maybe as any as ID] : [idRaw as any as ID];
    let dto: D | undefined;
    try {
      const found = await this.options.adapter.findByIds(ids as any);
      dto = (Array.isArray(found) ? found[0] : undefined) as D | undefined;
      // Fallback: if numeric attempt failed, try string variant (or vice-versa)
      if (!dto && ids.length === 1) {
        const alt = Number.isFinite(maybe) ? [String(idRaw) as any as ID] : [Number(idRaw) as any as ID];
        const altRes = await this.options.adapter.findByIds(alt as any);
        dto = (Array.isArray(altRes) ? altRes[0] : undefined) as D | undefined;
      }
    } catch (_e) {
      // Ignore driver type mismatches and treat as not found
    }
    if (!dto) {
      throw new HttpException('not found', HttpStatus.NOT_FOUND);
    }
    return { data: dto } as any;
  }

  @Get('all')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async all(
    @Res({ passthrough: true }) res: any,
    @Query('sort') sort?: string | string[],
  ) {
    await this.applyDatasetVersion(res);
    const maxSize = this.options.maxPageSize ?? 200;
    const pageable: Pageable = {
      page: 0,
      size: maxSize,
      sort: parseSort(sort),
    };
    if (!pageable.sort || pageable.sort.length === 0) {
      const ds = this.getDefaultSortFromDto();
      if (ds.length) pageable.sort = ds;
    }
    const result = await this.options.adapter.filter({}, pageable);
    const payload = {
      content: result.items,
      page: 0,
      size: pageable.size!,
      totalElements: result.total,
    };
    if ((this.options.compatResponseEnvelope ?? 'java') === 'java') {
      if ((this.options.hateoas ?? 'paged') === 'off') {
        return { data: payload } as any;
      }
      const links = this.buildLinks('filter', { page: 0, size: pageable.size, sort: pageable.sort });
      // Adjust self to point to /all
      links.self = `${this.options.resourcePath}/all${(function() {
        const norm = (pageable.sort || []).map((s) => `${s.property},${s.direction}`);
        if (!norm.length) return '';
        const qp = norm.map((v) => `sort=${encodeURIComponent(v)}`).join('&');
        return `?${qp}`;
      })()}`;
      return { data: payload, _links: links } as any;
    }
    return payload as any;
  }

  @Get('by-ids')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async byIds(@Query('ids') ids: string | string[], @Res({ passthrough: true }) res: any) {
    await this.applyDatasetVersion(res);
    const arr = Array.isArray(ids) ? ids : (ids || '').split(',').map((s) => s.trim()).filter(Boolean);
    const limit = this.options.byIdsMax ?? 200;
    if (arr.length > limit) {
      throw new HttpException(`Limite máximo de IDs excedido: ${limit}`, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const dto = await this.options.adapter.findByIds(arr as any);
    // Preserve requested order
    const byId = new Map<any, D>();
    const idOf = (d: D) => this.resolveId(d);
    // Normalize ids if adapter returns numeric IDs but request are strings
    const sample = dto[0] as any;
    const sampleId = sample != null ? (idOf(sample as any) as any) : undefined;
    const norm = (v: any) => (typeof sampleId === 'number' ? Number(v) : typeof sampleId === 'string' ? String(v) : v);
    for (const d of dto) byId.set(norm(idOf(d)), d);
    return (arr as any[]).map((id) => byId.get(norm(id))).filter(Boolean);
  }

  @Post('filter')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async filter(
    @Body() body: any,
    @Query('page') page = 0,
    @Query('size') size = 20,
    @Query('sort') sort?: string | string[],
    @Query('includeIds') includeIds?: string | string[],
    @Res({ passthrough: true }) res?: any,
  ) {
    if (res) await this.applyDatasetVersion(res);
    const maxSize = this.options.maxPageSize ?? 200;
    const requestedSize = Number(size) || 20;
    if (requestedSize > maxSize) {
      throw new HttpException(`Limite máximo de registros por página excedido: ${maxSize}`, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const pageable: Pageable = {
      page: Number(page) || 0,
      size: requestedSize,
      sort: parseSort(sort),
    };
    // Default sort from DTO metadata when client didn't provide
    if (!pageable.sort || pageable.sort.length === 0) {
      const ds = this.getDefaultSortFromDto();
      if (ds.length) pageable.sort = ds;
    }
    // Base result
    const result = await this.options.adapter.filter(body || {}, pageable);

    // includeIds handling: promote given IDs to the top on first page, preserving order and avoiding duplicates
    let content = result.items;
    if (includeIds && pageable.page === 0) {
      const includeArr = Array.isArray(includeIds)
        ? includeIds
        : String(includeIds)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      if (includeArr.length) {
        // Fetch DTOs for includeIds and reorder to requested order preserving type normalization
        const dtos = await this.options.adapter.findByIds(includeArr as any);
        const map = new Map<any, D>();
        const idOf = (d: D) => this.resolveId(d);
        // Build map from normalized id -> dto
        // Detect sample type to normalize inputs consistently
        const sample = dtos[0] as any;
        const sampleId = sample != null ? (idOf(sample as any) as any) : undefined;
        const norm = (v: any) =>
          typeof sampleId === 'number' ? Number(v) : typeof sampleId === 'string' ? String(v) : v;
        for (const d of dtos) map.set(norm(idOf(d)), d);
        const promoted: D[] = [];
        const used = new Set<any>();
        for (const reqId of includeArr as any[]) {
          const dto = map.get(norm(reqId));
          if (dto && !used.has(norm(idOf(dto)))) {
            promoted.push(dto);
            used.add(norm(idOf(dto)));
          }
        }
        // Append from normal page skipping duplicates, then trim to requested size
        for (const d of result.items) {
          const nid = norm(idOf(d));
          if (!used.has(nid)) {
            promoted.push(d);
            used.add(nid);
          }
          if (promoted.length >= requestedSize) break;
        }
        content = promoted.slice(0, requestedSize);
      }
    }

    const payload = {
      content,
      page: pageable.page!,
      size: pageable.size!,
      totalElements: result.total,
    };
    if ((this.options.compatResponseEnvelope ?? 'java') === 'java') {
      if ((this.options.hateoas ?? 'paged') === 'off') {
        return { data: payload } as any;
      }
      const links = this.buildLinks('filter', { page: pageable.page, size: pageable.size, sort: pageable.sort, includeIds });
      return { data: payload, _links: links } as any;
    }
    return payload as any;
  }

  @Post('options/filter')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async optionsFilter(
    @Body() body: any,
    @Query('page') page = 0,
    @Query('size') size = 20,
    @Query('sort') sort?: string | string[],
    @Res({ passthrough: true }) res?: any,
  ) {
    if (res) await this.applyDatasetVersion(res);
    const maxSize = this.options.maxPageSize ?? 200;
    const requestedSize = Number(size) || 20;
    if (requestedSize > maxSize) {
      throw new HttpException(`Limite máximo de registros por página excedido: ${maxSize}`, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const pageable: Pageable = {
      page: Number(page) || 0,
      size: requestedSize,
      sort: parseSort(sort),
    };
    if (this.options.adapter.optionsFilter) {
      const result = await this.options.adapter.optionsFilter(body || {}, pageable);
      const baseResp: any = {
        content: result.items,
        page: pageable.page,
        size: pageable.size,
        totalElements: result.total,
      };
      if ((this.options.hateoas ?? 'paged') !== 'off') {
        baseResp._links = this.buildLinks('optionsFilter', { page: pageable.page, size: pageable.size, sort: pageable.sort });
      }
      return baseResp;
    }
    // Fallback: reuse filter DTOs and map to OptionDTO
    const result = await this.options.adapter.filter(body || {}, pageable);
    const items = result.items.map((dto) => this.toOption(dto));
    const baseResp: any = {
      content: items,
      page: pageable.page,
      size: pageable.size,
      totalElements: result.total,
    };
    if ((this.options.hateoas ?? 'paged') !== 'off') {
      baseResp._links = this.buildLinks('optionsFilter', { page: pageable.page, size: pageable.size, sort: pageable.sort });
    }
    return baseResp;
  }

  @Get('options/by-ids')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async optionsByIds(@Query('ids') ids: string | string[], @Res({ passthrough: true }) res?: any) {
    if (res) await this.applyDatasetVersion(res);
    const arr = Array.isArray(ids) ? ids : (ids || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!arr.length) return [];
    const limit = this.options.byIdsMax ?? 200;
    if (arr.length > limit) {
      throw new HttpException(`Limite máximo de IDs excedido: ${limit}`, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    if (this.options.adapter.optionsByIds) {
      return this.options.adapter.optionsByIds(arr as any);
    }
    const dto = await this.options.adapter.findByIds(arr as any);
    // Preserve requested order with type-normalized IDs
    const byId = new Map<any, D>();
    const idOf = (d: D) => this.resolveId(d);
    const sample = dto[0] as any;
    const sampleId = sample != null ? (idOf(sample as any) as any) : undefined;
    const norm = (v: any) => (typeof sampleId === 'number' ? Number(v) : typeof sampleId === 'string' ? String(v) : v);
    for (const d of dto) byId.set(norm(idOf(d)), d);
    return (arr as any[])
      .map((id) => byId.get(norm(id)))
      .filter(Boolean)
      .map((d) => this.toOption(d as D));
  }

  @Post('locate')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async locate(
    @Body() body: any,
    @Query('id') id: any,
    @Query('size') size = 20,
    @Query('sort') sort?: string | string[],
    @Res({ passthrough: true }) res?: any,
  ) {
    if (res) await this.applyDatasetVersion(res);
    if (!this.options.adapter.locate) {
      throw new HttpException('não implementado', HttpStatus.NOT_IMPLEMENTED);
    }
    let sortArr = parseSort(sort);
    if (!sortArr || sortArr.length === 0) sortArr = this.getDefaultSortFromDto();
    const locateRes = await this.options.adapter.locate(id as ID, body || {}, sortArr);
    if (!locateRes) {
      throw new HttpException('não implementado', HttpStatus.NOT_IMPLEMENTED);
    }
    const requestedSize = Number(size) || 20;
    const position = (locateRes as any).position as number | undefined;
    const page = position != null ? Math.floor(position / Math.max(1, requestedSize)) : (locateRes as any).page;
    const payload = { position: position ?? 0, page, size: requestedSize };
    return payload as any;
  }

  @Post('filter/cursor')
  @HttpCode(HttpStatus.OK)
  @Header('X-Data-Version', '1')
  async filterCursor(
    @Body() body: any,
    @Query('size') size = 20,
    @Query('cursor') cursor?: string,
    @Query('sort') sort?: string | string[],
    @Res({ passthrough: true }) res?: any,
  ) {
    if (res) await this.applyDatasetVersion(res);
    if (!this.options.adapter.filterByCursor) {
      throw new HttpException('não implementado', HttpStatus.NOT_IMPLEMENTED);
    }
    const maxSize = this.options.maxPageSize ?? 200;
    const requestedSize = Number(size) || 20;
    if (requestedSize > maxSize) {
      throw new HttpException(`Limite máximo de registros por página excedido: ${maxSize}`, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    let sortArr = parseSort(sort);
    if (!sortArr || sortArr.length === 0) sortArr = this.getDefaultSortFromDto();
    const result = await this.options.adapter.filterByCursor(body || {}, sortArr, cursor, requestedSize);
    const payload = {
      content: result.items,
      next: result.nextCursor,
    } as any;
    if ((this.options.compatResponseEnvelope ?? 'java') === 'java') {
      if ((this.options.hateoas ?? 'paged') === 'off') {
        return { data: payload } as any;
      }
      const links = this.buildLinks('filterCursor', { size: requestedSize, sort: sortArr, cursor });
      return { data: payload, _links: links } as any;
    }
    // Legacy 'node' envelope compatibility
    return { items: result.items, nextCursor: result.nextCursor, size: requestedSize } as any;
  }

  private toOption(dto: D): OptionDTO<ID> {
    const id = this.resolveId(dto);
    const label = this.resolveLabel(dto);
    return { id, label } as OptionDTO<ID>;
  }

  private resolveId(dto: D): ID {
    if (this.options.idMapper) return this.options.idMapper(dto);
    const idField = this.options.idField as string | undefined;
    const anyDto: any = dto as any;
    if (idField && anyDto && idField in anyDto) return anyDto[idField] as ID;
    // Fallback to common field names
    if (anyDto && 'id' in anyDto) return anyDto['id'] as ID;
    return (anyDto?.['uuid'] ?? anyDto?.['code'] ?? anyDto?.['key']) as ID;
  }

  private resolveLabel(dto: D): string {
    if (this.options.labelMapper) return this.options.labelMapper(dto);
    const labelField = this.options.labelField as string | undefined;
    const anyDto: any = dto as any;
    if (labelField && anyDto && labelField in anyDto) return String(anyDto[labelField]);
    // Fallbacks: attempt a readable field
    const candidates = ['label', 'name', 'fullName', 'description', 'title', 'email'];
    for (const c of candidates) if (anyDto && c in anyDto) return String(anyDto[c]);
    return String(this.resolveId(dto));
  }

  private async applyDatasetVersion(res: any) {
    try {
      const fn = this.options?.datasetVersion;
      if (typeof fn === 'function') {
        const v = await fn();
        if (v != null) {
          res.setHeader('X-Data-Version', String(v));
        }
      }
    } catch (_e) {
      // ignore errors, keep default header
    }
  }

  private getDefaultSortFromDto(): Sort[] {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const preset = require('@praxis/nest-preset');
      if (preset && typeof preset.getDefaultSortMetadata === 'function' && this.options?.dto) {
        const meta: Array<{ property: string; priority: number; ascending: boolean }> =
          preset.getDefaultSortMetadata(this.options.dto) || [];
        return meta
          .sort((a: any, b: any) => a.priority - b.priority)
          .map((m: any) => ({ property: m.property, direction: m.ascending === false ? 'desc' : 'asc' }));
      }
    } catch (_e) {
      // ignore when preset not available
    }
    return [];
  }
}

function parseSort(sort?: string | string[]): Sort[] {
  const sortArr = Array.isArray(sort) ? sort : sort ? [sort] : [];
  return sortArr.map((s) => {
    const [property, dir] = s.split(',');
    return { property, direction: (dir || 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc' } as const;
  });
}
