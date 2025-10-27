import crypto from 'crypto';
import { canonicalize } from './canonical-json';

export function sha256HexOfCanonical(value: any): string {
  const canonical = canonicalize(value);
  const json = JSON.stringify(canonical);
  const hash = crypto.createHash('sha256').update(json).digest('hex');
  return hash;
}

export function buildStrongEtagFromHash(hexHash: string): string {
  return `"${hexHash}"`;
}

