"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CrudController = exports.CRUD_FEATURE_TOKEN = void 0;
const common_1 = require("@nestjs/common");
exports.CRUD_FEATURE_TOKEN = Symbol('praxis:crud:feature');
let CrudController = class CrudController {
    constructor(options) {
        this.options = options;
    }
    async byIds(ids) {
        const arr = Array.isArray(ids) ? ids : (ids || '').split(',').map((s) => s.trim()).filter(Boolean);
        const limit = this.options.byIdsMax ?? 200;
        if (arr.length > limit) {
            throw new common_1.HttpException(`Limite máximo de IDs excedido: ${limit}`, common_1.HttpStatus.UNPROCESSABLE_ENTITY);
        }
        const dto = await this.options.adapter.findByIds(arr);
        return dto;
    }
    async filter(body, page = 0, size = 20, sort) {
        const maxSize = this.options.maxPageSize ?? 200;
        const requestedSize = Number(size) || 20;
        if (requestedSize > maxSize) {
            throw new common_1.HttpException(`Limite máximo de registros por página excedido: ${maxSize}`, common_1.HttpStatus.UNPROCESSABLE_ENTITY);
        }
        const pageable = {
            page: Number(page) || 0,
            size: requestedSize,
            sort: parseSort(sort),
        };
        const result = await this.options.adapter.filter(body || {}, pageable);
        return {
            content: result.items,
            page: pageable.page,
            size: pageable.size,
            totalElements: result.total,
        };
    }
    async optionsFilter(body, page = 0, size = 20, sort) {
        const maxSize = this.options.maxPageSize ?? 200;
        const requestedSize = Number(size) || 20;
        if (requestedSize > maxSize) {
            throw new common_1.HttpException(`Limite máximo de registros por página excedido: ${maxSize}`, common_1.HttpStatus.UNPROCESSABLE_ENTITY);
        }
        const pageable = {
            page: Number(page) || 0,
            size: requestedSize,
            sort: parseSort(sort),
        };
        if (this.options.adapter.optionsFilter) {
            const result = await this.options.adapter.optionsFilter(body || {}, pageable);
            return {
                content: result.items,
                page: pageable.page,
                size: pageable.size,
                totalElements: result.total,
            };
        }
        // Fallback: reuse filter DTOs and map to OptionDTO
        const result = await this.options.adapter.filter(body || {}, pageable);
        const items = result.items.map((dto) => this.toOption(dto));
        return {
            content: items,
            page: pageable.page,
            size: pageable.size,
            totalElements: result.total,
        };
    }
    async optionsByIds(ids) {
        const arr = Array.isArray(ids) ? ids : (ids || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (!arr.length)
            return [];
        const limit = this.options.byIdsMax ?? 200;
        if (arr.length > limit) {
            throw new common_1.HttpException(`Limite máximo de IDs excedido: ${limit}`, common_1.HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (this.options.adapter.optionsByIds) {
            return this.options.adapter.optionsByIds(arr);
        }
        const dto = await this.options.adapter.findByIds(arr);
        // Preserve requested order
        const byId = new Map();
        const idOf = (d) => this.resolveId(d);
        for (const d of dto)
            byId.set(idOf(d), d);
        return arr.map((id) => byId.get(id)).filter(Boolean).map((d) => this.toOption(d));
    }
    async locate(body, id, size = 20, sort) {
        if (!this.options.adapter.locate) {
            throw new common_1.HttpException('não implementado', common_1.HttpStatus.NOT_IMPLEMENTED);
        }
        const sortArr = parseSort(sort);
        const res = await this.options.adapter.locate(id, body || {}, sortArr);
        if (!res) {
            throw new common_1.HttpException('não implementado', common_1.HttpStatus.NOT_IMPLEMENTED);
        }
        // Ensure size in response reflects client request when adapter returns nullish size
        return { page: res.page, size: (res.size ?? (Number(size) || 20)) };
    }
    async filterCursor(body, size = 20, cursor, sort) {
        if (!this.options.adapter.filterByCursor) {
            throw new common_1.HttpException('não implementado', common_1.HttpStatus.NOT_IMPLEMENTED);
        }
        const maxSize = this.options.maxPageSize ?? 200;
        const requestedSize = Number(size) || 20;
        if (requestedSize > maxSize) {
            throw new common_1.HttpException(`Limite máximo de registros por página excedido: ${maxSize}`, common_1.HttpStatus.UNPROCESSABLE_ENTITY);
        }
        const sortArr = parseSort(sort);
        const result = await this.options.adapter.filterByCursor(body || {}, sortArr, cursor, requestedSize);
        return {
            items: result.items,
            nextCursor: result.nextCursor,
            size: requestedSize,
        };
    }
    toOption(dto) {
        const id = this.resolveId(dto);
        const label = this.resolveLabel(dto);
        return { id, label };
    }
    resolveId(dto) {
        if (this.options.idMapper)
            return this.options.idMapper(dto);
        const idField = this.options.idField;
        const anyDto = dto;
        if (idField && anyDto && idField in anyDto)
            return anyDto[idField];
        // Fallback to common field names
        if (anyDto && 'id' in anyDto)
            return anyDto['id'];
        return (anyDto?.['uuid'] ?? anyDto?.['code'] ?? anyDto?.['key']);
    }
    resolveLabel(dto) {
        if (this.options.labelMapper)
            return this.options.labelMapper(dto);
        const labelField = this.options.labelField;
        const anyDto = dto;
        if (labelField && anyDto && labelField in anyDto)
            return String(anyDto[labelField]);
        // Fallbacks: attempt a readable field
        const candidates = ['label', 'name', 'fullName', 'description', 'title', 'email'];
        for (const c of candidates)
            if (anyDto && c in anyDto)
                return String(anyDto[c]);
        return String(this.resolveId(dto));
    }
};
exports.CrudController = CrudController;
__decorate([
    (0, common_1.Get)('by-ids'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.Header)('X-Data-Version', '1'),
    __param(0, (0, common_1.Query)('ids')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CrudController.prototype, "byIds", null);
__decorate([
    (0, common_1.Post)('filter'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.Header)('X-Data-Version', '1'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('size')),
    __param(3, (0, common_1.Query)('sort')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], CrudController.prototype, "filter", null);
__decorate([
    (0, common_1.Post)('options/filter'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.Header)('X-Data-Version', '1'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('size')),
    __param(3, (0, common_1.Query)('sort')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], CrudController.prototype, "optionsFilter", null);
__decorate([
    (0, common_1.Get)('options/by-ids'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.Header)('X-Data-Version', '1'),
    __param(0, (0, common_1.Query)('ids')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CrudController.prototype, "optionsByIds", null);
__decorate([
    (0, common_1.Post)('locate'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.Header)('X-Data-Version', '1'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Query)('id')),
    __param(2, (0, common_1.Query)('size')),
    __param(3, (0, common_1.Query)('sort')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], CrudController.prototype, "locate", null);
__decorate([
    (0, common_1.Post)('filter/cursor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.Header)('X-Data-Version', '1'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Query)('size')),
    __param(2, (0, common_1.Query)('cursor')),
    __param(3, (0, common_1.Query)('sort')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, Object]),
    __metadata("design:returntype", Promise)
], CrudController.prototype, "filterCursor", null);
exports.CrudController = CrudController = __decorate([
    (0, common_1.Controller)(),
    __param(0, (0, common_1.Inject)(exports.CRUD_FEATURE_TOKEN)),
    __metadata("design:paramtypes", [Object])
], CrudController);
function parseSort(sort) {
    const sortArr = Array.isArray(sort) ? sort : sort ? [sort] : [];
    return sortArr.map((s) => {
        const [property, dir] = s.split(',');
        return { property, direction: (dir || 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc' };
    });
}
//# sourceMappingURL=crud.controller.js.map