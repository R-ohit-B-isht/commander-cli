import { ServerResult } from '../types.js';
import { capture } from './capture.js';
import type { ZodSchema, ZodError } from 'zod';

/**
 * Extract error message from an unknown error value.
 * Replaces the repeated `error instanceof Error ? error.message : String(error)` pattern.
 */
export function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/**
 * Create a standard text-content ServerResult.
 * Replaces the repeated `{ content: [{ type: "text", text }] }` pattern.
 */
export function createTextResponse(text: string): ServerResult {
    return {
        content: [{ type: "text", text }],
    };
}

/**
 * Create an error ServerResult with telemetry capture.
 * Replaces the repeated try/catch error response boilerplate.
 */
export function createErrorResponse(message: string): ServerResult {
    capture('server_request_error', { error: message });
    return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
    };
}

/**
 * Parse arguments using a Zod schema's safeParse, returning a typed error response
 * on failure. Replaces the repeated safeParse + error-check boilerplate.
 *
 * @returns `{ success: true, data }` or `{ success: false, error: ServerResult }`
 */
export function parseArgs<T>(
    schema: ZodSchema<T>,
    args: unknown,
    toolName: string
): { success: true; data: T } | { success: false; error: ServerResult } {
    const parsed = schema.safeParse(args);
    if (!parsed.success) {
        return {
            success: false,
            error: {
                content: [{ type: "text", text: `Error: Invalid arguments for ${toolName}: ${parsed.error}` }],
                isError: true,
            },
        };
    }
    return { success: true, data: parsed.data };
}

/**
 * Wrap a handler function with a try/catch that returns a createErrorResponse on failure.
 * Replaces the repeated pattern of try { ... } catch { createErrorResponse(...) } in handlers.
 */
export async function withErrorHandling(
    fn: () => Promise<ServerResult>
): Promise<ServerResult> {
    try {
        return await fn();
    } catch (error) {
        return createErrorResponse(getErrorMessage(error));
    }
}

/**
 * Create response for search operations that may have timed out with no results.
 * Replaces the duplicated empty-result/timeout messaging in search handlers.
 */
export function createSearchEmptyResponse(timeoutMs: number): ServerResult {
    if (timeoutMs > 0) {
        return createTextResponse(`No matches found or search timed out after ${timeoutMs}ms.`);
    }
    return createTextResponse("No matches found");
}
