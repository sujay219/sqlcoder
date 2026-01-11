/**
 * Safe JSON parsing with detailed error capture
 */

export function safeParseJSON(input: string): {
  success: boolean;
  data?: any;
  error?: string;
} {
  try {
    const trimmed = input.trim();
    
    // Reject markdown code blocks
    if (trimmed.startsWith('```') || trimmed.endsWith('```')) {
      return {
        success: false,
        error: 'JSON wrapped in markdown code blocks'
      };
    }

    // Reject common non-JSON patterns (check before attempting parse)
    if (
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.toLowerCase().includes('explanation') ||
      trimmed.toLowerCase().includes('note:') ||
      trimmed.toLowerCase().includes('here is') ||
      trimmed.toLowerCase().includes('the json') ||
      trimmed.toLowerCase().includes('result:')
    ) {
      return {
        success: false,
        error: 'Response contains comments or explanations'
      };
    }

    // Must start with valid JSON characters
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return {
        success: false,
        error: 'Response contains explanations or preamble'
      };
    }

    const data = JSON.parse(trimmed);
    return { success: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: `JSON parse error: ${message}`
    };
  }
}