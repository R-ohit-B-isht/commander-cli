/**
 * Unit tests for utils/withTimeout.ts
 * Tests: withTimeout utility function
 */

import { withTimeout } from '../dist/utils/withTimeout.js';

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  reset: '\x1b[0m'
};

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`${colors.green}PASS${colors.reset}: ${message}`);
    passed++;
  } else {
    console.log(`${colors.red}FAIL${colors.reset}: ${message}`);
    failed++;
  }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export default async function runTests() {
  try {
    console.log('\n--- withTimeout tests ---');

    // Test 1: Operation completes before timeout
    let result = await withTimeout(
      Promise.resolve('success'),
      1000,
      'fast operation',
      'default'
    );
    assert(result === 'success', 'withTimeout: returns result when operation completes before timeout');

    // Test 2: Operation times out, returns default value
    result = await withTimeout(
      delay(500).then(() => 'late'),
      50,
      'slow operation',
      'timed out'
    );
    assert(result === 'timed out', `withTimeout: returns default value on timeout (got "${result}")`);

    // Test 3: Operation rejects but defaultValue is provided (non-null)
    result = await withTimeout(
      Promise.reject(new Error('something failed')),
      1000,
      'failing operation',
      'fallback'
    );
    assert(result === 'fallback', `withTimeout: returns default value when operation rejects and defaultValue is non-null (got "${result}")`);

    // Test 4: Operation times out with null default - should reject
    let didReject = false;
    try {
      await withTimeout(
        delay(500).then(() => 'late'),
        50,
        'slow operation null default',
        null
      );
    } catch (error) {
      didReject = true;
      assert(
        String(error).includes('timed out'),
        `withTimeout: rejects with timeout message when defaultValue is null (got "${error}")`
      );
    }
    assert(didReject, 'withTimeout: rejects when timeout occurs and defaultValue is null');

    // Test 5: Operation rejects with null default - should reject with original error
    didReject = false;
    try {
      await withTimeout(
        Promise.reject(new Error('original error')),
        1000,
        'failing operation null default',
        null
      );
    } catch (error) {
      didReject = true;
      assert(
        error instanceof Error && error.message === 'original error',
        `withTimeout: rejects with original error when defaultValue is null (got "${error}")`
      );
    }
    assert(didReject, 'withTimeout: rejects when operation fails and defaultValue is null');

    // Test 6: Async operation returns correct value
    result = await withTimeout(
      delay(10).then(() => 42),
      1000,
      'async number operation',
      0
    );
    assert(result === 42, `withTimeout: returns async resolved value (got ${result})`);

    // Test 7: Zero-like default values (non-null)
    result = await withTimeout(
      delay(500).then(() => 'late'),
      50,
      'zero default',
      0
    );
    assert(result === 0, `withTimeout: returns falsy default value 0 on timeout (got "${result}")`);

    // Test 8: Empty string default value (non-null)
    result = await withTimeout(
      delay(500).then(() => 'late'),
      50,
      'empty string default',
      ''
    );
    assert(result === '', `withTimeout: returns empty string default on timeout (got "${result}")`);

    // Test 9: Array default value
    result = await withTimeout(
      delay(500).then(() => [1, 2, 3]),
      50,
      'array default',
      []
    );
    assert(Array.isArray(result) && result.length === 0, 'withTimeout: returns array default on timeout');

    // Test 10: Fast-resolving operation should clear timeout (no memory leak)
    const startTime = Date.now();
    result = await withTimeout(
      Promise.resolve('instant'),
      5000,
      'instant operation',
      'default'
    );
    const elapsed = Date.now() - startTime;
    assert(result === 'instant' && elapsed < 100, 'withTimeout: fast operation resolves immediately without waiting for timeout');

    console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
    return failed === 0;
  } catch (error) {
    console.error(`${colors.red}Error in withTimeout tests: ${error.message}${colors.reset}`);
    return false;
  }
}
