/**
 * Parser and matcher for HTTP If-None-Match headers using strong ETag comparison.
 * - Ignores weak validators (W/...) for equality purposes
 * - Supports comma-separated lists and wildcard "*"
 */
export declare function ifNoneMatchStrongEquals(ifNoneMatchHeader: string | undefined | null, strongEtag: string): boolean;
