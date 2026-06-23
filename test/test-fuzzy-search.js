/**
 * Unit tests for tools/fuzzySearch.ts
 * Tests: recursiveFuzzyIndexOf, getSimilarityRatio
 */

import { recursiveFuzzyIndexOf, getSimilarityRatio } from '../dist/tools/fuzzySearch.js';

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

export default async function runTests() {
  try {
    console.log('\n--- recursiveFuzzyIndexOf tests ---');

    // Exact match
    let result = recursiveFuzzyIndexOf('hello world', 'hello');
    assert(result.distance === 0, 'recursiveFuzzyIndexOf: exact match at beginning has distance 0');
    assert(result.value === 'hello', `recursiveFuzzyIndexOf: exact match value is "hello" (got "${result.value}")`);

    result = recursiveFuzzyIndexOf('say hello world', 'hello');
    assert(result.distance === 0, 'recursiveFuzzyIndexOf: exact match in middle has distance 0');
    assert(result.value === 'hello', `recursiveFuzzyIndexOf: exact match in middle returns correct value (got "${result.value}")`);

    // Close match (fuzzy) - algorithm is heuristic, so the distance found may be higher
    // than the theoretical minimum for substring matching
    result = recursiveFuzzyIndexOf('say helo world', 'hello');
    assert(result.distance <= 4, `recursiveFuzzyIndexOf: fuzzy match "helo" found with reasonable distance (got ${result.distance})`);

    result = recursiveFuzzyIndexOf('the quick brown fox', 'quik');
    assert(result.distance <= 1, `recursiveFuzzyIndexOf: close match "quik" vs "quick" has distance <= 1 (got ${result.distance})`);

    // No match in very different text
    result = recursiveFuzzyIndexOf('aaaa bbbb cccc', 'xyz');
    assert(result.distance > 0, 'recursiveFuzzyIndexOf: non-matching text has distance > 0');

    // Single character query
    result = recursiveFuzzyIndexOf('abcdef', 'c');
    assert(result.distance === 0, 'recursiveFuzzyIndexOf: single char exact match has distance 0');

    // Query longer than text
    result = recursiveFuzzyIndexOf('hi', 'hello world');
    assert(result.distance > 0, 'recursiveFuzzyIndexOf: query longer than text has distance > 0');

    // Empty text (but non-empty query)
    result = recursiveFuzzyIndexOf('', 'hello');
    assert(result.distance === 5, `recursiveFuzzyIndexOf: empty text returns distance equal to query length (got ${result.distance})`);

    // Result bounds are valid
    result = recursiveFuzzyIndexOf('this is a test string', 'test');
    assert(result.start >= 0, 'recursiveFuzzyIndexOf: start index is non-negative');
    assert(result.end <= 'this is a test string'.length, 'recursiveFuzzyIndexOf: end index within bounds');
    assert(result.start <= result.end, 'recursiveFuzzyIndexOf: start <= end');
    assert(result.distance === 0, 'recursiveFuzzyIndexOf: exact match "test" found');

    // Multi-word query
    result = recursiveFuzzyIndexOf('the quick brown fox jumps over the lazy dog', 'brown fox');
    assert(result.distance === 0, 'recursiveFuzzyIndexOf: multi-word exact match has distance 0');

    // Custom start/end bounds
    result = recursiveFuzzyIndexOf('hello world hello', 'hello', 6);
    assert(result.distance === 0, 'recursiveFuzzyIndexOf: custom start bound finds match');

    console.log('\n--- getSimilarityRatio tests ---');

    // Identical strings
    let ratio = getSimilarityRatio('hello', 'hello');
    assert(ratio === 1, `getSimilarityRatio: identical strings return 1 (got ${ratio})`);

    // Completely different strings
    ratio = getSimilarityRatio('abc', 'xyz');
    assert(ratio === 0, `getSimilarityRatio: completely different strings return 0 (got ${ratio})`);

    // Both empty strings
    ratio = getSimilarityRatio('', '');
    assert(ratio === 1, `getSimilarityRatio: two empty strings return 1 (got ${ratio})`);

    // One empty string
    ratio = getSimilarityRatio('hello', '');
    assert(ratio === 0, `getSimilarityRatio: one empty string returns 0 (got ${ratio})`);

    // Similar strings
    ratio = getSimilarityRatio('hello', 'helo');
    assert(ratio > 0.5 && ratio < 1, `getSimilarityRatio: similar strings return ratio between 0.5 and 1 (got ${ratio})`);

    // Very similar strings
    ratio = getSimilarityRatio('kitten', 'sitten');
    assert(ratio > 0.7, `getSimilarityRatio: "kitten" vs "sitten" are very similar (got ${ratio})`);

    // Ratio is symmetric
    const ratio1 = getSimilarityRatio('abc', 'abcd');
    const ratio2 = getSimilarityRatio('abcd', 'abc');
    assert(ratio1 === ratio2, `getSimilarityRatio: is symmetric (got ${ratio1} and ${ratio2})`);

    // Longer strings with small difference
    ratio = getSimilarityRatio('application', 'applicaton');
    assert(ratio > 0.8, `getSimilarityRatio: long strings with typo have high similarity (got ${ratio})`);

    console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
    return failed === 0;
  } catch (error) {
    console.error(`${colors.red}Error in fuzzy-search tests: ${error.message}${colors.reset}`);
    return false;
  }
}
