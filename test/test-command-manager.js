/**
 * Unit tests for command-manager.ts
 * Tests: getBaseCommand, extractCommands, extractBaseCommand, validateCommand
 */

import { commandManager } from '../dist/command-manager.js';
import { configManager } from '../dist/config-manager.js';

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

function assertDeepEqual(actual, expected, message) {
  const actualStr = JSON.stringify(actual.sort());
  const expectedStr = JSON.stringify(expected.sort());
  assert(actualStr === expectedStr, `${message} (got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)})`);
}

export default async function runTests() {
  let originalConfig;
  try {
    originalConfig = await configManager.getConfig();

    console.log('\n--- getBaseCommand tests ---');

    assert(commandManager.getBaseCommand('ls -la') === 'ls', 'getBaseCommand: simple command');
    assert(commandManager.getBaseCommand('GIT status') === 'git', 'getBaseCommand: uppercase command normalized to lowercase');
    assert(commandManager.getBaseCommand('npm install  ') === 'npm', 'getBaseCommand: trims trailing whitespace from result');
    assert(commandManager.getBaseCommand('echo') === 'echo', 'getBaseCommand: single word command');
    assert(commandManager.getBaseCommand('node --version') === 'node', 'getBaseCommand: command with flags');

    console.log('\n--- extractBaseCommand tests ---');

    assert(commandManager.extractBaseCommand('ls -la') === 'ls', 'extractBaseCommand: simple command');
    assert(commandManager.extractBaseCommand('ENV_VAR=value node app.js') === 'node', 'extractBaseCommand: strips env vars');
    assert(commandManager.extractBaseCommand('A=1 B=2 python script.py') === 'python', 'extractBaseCommand: strips multiple env vars');
    assert(commandManager.extractBaseCommand('KEY=value') === null, 'extractBaseCommand: only env vars returns null');
    assert(commandManager.extractBaseCommand('$(command)') === null, 'extractBaseCommand: dollar sign command returns null');
    assert(commandManager.extractBaseCommand('(subshell cmd)') === null, 'extractBaseCommand: parenthesis command returns null');

    console.log('\n--- extractCommands tests ---');

    // Simple commands
    let cmds = commandManager.extractCommands('ls -la');
    assert(cmds.includes('ls'), 'extractCommands: single simple command');

    // Semicolon separator
    cmds = commandManager.extractCommands('echo hello; ls -la');
    assert(cmds.includes('echo') && cmds.includes('ls'), 'extractCommands: semicolon separated commands');

    // AND operator
    cmds = commandManager.extractCommands('npm install && npm run build');
    assert(cmds.includes('npm'), 'extractCommands: && separated commands');

    // OR operator
    cmds = commandManager.extractCommands('cat file.txt || echo fallback');
    assert(cmds.includes('cat') && cmds.includes('echo'), 'extractCommands: || separated commands');

    // Pipe operator
    cmds = commandManager.extractCommands('cat file.txt | grep pattern');
    assert(cmds.includes('cat') && cmds.includes('grep'), 'extractCommands: pipe separated commands');

    // Background operator
    cmds = commandManager.extractCommands('sleep 10 & echo done');
    assert(cmds.includes('sleep') && cmds.includes('echo'), 'extractCommands: background & separated commands');

    // Quoted strings should not split
    cmds = commandManager.extractCommands('echo "hello; world"');
    assert(cmds.includes('echo'), 'extractCommands: does not split inside double quotes');
    assert(!cmds.includes('world'), 'extractCommands: quoted semicolon not treated as separator');

    cmds = commandManager.extractCommands("echo 'hello && world'");
    assert(cmds.includes('echo'), 'extractCommands: does not split inside single quotes');

    // Escaped characters
    cmds = commandManager.extractCommands('echo hello\\;world');
    assert(cmds.includes('echo'), 'extractCommands: escaped semicolons preserved');

    // Subshell
    cmds = commandManager.extractCommands('(cd /tmp && ls)');
    assert(cmds.includes('cd') && cmds.includes('ls'), 'extractCommands: subshell commands extracted');

    // Complex command chain
    cmds = commandManager.extractCommands('cd /app && npm install && npm run build; echo done');
    assert(cmds.includes('cd') && cmds.includes('npm') && cmds.includes('echo'),
      'extractCommands: complex chain with mixed separators');

    // Deduplication
    cmds = commandManager.extractCommands('npm install && npm test');
    assert(cmds.filter(c => c === 'npm').length === 1, 'extractCommands: deduplicates commands');

    // Empty string
    cmds = commandManager.extractCommands('');
    assert(cmds.length === 0, 'extractCommands: empty string returns empty array');

    // Commands with env vars
    cmds = commandManager.extractCommands('NODE_ENV=production node app.js');
    assert(cmds.includes('node'), 'extractCommands: env var prefix stripped');

    console.log('\n--- validateCommand tests ---');

    // Set up blocked commands for testing
    await configManager.setValue('blockedCommands', ['rm', 'sudo', 'shutdown']);

    let valid = await commandManager.validateCommand('ls -la');
    assert(valid === true, 'validateCommand: non-blocked command allowed');

    valid = await commandManager.validateCommand('rm -rf /');
    assert(valid === false, 'validateCommand: blocked command "rm" rejected');

    valid = await commandManager.validateCommand('sudo apt install');
    assert(valid === false, 'validateCommand: blocked command "sudo" rejected');

    valid = await commandManager.validateCommand('echo hello && rm file.txt');
    assert(valid === false, 'validateCommand: blocked command in chain rejected');

    valid = await commandManager.validateCommand('echo hello && ls');
    assert(valid === true, 'validateCommand: non-blocked command chain allowed');

    valid = await commandManager.validateCommand('shutdown -h now');
    assert(valid === false, 'validateCommand: blocked command "shutdown" rejected');

    valid = await commandManager.validateCommand('cat file.txt | grep pattern');
    assert(valid === true, 'validateCommand: piped non-blocked commands allowed');

    // Test with empty blockedCommands
    await configManager.setValue('blockedCommands', []);
    valid = await commandManager.validateCommand('rm -rf /');
    assert(valid === true, 'validateCommand: all commands allowed when blockedCommands is empty');

    console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);

    // Restore config
    await configManager.updateConfig(originalConfig);

    return failed === 0;
  } catch (error) {
    console.error(`${colors.red}Error in command-manager tests: ${error.message}${colors.reset}`);
    if (originalConfig) {
      await configManager.updateConfig(originalConfig);
    }
    return false;
  }
}
