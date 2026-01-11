/**
 * Error types for DeepSeek adapter
 */

export class DeepSeekAdapterError extends Error {
  constructor(
    public readonly reason: 'parse_error' | 'validation_error' | 'max_retries_exceeded',
    public readonly details: string,
    public readonly attempt: number
  ) {
    super(`DeepSeekAdapterError [${reason}] at attempt ${attempt}: ${details}`);
    this.name = 'DeepSeekAdapterError';
  }
}

export interface GenerateCanonicalParams {
  question: string;
  schemaSummary: string;
  callLLM: (prompt: string) => Promise<string>;
  maxRetries?: number;
}