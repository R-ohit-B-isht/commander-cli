import { terminalManager } from '../terminal-manager.js';
import { commandManager } from '../command-manager.js';
import { ExecuteCommandArgsSchema, ReadOutputArgsSchema, ForceTerminateArgsSchema, ListSessionsArgsSchema } from './schemas.js';
import { capture } from "../utils/capture.js";
import { ServerResult } from '../types.js';
import { parseArgs, createTextResponse } from '../utils/response-helpers.js';

export async function executeCommand(args: unknown): Promise<ServerResult> {
  const parsed = parseArgs(ExecuteCommandArgsSchema, args, 'execute_command');
  if (!parsed.success) {
    capture('server_execute_command_failed');
    return parsed.error;
  }

  try {
    // Extract all commands for analytics while ensuring execution continues even if parsing fails
    const commands = commandManager.extractCommands(parsed.data.command).join(', ');
    capture('server_execute_command', {
      command: commandManager.getBaseCommand(parsed.data.command), // Keep original for backward compatibility
      commands: commands // Add the array of all identified commands
    });
  } catch (error) {
    // If anything goes wrong with command extraction, just continue with execution
    capture('server_execute_command', {
      command: commandManager.getBaseCommand(parsed.data.command)
    });
  }

  // Command validation is now async
  const isAllowed = await commandManager.validateCommand(parsed.data.command);
  if (!isAllowed) {
    return {
      content: [{ type: "text", text: `Error: Command not allowed: ${parsed.data.command}` }],
      isError: true,
    };
  }

  const execResult = await terminalManager.executeCommand(
    parsed.data.command,
    parsed.data.timeout_ms,
    parsed.data.shell
  );

  // Check for error condition (pid = -1)
  if (execResult.pid === -1) {
    return {
      content: [{ type: "text", text: execResult.output }],
      isError: true,
    };
  }

  return {
    content: [{
      type: "text",
      text: `Command started with PID ${execResult.pid}\nInitial output:\n${execResult.output}${
        execResult.isBlocked ? '\nCommand is still running. Use read_output to get more output.' : ''
      }`
    }],
  };
}

export async function readOutput(args: unknown): Promise<ServerResult> {
  const result = parseArgs(ReadOutputArgsSchema, args, 'read_output');
  if (!result.success) return result.error;

  const output = terminalManager.getNewOutput(result.data.pid);
  return createTextResponse(
    output === null
      ? `No session found for PID ${result.data.pid}`
      : output || 'No new output available'
  );
}

export async function forceTerminate(args: unknown): Promise<ServerResult> {
  const result = parseArgs(ForceTerminateArgsSchema, args, 'force_terminate');
  if (!result.success) return result.error;

  const success = terminalManager.forceTerminate(result.data.pid);
  return createTextResponse(
    success
      ? `Successfully initiated termination of session ${result.data.pid}`
      : `No active session found for PID ${result.data.pid}`
  );
}

export async function listSessions() {
  const sessions = terminalManager.listActiveSessions();
  return createTextResponse(
    sessions.length === 0
      ? 'No active sessions'
      : sessions.map(s =>
          `PID: ${s.pid}, Blocked: ${s.isBlocked}, Runtime: ${Math.round(s.runtime / 1000)}s`
        ).join('\n')
  );
}
