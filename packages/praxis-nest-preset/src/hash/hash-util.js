"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sha256HexOfCanonical = sha256HexOfCanonical;
exports.buildStrongEtagFromHash = buildStrongEtagFromHash;
const crypto_1 = __importDefault(require("crypto"));
const canonical_json_1 = require("./canonical-json");
function sha256HexOfCanonical(value) {
    const canonical = (0, canonical_json_1.canonicalize)(value);
    const json = JSON.stringify(canonical);
    const hash = crypto_1.default.createHash('sha256').update(json).digest('hex');
    return hash;
}
function buildStrongEtagFromHash(hexHash) {
    return `"${hexHash}"`;
}
//# sourceMappingURL=hash-util.js.map