"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ifNoneMatchStrongEquals = ifNoneMatchStrongEquals;
/**
 * Parser and matcher for HTTP If-None-Match headers using strong ETag comparison.
 * - Ignores weak validators (W/...) for equality purposes
 * - Supports comma-separated lists and wildcard "*"
 */
function ifNoneMatchStrongEquals(ifNoneMatchHeader, strongEtag) {
    if (!ifNoneMatchHeader)
        return false;
    const h = ifNoneMatchHeader.trim();
    if (!h)
        return false;
    if (h === '*')
        return true;
    const parts = splitComma(h);
    for (const raw of parts) {
        const tag = raw.trim();
        if (!tag)
            continue;
        if (tag.startsWith('W/'))
            continue; // ignore weak for strong comparison
        if (tag === strongEtag)
            return true;
    }
    return false;
}
function splitComma(header) {
    // Simple split by comma is sufficient for ETags (values are quoted, commas are separators)
    return header.split(',');
}
//# sourceMappingURL=if-none-match.js.map