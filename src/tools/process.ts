import { exec } from 'child_process';
import { promisify } from 'util';
import os from 'os';
import { ProcessInfo, ServerResult } from '../types.js';
import { KillProcessArgsSchema } from './schemas.js';
import { parseArgs, createTextResponse, createErrorResponse, getErrorMessage } from '../utils/response-helpers.js';

const execAsync = promisify(exec);

export async function listProcesses(): Promise<ServerResult> {
  const command = os.platform() === 'win32' ? 'tasklist' : 'ps aux';
  try {
    const { stdout } = await execAsync(command);
    const processes = stdout.split('\n')
      .slice(1)
      .filter(Boolean)
      .map(line => {
        const parts = line.split(/\s+/);
        return {
          pid: parseInt(parts[1]),
          command: parts[parts.length - 1],
          cpu: parts[2],
          memory: parts[3],
        } as ProcessInfo;
      });

    return createTextResponse(
      processes.map(p =>
        `PID: ${p.pid}, Command: ${p.command}, CPU: ${p.cpu}, Memory: ${p.memory}`
      ).join('\n')
    );
  } catch (error) {
    return createErrorResponse(`Failed to list processes: ${getErrorMessage(error)}`);
  }
}

export async function killProcess(args: unknown): Promise<ServerResult> {
  const parsed = parseArgs(KillProcessArgsSchema, args, 'kill_process');
  if (!parsed.success) return parsed.error;

  try {
    process.kill(parsed.data.pid);
    return createTextResponse(`Successfully terminated process ${parsed.data.pid}`);
  } catch (error) {
    return createErrorResponse(`Failed to kill process: ${getErrorMessage(error)}`);
  }
}
