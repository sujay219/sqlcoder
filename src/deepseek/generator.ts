/**
 * Main adapter: converts natural language to CanonicalQuery
 */

import { type CanonicalQuery } from '../types';
import { buildDeepSeekCanonicalPrompt } from './prompt';
import { safeParseJSON } from './parser';
import { buildCorrectivePrompt } from './corrective';
import { DeepSeekAdapterError, GenerateCanonicalParams } from './ds_types';
import { validateCanonicalQuery } from '../validator';

function preprocessCanonicalCandidate(parsed: any): any {
  if (Array.isArray(parsed?.select)) {
    parsed.select = parsed.select.map((item: any) =>
      typeof item === 'string'
        ? { expr: item, alias: null }
        : item
    );
  }
  return parsed;
}

export async function generateCanonicalFromNL(
  params: GenerateCanonicalParams
): Promise<CanonicalQuery> {
  const {
    question,
    schemaSummary,
    callLLM,
    maxRetries = 3
  } = params;

  let lastError: string = '';
  let currentPrompt = buildDeepSeekCanonicalPrompt(question, schemaSummary);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Step 1: Call LLM
      const response = await callLLM(currentPrompt);
      // Step 2: Parse JSON safely
      const parseResult = safeParseJSON(response);
      if (!parseResult.success) {
        lastError = parseResult.error || 'Unknown parse error';
        throw new Error(lastError);
      }

      const parsed = preprocessCanonicalCandidate(parseResult.data);

      // Step 3: Validate against CanonicalQuery schema
      const validation = validateCanonicalQuery(parsed);
      if (!validation.valid) {
        const errorDetails = validation.errors.join('; ');
        lastError = `Schema validation failed: ${errorDetails}`;
        throw new Error(lastError);
      }

      // Step 4: Type assertion (after validation passes)
      return parsed as CanonicalQuery;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      lastError = errorMessage;

      // If this was the last attempt, throw
      if (attempt === maxRetries) {
        throw new DeepSeekAdapterError(
          'max_retries_exceeded',
          lastError,
          attempt
        );
      }

      // Build corrective prompt for next attempt
      currentPrompt = buildCorrectivePrompt(
        buildDeepSeekCanonicalPrompt(question, schemaSummary),
        lastError,
        attempt + 1
      );
    }
  }

  // Should not reach here, but type safety
  throw new DeepSeekAdapterError(
    'max_retries_exceeded',
    lastError,
    maxRetries
  );
}