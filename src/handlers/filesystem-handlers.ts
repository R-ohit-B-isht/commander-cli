import {
    readFile,
    readMultipleFiles,
    writeFile,
    createDirectory,
    listDirectory,
    moveFile,
    searchFiles,
    getFileInfo,
    type FileResult,
    type MultiFileResult
} from '../tools/filesystem.js';

import { ServerResult } from '../types.js';
import { withTimeout } from '../utils/withTimeout.js';
import {
    createTextResponse,
    createErrorResponse,
    createSearchEmptyResponse,
    withErrorHandling
} from '../utils/response-helpers.js';

import {
    ReadFileArgsSchema,
    ReadMultipleFilesArgsSchema,
    WriteFileArgsSchema,
    CreateDirectoryArgsSchema,
    ListDirectoryArgsSchema,
    MoveFileArgsSchema,
    SearchFilesArgsSchema,
    GetFileInfoArgsSchema
} from '../tools/schemas.js';

/**
 * Helper function to check if path contains an error
 */
function isErrorPath(path: string): boolean {
    return path.startsWith('__ERROR__:');
}

/**
 * Extract error message from error path
 */
function getErrorFromPath(path: string): string {
    return path.substring('__ERROR__:'.length).trim();
}

/**
 * Handle read_file command
 */
export async function handleReadFile(args: unknown): Promise<ServerResult> {
    const HANDLER_TIMEOUT = 60000; // 60 seconds total operation timeout
    
    const readFileOperation = async () => {
        const parsed = ReadFileArgsSchema.parse(args);
        const fileResult = await readFile(parsed.path, parsed.isUrl);
        
        if (fileResult.isImage) {
            // For image files, return as an image content type
            return {
                content: [
                    { 
                        type: "text", 
                        text: `Image file: ${parsed.path} (${fileResult.mimeType})\n` 
                    },
                    {
                        type: "image",
                        data: fileResult.content,
                        mimeType: fileResult.mimeType
                    }
                ],
            };
        } else {
            // For all other files, return as text
            return {
                content: [{ type: "text", text: fileResult.content }],
            };
        }
    };
    
    // Execute with timeout at the handler level
    const result = await withTimeout(
        readFileOperation(),
        HANDLER_TIMEOUT,
        'Read file handler operation',
        null
    );
    if (result == null) {
        // Handles the impossible case where withTimeout resolves to null instead of throwing
        throw new Error('Failed to read the file');
    }
    return result;
}

/**
 * Handle read_multiple_files command
 */
export async function handleReadMultipleFiles(args: unknown): Promise<ServerResult> {
    const parsed = ReadMultipleFilesArgsSchema.parse(args);
    const fileResults = await readMultipleFiles(parsed.paths);
    
    // Create a text summary of all files
    const textSummary = fileResults.map(result => {
        if (result.error) {
            return `${result.path}: Error - ${result.error}`;
        } else if (result.mimeType) {
            return `${result.path}: ${result.mimeType} ${result.isImage ? '(image)' : '(text)'}`;
        } else {
            return `${result.path}: Unknown type`;
        }
    }).join("\n");
    
    // Create content items for each file
    const contentItems: Array<{type: string, text?: string, data?: string, mimeType?: string}> = [];
    
    // Add the text summary
    contentItems.push({ type: "text", text: textSummary });
    
    // Add each file content
    for (const result of fileResults) {
        if (!result.error && result.content !== undefined) {
            if (result.isImage && result.mimeType) {
                // For image files, add an image content item
                contentItems.push({
                    type: "image",
                    data: result.content,
                    mimeType: result.mimeType
                });
            } else {
                // For text files, add a text summary
                contentItems.push({
                    type: "text",
                    text: `\n--- ${result.path} contents: ---\n${result.content}`
                });
            }
        }
    }
    
    return { content: contentItems };
}

/**
 * Handle write_file command
 */
export async function handleWriteFile(args: unknown): Promise<ServerResult> {
    return withErrorHandling(async () => {
        const parsed = WriteFileArgsSchema.parse(args);
        await writeFile(parsed.path, parsed.content);
        return createTextResponse(`Successfully wrote to ${parsed.path}`);
    });
}

/**
 * Handle create_directory command
 */
export async function handleCreateDirectory(args: unknown): Promise<ServerResult> {
    return withErrorHandling(async () => {
        const parsed = CreateDirectoryArgsSchema.parse(args);
        await createDirectory(parsed.path);
        return createTextResponse(`Successfully created directory ${parsed.path}`);
    });
}

/**
 * Handle list_directory command
 */
export async function handleListDirectory(args: unknown): Promise<ServerResult> {
    return withErrorHandling(async () => {
        const parsed = ListDirectoryArgsSchema.parse(args);
        const entries = await listDirectory(parsed.path);
        return createTextResponse(entries.join('\n'));
    });
}

/**
 * Handle move_file command
 */
export async function handleMoveFile(args: unknown): Promise<ServerResult> {
    return withErrorHandling(async () => {
        const parsed = MoveFileArgsSchema.parse(args);
        await moveFile(parsed.source, parsed.destination);
        return createTextResponse(`Successfully moved ${parsed.source} to ${parsed.destination}`);
    });
}

/**
 * Handle search_files command
 */
export async function handleSearchFiles(args: unknown): Promise<ServerResult> {
    return withErrorHandling(async () => {
        const parsed = SearchFilesArgsSchema.parse(args);
        const timeoutMs = parsed.timeoutMs || 30000; // 30 seconds default
        
        const results = await withTimeout(
            searchFiles(parsed.path, parsed.pattern),
            timeoutMs,
            'File search operation',
            [] // Empty array as default on timeout
        );
        
        if (results.length === 0) {
            return createSearchEmptyResponse(timeoutMs);
        }
        
        return createTextResponse(results.join('\n'));
    });
}

/**
 * Handle get_file_info command
 */
export async function handleGetFileInfo(args: unknown): Promise<ServerResult> {
    return withErrorHandling(async () => {
        const parsed = GetFileInfoArgsSchema.parse(args);
        const info = await getFileInfo(parsed.path);
        return createTextResponse(
            Object.entries(info)
                .map(([key, value]) => `${key}: ${value}`)
                .join('\n')
        );
    });
}

// The listAllowedDirectories function has been removed
// Use get_config to retrieve the allowedDirectories configuration
