/**
 * Canonicalizes a JSON value into a deterministic structure for hashing.
 * Rules inspired by the Java SchemaCanonicalizer:
 * - Object keys sorted lexicographically.
 * - Arrays preserved as-is, except arrays named "required" which are sorted case-sensitively.
 * - Numbers preserved as JS numbers (JSON.stringify will normalize 1.0 -> 1).
 * - Strings/booleans/null preserved as-is.
 */
export declare function canonicalize(value: any): any;
