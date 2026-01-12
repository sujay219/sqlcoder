/**
 * Safe JSON parsing with detailed error capture
 */

export function safeParseJSON(input: string): {
  success: boolean;
  data?: any;
  error?: string;
} {
  try {
    // if input starts with "json" then trim "json" and any whitespace
    const input_1 = input.trim();
    const trimmed = input_1.replace(/^json\s*/i, '').trim();
    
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
      trimmed.startsWith('/*')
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