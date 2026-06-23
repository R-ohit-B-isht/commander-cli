/**
 * Unit tests for utils/lineEndingHandler.ts
 * Tests: detectLineEnding, normalizeLineEndings, analyzeLineEndings
 */

import { detectLineEnding, normalizeLineEndings, analyzeLineEndings } from '../dist/utils/lineEndingHandler.js';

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
    console.log('\n--- detectLineEnding tests ---');

    // Unix line endings (LF)
    assert(detectLineEnding('hello\nworld\n') === '\n', 'detectLineEnding: detects LF');

    // Windows line endings (CRLF)
    assert(detectLineEnding('hello\r\nworld\r\n') === '\r\n', 'detectLineEnding: detects CRLF');

    // Old Mac line endings (CR)
    assert(detectLineEnding('hello\rworld\r') === '\r', 'detectLineEnding: detects CR');

    // No line endings - defaults based on platform
    const defaultEnding = process.platform === 'win32' ? '\r\n' : '\n';
    assert(detectLineEnding('no newlines here') === defaultEnding, 'detectLineEnding: defaults to platform style when no line endings');

    // Empty string
    assert(detectLineEnding('') === defaultEnding, 'detectLineEnding: empty string defaults to platform style');

    // Mixed line endings - detects first encountered
    assert(detectLineEnding('line1\nline2\r\nline3') === '\n', 'detectLineEnding: returns first encountered (LF before CRLF)');
    assert(detectLineEnding('line1\r\nline2\nline3') === '\r\n', 'detectLineEnding: returns first encountered (CRLF before LF)');

    console.log('\n--- normalizeLineEndings tests ---');

    // Normalize to LF
    assert(normalizeLineEndings('hello\r\nworld\r\n', '\n') === 'hello\nworld\n', 'normalizeLineEndings: CRLF to LF');
    assert(normalizeLineEndings('hello\rworld\r', '\n') === 'hello\nworld\n', 'normalizeLineEndings: CR to LF');
    assert(normalizeLineEndings('hello\nworld\n', '\n') === 'hello\nworld\n', 'normalizeLineEndings: LF stays LF');

    // Normalize to CRLF
    assert(normalizeLineEndings('hello\nworld\n', '\r\n') === 'hello\r\nworld\r\n', 'normalizeLineEndings: LF to CRLF');
    assert(normalizeLineEndings('hello\rworld\r', '\r\n') === 'hello\r\nworld\r\n', 'normalizeLineEndings: CR to CRLF');
    assert(normalizeLineEndings('hello\r\nworld\r\n', '\r\n') === 'hello\r\nworld\r\n', 'normalizeLineEndings: CRLF stays CRLF');

    // Normalize to CR
    assert(normalizeLineEndings('hello\nworld\n', '\r') === 'hello\rworld\r', 'normalizeLineEndings: LF to CR');
    assert(normalizeLineEndings('hello\r\nworld\r\n', '\r') === 'hello\rworld\r', 'normalizeLineEndings: CRLF to CR');

    // Mixed line endings normalized
    assert(normalizeLineEndings('a\r\nb\nc\r', '\n') === 'a\nb\nc\n', 'normalizeLineEndings: mixed to LF');

    // No line endings - stays unchanged
    assert(normalizeLineEndings('no newlines', '\n') === 'no newlines', 'normalizeLineEndings: no line endings stays unchanged');

    // Empty string
    assert(normalizeLineEndings('', '\n') === '', 'normalizeLineEndings: empty string stays empty');

    console.log('\n--- analyzeLineEndings tests ---');

    // Pure LF
    let analysis = analyzeLineEndings('line1\nline2\nline3\n');
    assert(analysis.style === '\n', 'analyzeLineEndings: LF content reports LF style');
    assert(analysis.count === 3, `analyzeLineEndings: LF count is 3 (got ${analysis.count})`);
    assert(analysis.hasMixed === false, 'analyzeLineEndings: pure LF is not mixed');

    // Pure CRLF
    analysis = analyzeLineEndings('line1\r\nline2\r\nline3\r\n');
    assert(analysis.style === '\r\n', 'analyzeLineEndings: CRLF content reports CRLF style');
    assert(analysis.count === 3, `analyzeLineEndings: CRLF count is 3 (got ${analysis.count})`);
    assert(analysis.hasMixed === false, 'analyzeLineEndings: pure CRLF is not mixed');

    // Pure CR
    analysis = analyzeLineEndings('line1\rline2\rline3\r');
    assert(analysis.style === '\r', 'analyzeLineEndings: CR content reports CR style');
    assert(analysis.count === 3, `analyzeLineEndings: CR count is 3 (got ${analysis.count})`);
    assert(analysis.hasMixed === false, 'analyzeLineEndings: pure CR is not mixed');

    // Mixed LF and CRLF
    analysis = analyzeLineEndings('line1\nline2\r\nline3\n');
    assert(analysis.hasMixed === true, 'analyzeLineEndings: mixed LF+CRLF detected as mixed');
    assert(analysis.count === 3, `analyzeLineEndings: mixed count is 3 (got ${analysis.count})`);

    // Predominantly LF with one CRLF
    analysis = analyzeLineEndings('a\nb\nc\nd\r\n');
    assert(analysis.style === '\n', 'analyzeLineEndings: predominantly LF reports LF style');
    assert(analysis.hasMixed === true, 'analyzeLineEndings: predominantly LF with CRLF is mixed');

    // Empty string
    analysis = analyzeLineEndings('');
    assert(analysis.count === 0, 'analyzeLineEndings: empty string has count 0');
    assert(analysis.hasMixed === false, 'analyzeLineEndings: empty string is not mixed');

    // No line endings
    analysis = analyzeLineEndings('no newlines at all');
    assert(analysis.count === 0, 'analyzeLineEndings: no line endings has count 0');
    assert(analysis.hasMixed === false, 'analyzeLineEndings: no line endings is not mixed');

    console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
    return failed === 0;
  } catch (error) {
    console.error(`${colors.red}Error in line-ending-handler tests: ${error.message}${colors.reset}`);
    return false;
  }
}
