"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildStrongEtag = exports.ETagInterceptor = void 0;
const common_1 = require("@nestjs/common");
const rxjs_1 = require("rxjs");
const crypto_1 = __importDefault(require("crypto"));
const if_none_match_1 = require("../http/if-none-match");
function strongEtag(value) {
    const json = typeof value === 'string' ? value : JSON.stringify(value);
    const hash = crypto_1.default.createHash('sha256').update(json).digest('hex');
    return `"${hash}"`;
}
let ETagInterceptor = class ETagInterceptor {
    intercept(context, next) {
        const res = context.switchToHttp().getResponse();
        const req = context.switchToHttp().getRequest();
        return next.handle().pipe((0, rxjs_1.map)((body) => {
            // If controller already set ETag, respect it and do not override
            const existing = res.getHeader('ETag');
            if (existing) {
                return body;
            }
            const etag = strongEtag(body);
            const inm = req.header('if-none-match');
            if ((0, if_none_match_1.ifNoneMatchStrongEquals)(inm, etag)) {
                res.setHeader('ETag', etag);
                res.setHeader('X-Schema-Hash', etag.replace(/\"/g, ''));
                res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
                res.setHeader('Vary', 'Accept-Encoding');
                res.status(304);
                return undefined;
            }
            res.setHeader('ETag', etag);
            res.setHeader('X-Schema-Hash', etag.replace(/\"/g, ''));
            res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
            res.setHeader('Vary', 'Accept-Encoding');
            return body;
        }));
    }
};
exports.ETagInterceptor = ETagInterceptor;
exports.ETagInterceptor = ETagInterceptor = __decorate([
    (0, common_1.Injectable)()
], ETagInterceptor);
exports.buildStrongEtag = strongEtag;
//# sourceMappingURL=etag.interceptor.js.map