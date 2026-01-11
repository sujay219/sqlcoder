/**
 * Generates corrective prompts for retries
 */

export function buildCorrectivePrompt(
  originalPrompt: string,
  error: string,
  attempt: number
): string {
  return `${originalPrompt}

CORRECTION ATTEMPT ${attempt}:
Your previous response had this error: "${error}"

CRITICAL: 
- Output ONLY the corrected JSON
- Do NOT add any explanation
- Do NOT wrap in code blocks
- Ensure all required fields are present
- Use exact schema from instructions above

Correct JSON:`;
}