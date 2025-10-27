import assert from 'assert';
import { ifNoneMatchStrongEquals } from '../src/http/if-none-match';

export async function run() {
  assert.strictEqual(ifNoneMatchStrongEquals(undefined, '"abc"'), false);
  assert.strictEqual(ifNoneMatchStrongEquals('*', '"abc"'), true);
  assert.strictEqual(ifNoneMatchStrongEquals('"abc"', '"abc"'), true);
  assert.strictEqual(ifNoneMatchStrongEquals('W/"abc"', '"abc"'), false);
  assert.strictEqual(ifNoneMatchStrongEquals('"zzz", W/"abc", "def"', '"def"'), true);
  console.log('if-none-match: OK');
}

if (require.main === module) run();

