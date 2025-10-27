/**
 * Canonicalizes a JSON value into a deterministic structure for hashing.
 * Rules inspired by the Java SchemaCanonicalizer:
 * - Object keys sorted lexicographically.
 * - Arrays preserved as-is, except arrays named "required" which are sorted case-sensitively.
 * - Numbers preserved as JS numbers (JSON.stringify will normalize 1.0 -> 1).
 * - Strings/booleans/null preserved as-is.
 */
export function canonicalize(value: any): any {
  return canonicalizeInternal(value, undefined);
}

function canonicalizeInternal(value: any, currentFieldName: string | undefined): any {
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    const mapped = value.map((v) => canonicalizeInternal(v, undefined));
    if (currentFieldName === 'required') {
      // Sort lexicographically by their string form
      return [...mapped].sort((a, b) => String(a).localeCompare(String(b)));
    }
    return mapped;
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    const out: Record<string, any> = {};
    for (const k of keys) {
      out[k] = canonicalizeInternal((value as any)[k], k);
    }
    return out;
  }

  // number | string | boolean
  return value;
}

