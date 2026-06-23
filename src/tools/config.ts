import { configManager, ServerConfig } from '../config-manager.js';
import { SetConfigValueArgsSchema } from './schemas.js';
import { createTextResponse, createErrorResponse, parseArgs, getErrorMessage } from '../utils/response-helpers.js';

/**
 * Get the entire config
 */
export async function getConfig() {
  console.error('getConfig called');
  try {
    const config = await configManager.getConfig();
    console.error(`getConfig result: ${JSON.stringify(config, null, 2)}`);
    return createTextResponse(`Current configuration:\n${JSON.stringify(config, null, 2)}`);
  } catch (error) {
    console.error(`Error in getConfig: ${getErrorMessage(error)}`);
    console.error(error instanceof Error && error.stack ? error.stack : 'No stack trace available');
    return createTextResponse(`Error getting configuration: ${getErrorMessage(error)}\nUsing empty configuration.`);
  }
}

/**
 * Set a specific config value
 */
export async function setConfigValue(args: unknown) {
  console.error(`setConfigValue called with args: ${JSON.stringify(args)}`);
  try {
    const parsed = parseArgs(SetConfigValueArgsSchema, args, 'set_config_value');
    if (!parsed.success) {
      console.error(`Invalid arguments for set_config_value`);
      return parsed.error;
    }

    try {
      // Parse string values that should be arrays or objects
      let valueToStore = parsed.data.value;
      
      // If the value is a string that looks like an array or object, try to parse it
      if (typeof valueToStore === 'string' && 
          (valueToStore.startsWith('[') || valueToStore.startsWith('{'))) {
        try {
          valueToStore = JSON.parse(valueToStore);
          console.error(`Parsed string value to object/array: ${JSON.stringify(valueToStore)}`);
        } catch (parseError) {
          console.error(`Failed to parse string as JSON, using as-is: ${parseError}`);
        }
      }

      // Special handling for known array configuration keys
      if ((parsed.data.key === 'allowedDirectories' || parsed.data.key === 'blockedCommands') && 
          !Array.isArray(valueToStore)) {
        if (typeof valueToStore === 'string') {
          try {
            valueToStore = JSON.parse(valueToStore);
          } catch (parseError) {
            console.error(`Failed to parse string as array for ${parsed.data.key}: ${parseError}`);
            // If parsing failed and it's a single value, convert to an array with one item
            if (!valueToStore.includes('[')) {
              valueToStore = [valueToStore];
            }
          }
        } else {
          // If not a string or array, convert to an array with one item
          valueToStore = [valueToStore];
        }
        
        // Ensure the value is an array after all our conversions
        if (!Array.isArray(valueToStore)) {
          console.error(`Value for ${parsed.data.key} is still not an array, converting to array`);
          valueToStore = [String(valueToStore)];
        }
      }

      await configManager.setValue(parsed.data.key, valueToStore);
      // Get the updated configuration to show the user
      const updatedConfig = await configManager.getConfig();
      console.error(`setConfigValue: Successfully set ${parsed.data.key} to ${JSON.stringify(valueToStore)}`);
      return createTextResponse(
        `Successfully set ${parsed.data.key} to ${JSON.stringify(valueToStore, null, 2)}\n\nUpdated configuration:\n${JSON.stringify(updatedConfig, null, 2)}`
      );
    } catch (saveError: any) {
      console.error(`Error saving config: ${saveError.message}`);
      return createErrorResponse(`Value changed in memory but couldn't be saved to disk: ${saveError.message}`);
    }
  } catch (error) {
    console.error(`Error in setConfigValue: ${getErrorMessage(error)}`);
    console.error(error instanceof Error && error.stack ? error.stack : 'No stack trace available');
    return createErrorResponse(`Error setting value: ${getErrorMessage(error)}`);
  }
}