import assert from 'assert';
import { sha256HexOfCanonical } from '../src/hash/hash-util';

export async function run() {
  const a = { x: 1, y: { b: 2, a: 1 }, list: [3, 2, 1] };
  const b = { y: { a: 1, b: 2 }, list: [3, 2, 1], x: 1 };
  const h1 = sha256HexOfCanonical(a);
  const h2 = sha256HexOfCanonical(b);
  assert.strictEqual(h1, h2, 'hash should be stable regardless of key order');

  const c = { x: 1, y: { a: 1, b: 2 }, list: [1, 2, 3] };
  const h3 = sha256HexOfCanonical(c);
  assert.notStrictEqual(h1, h3, 'array order changes must affect hash');
  console.log('canonicalizer: OK');
}

if (require.main === module) run();

